---
title: "Agent protocol"
description: "The three requests between umbra-agent and the API: registration, heartbeat and version check."
---

The agent talks to the API over HTTPS with three requests. This page documents them field by field, for anyone writing an alternative agent, debugging one, or auditing what a node sends.

All paths are relative to `API_PUBLIC_URL` (`…/api/v1`). Bodies are JSON with `snake_case` keys.

## Registration

Exchanges a one-shot enroll token for the node's identity and credentials. Run once, by `umbra-agent register`.

```http
POST /api/v1/agent/register
Content-Type: application/json
```

```json title="Request"
{
  "token": "<enroll token>",
  "hostname": "home-pi",
  "hardware_model": "Raspberry Pi 5 Model B Rev 1.0",
  "arch": "linux-arm64",
  "os_version": "Debian GNU/Linux 12 (bookworm)",
  "agent_version": "1.1.0"
}
```

| Field | Type | Required | Notes |
|---|---|---|---|
| `token` | string, 20–200 | yes | The enroll token from the dashboard. Also accepted in the `X-Agent-Token` header. |
| `hostname` | string, ≤ 255 | no | Used as the node name if the dashboard gave none |
| `hardware_model` | string, ≤ 200 | no | Shown on the node page |
| `arch` | string, ≤ 20 | no | `linux-amd64`, `linux-arm64` or `linux-armv7` |
| `os_version` | string, ≤ 100 | no | |
| `agent_version` | string, ≤ 20 | no | |
| `wireguard_pubkey` | string, ≤ 500 | no | Legacy, unused since the Tailscale migration |
| `ip_address` | IP | no | Ignored in favour of the request's source address |

```json title="Response 201"
{
  "node_id": "0193…",
  "auth_token": "<agent token>",
  "headscale_auth_key": "<pre-auth key>",
  "headscale_url": "https://hs.example.com"
}
```

- `auth_token` authenticates every later request, valid 90 days.
- `headscale_auth_key` is a pre-auth key for the node's tenant; the agent passes it to `tailscale up --advertise-exit-node`. It is `null` if Headscale could not be reached, and the node cannot join: check `HEADSCALE_API_KEY` and generate a new command.
- The node is marked `online`, and a `enrolled` event is recorded.

| Status | Meaning |
|---|---|
| `401` | Token missing, unknown, already used or expired (one hour) |
| `422` | Validation error |
| `429` | More than 10 registrations per hour from this IP |

Re-enrolling an existing node (a new command generated from its page) reuses the same node: its id, VPN address, settings and history are kept.

## Heartbeat

Sent every `heartbeat_interval_seconds` (default 10, range 5–300).

```http
POST /api/v1/agent/heartbeat
Authorization: Bearer <agent token>
Content-Type: application/json
```

```json title="Request"
{
  "timestamp": "2026-12-02T10:15:00Z",
  "agent_version": "1.1.0",
  "config": { "heartbeat_interval_seconds": 10, "auto_update": true },
  "metrics": {
    "tailscale_ip": "100.64.0.1",
    "cpu_percent": 3.2,
    "cpu_cores": 4,
    "load_avg": 0.18,
    "memory_percent": 41.5,
    "mem_total_gb": 7.8,
    "disk_percent": 22.0,
    "disk_total_gb": 117.2,
    "temperature_celsius": 48.3,
    "uptime_seconds": 1209600,
    "bytes_sent": 81723344,
    "bytes_received": 912044511,
    "latency_ms": 12,
    "active_peers": 2
  },
  "peers": [
    {
      "public_key": "nodekey:3f…",
      "name": "laptop-work",
      "allowed_ips": ["100.64.0.2/32", "fd7a:115c:a1e0::2/128"],
      "endpoint": "203.0.113.7:41641",
      "last_handshake_at": "2026-12-02T10:14:51Z",
      "bytes_sent": 1048576,
      "bytes_received": 524288
    }
  ]
}
```

### Fields

