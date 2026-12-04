---
title: "Agent"
description: "What umbra-agent installs, how it authenticates, reports and updates."
---

`umbra-agent` is a Go binary that runs on every node. It is a wrapper around the `tailscale` CLI, not a WireGuard implementation: the interface is `tailscale0`, keys are generated and rotated by `tailscaled`, and UMBRA never handles a private key. Source: [`agent/`](https://github.com/AlecInfo/umbra/tree/main/agent).

## Files

| Path | Content |
|---|---|
| `/usr/local/bin/umbra-agent` | The binary |
| `/etc/umbra/agent.json` | Agent configuration: API address, agent token, settings |
| `/etc/systemd/system/umbra-agent.service` | The service unit |
| `/var/log/umbra/agent.log` | Log, rotated daily, seven days kept |
| `/etc/sysctl.d/99-umbra.conf` | `net.ipv4.ip_forward` and `net.ipv6.conf.all.forwarding` |

## Service

```ini title="/etc/systemd/system/umbra-agent.service"
[Service]
Type=notify
ExecStart=/usr/local/bin/umbra-agent start
Restart=on-failure
RestartSec=5s
WatchdogSec=60
```

The agent notifies systemd when it is ready and pings the watchdog; a hung agent is restarted within a minute.

## Commands

| Command | Effect |
|---|---|
| `umbra-agent register --token=<enroll token>` | One-shot enrollment, run by the install script |
| `umbra-agent start` | Run the daemon (systemd does this) |
| `umbra-agent stop` | Stop the daemon |
| `umbra-agent status` | Print local state |

## Authentication

1. The dashboard issues an **enroll token**: single-use, valid one hour.
2. `register` exchanges it at `POST /api/v1/agent/register` for an **agent token** valid 90 days, stored in `/etc/umbra/agent.json`, and a Headscale pre-auth key for the node's tenant.
3. Every heartbeat authenticates with the agent token. When it has less than seven days left, the API issues a new one in the heartbeat response. The old token stays valid until the new one is first used, so a lost response cannot lock the agent out.

## Heartbeat

`POST /api/v1/agent/heartbeat`, every 10 seconds by default (5–300 s, set from the dashboard). It carries:

- CPU, memory and disk usage, temperature, load average, uptime, CPU cores and totals;
- latency, byte counters and the peers from `tailscale status --json`;
- the agent version.

The response carries the agent's settings, a rotated token when due, and the exit node the owner selected. Agents from 1.1.0 apply setting changes without a restart.

When the API is unreachable, the last 100 snapshots are kept in memory and sent once it answers again.

## Updates

Every six hours, the agent calls `GET /api/v1/agent/version`. If a newer version exists and automatic updates are on, it downloads the binary from `GET /releases/<file>` on your API, verifies its **ed25519 signature** against the public key compiled into the agent, replaces itself and re-executes the new binary.

Binaries are built and signed by UMBRA's CI, and shipped inside the API image. A compromised server cannot push an unsigned binary to your nodes.

## Supported platforms

| `uname -m` | Release target |
|---|---|
| `x86_64` | `linux-amd64` |
| `aarch64` | `linux-arm64` |
| `armv7l` | `linux-armv7` |

Linux with systemd only.
