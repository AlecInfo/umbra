---
title: "Nodes"
description: "Enroll a Linux host as an exit node, monitor it, and remove it."
---

A node is a Linux host enrolled in your network. It is reachable from your clients, and it advertises itself as an **exit node**: clients can route their internet traffic through it.

## Requirements

- Linux with systemd, on `x86_64` (amd64), `aarch64` (arm64) or `armv7l`.
- A user with `sudo`, and `curl`.
- Outbound internet access. No inbound port is needed: nodes behind NAT or on mobile data work, through DERP if necessary.

## Enrolling a node

In the dashboard, click **New node**, give it a name and a category (the category only sets the icon). The dashboard shows a command:

```bash
curl -sSL https://umbra-api.example.com/install.sh | bash -s -- --name=home-pi --category=sbc --token=<enroll token>
```

Run it on the host as a regular user; the script calls `sudo` where needed. The node appears online in the dashboard within a few seconds of the first heartbeat.

The enroll token is single-use and expires after **one hour**. To enroll again, for example after replacing the hardware, generate a new command from the node's page: the node keeps its VPN address, history and settings.

![Enrollment: the dashboard gets a token from the API, you run the command on the node, the agent registers and receives a pre-auth key, joins Headscale, and its first heartbeat gets its exit routes enabled.](/docs/diagrams/enrollment.en.svg)

### What the install script does

1. Installs Tailscale from `tailscale.com/install.sh` if `tailscale` is missing, and enables `tailscaled`.
2. Enables IP forwarding persistently (`/etc/sysctl.d/99-umbra.conf`), required to route clients' traffic.
3. Downloads `umbra-agent` for the host architecture from `GET /releases/<file>` on **your** API, and installs it to `/usr/local/bin/umbra-agent`.
4. Runs `umbra-agent register`: the enroll token is exchanged for a long-lived agent token, and the API returns a Headscale pre-auth key for the node's tenant.
5. Runs `tailscale up --advertise-exit-node` with that key.
6. Installs and starts the `umbra-agent` systemd service.

On the first heartbeat, the API records the node's VPN address and enables its advertised exit routes in Headscale.

:::note
Headscale's `autoApprovers` do not enable exit routes in the Headscale version UMBRA pins (v0.23). The API enables them explicitly, on enrollment and again whenever a heartbeat shows they are missing.
:::

The full list of files and the agent's behaviour are in the [Agent reference](/docs/agent/).

## Monitoring

Every heartbeat (10 seconds by default) carries CPU, memory, disk and temperature, load, uptime, latency, byte counters and the list of peers. The dashboard shows them per node over time, along with the clients currently connected and an activity log (offline, back online, connections).

A node is marked **offline** when it misses heartbeats. Alerts fire on offline nodes and on thresholds (CPU, memory, disk, temperature); they show in the dashboard and are emailed to the people who opted in, if SMTP is configured.

### Location

The node is placed on the map from its public IP, looked up in a DB-IP database bundled in the API image. No external service is queried. A location set by hand on the node's page is never overwritten.

## Settings

Per node, or for all your personal nodes at once in **Settings → Agent & network**:

| Setting | Values | Effect |
|---|---|---|
| Report interval | 5–300 s, default 10 | How often the agent sends a heartbeat |
| Automatic updates | on (default) / off | Whether the agent installs signed updates on its own |

Changes are delivered in the next heartbeat response; agents from version 1.1.0 apply them without a restart.

## Removing a node

Delete the node from its page. Its machine is removed from Headscale and leaves the network immediately. To also clean up the host:

```bash
sudo systemctl disable --now umbra-agent
sudo rm -f /etc/systemd/system/umbra-agent.service /usr/local/bin/umbra-agent
sudo rm -rf /etc/umbra /var/log/umbra
sudo tailscale logout
```

## See also

- [Agent reference](/docs/agent/)
- [Sharing and permissions](/docs/sharing/): who can see, use and manage a node.