| Field | Type | Notes |
|---|---|---|
| `timestamp` | ISO 8601 | When the sample was taken; buffered samples sent late keep their own time. A timestamp more than two minutes away from the server's clock is replaced by it (a Raspberry Pi has no hardware clock until NTP syncs). |
| `agent_version` | string | A change from the previous heartbeat records an `agent_updated` event |
| `config` | object | The settings the agent is **actually running with** (agents ≥ 1.1.0). Stored for display; the dashboard shows a mismatch while a change is pending. |
| `metrics.tailscale_ip` | string | The node's VPN address. On the first heartbeat it becomes the node's `wireguardIp`, and exit routes are enabled for it. |
| `metrics.cpu_percent`, `memory_percent`, `disk_percent` | 0–100 | Instantaneous usage |
| `metrics.temperature_celsius` | −50–200 | Omitted when the host exposes no sensor |
| `metrics.bytes_sent`, `bytes_received` | number | Cumulative counters of the interface, not deltas |
| `metrics.latency_ms` | 0–65535 | Round trip of an unauthenticated request to the UMBRA API |
| `peers[]` | array | One entry per peer from `tailscale status --json`. Peers not listed are removed from the node's peer table. |
| `peers[].last_handshake_at` | ISO 8601 | A handshake in the last three minutes marks the peer active |
| `peers[].bytes_sent`, `bytes_received` | number | Cumulative WireGuard counters. Sessions take clamped deltas of these, so a `tailscaled` restart never makes a session's traffic go backwards. |

Every field is optional; an empty body still counts as proof of life.

### What the API does with it

1. Updates `last_seen_at`, the public IP (from the request's source address) and, if the IP changed or the node was never placed, its location.
2. If the node was `offline`: marks it `online`, resolves its offline alerts, records `back_online`.
3. Stores one row in `node_metrics`, evaluates metric alerts, and sets the status to `warning` while one is firing.
4. Replaces the node's peer statistics.
5. Re-enables the node's exit routes in Headscale if they are missing (checked at most hourly once confirmed).
6. Rotates the agent token if it expires within seven days.

```json title="Response 200"
{
  "ok": true,
  "peers_updated": true,
  "new_token": null,
  "exit_node_id": null,
  "exit_node_ip": null,
  "exit_node_hostname": null,
  "config": { "heartbeat_interval_seconds": 10, "auto_update": true }
}
```

| Field | Notes |
|---|---|
| `new_token` | A new agent token when rotation happened, otherwise `null`. The agent writes it to `/etc/umbra/agent.json`. The previous token keeps working until the new one is first used. |
| `config` | The settings the owner set in the dashboard. Agents ≥ 1.1.0 apply them immediately and report them back in the next `config`. |
| `exit_node_*` | The exit node the owner selected for their own agents, if any |

`401` means the agent token is unknown, revoked or expired; the agent cannot recover on its own and must be re-enrolled.

### Offline detection

A sweep runs every 30 seconds on the API. A node is marked `offline` when its last heartbeat is older than `max(90 s, 3 × interval + 30 s)`: 90 seconds at the default interval, 15.5 minutes at 300 s. An offline alert fires, and an `went_offline` event is recorded.

## Version check

Every six hours, if automatic updates are on.

```http
GET /api/v1/agent/version?arch=linux-arm64
```

```json title="Response 200"
{
  "version": "1.1.0",
  "url": "https://umbra-api.example.com/releases/umbra-agent-linux-arm64",
  "signature": "<base64 ed25519 signature>",
  "sha256": "<hex>"
}
```

No authentication: binaries are public and signed. `404` means the API image carries no binaries for that architecture.

When `version` is newer than its own, the agent downloads `url`, verifies `signature` against the ed25519 public key compiled into it, writes the binary next to `/usr/local/bin/umbra-agent`, renames it into place and re-executes itself. A signature mismatch leaves the running binary untouched. `sha256` is informational.

## Binaries and manifest

| Path | Content |
|---|---|
| `GET /releases/manifest.json` | `version`, and per architecture its `sha256` and `signature` |
| `GET /releases/umbra-agent-linux-amd64` | Agent binary |
| `GET /releases/umbra-agent-linux-arm64` | Agent binary |
| `GET /releases/umbra-agent-linux-armv7` | Agent binary |

They are produced by `agent/build-releases.sh` in CI and baked into the API image.
