---
title: "Introduction"
description: "What UMBRA is, what it is built on, and what it does not do."
---

**UMBRA is a self-hosted manager for a private WireGuard network.** It runs a [Headscale](https://github.com/juanfont/headscale) control server on your machine, adds an API and a dashboard on top, and enrolls Linux hosts as exit nodes with a single command. Clients connect with the official Tailscale apps.

UMBRA is open source under the Apache 2.0 license. There is no hosted version and no account to create anywhere: the server is yours, and nothing it runs reports to a third party.

:::note
UMBRA is in public beta. The server, the agent and the desktop app are used daily, but the desktop app is not code-signed yet and there is no native mobile app. Report problems on [GitHub](https://github.com/AlecInfo/umbra/issues).
:::

## What UMBRA adds to Headscale

Headscale implements the Tailscale coordination protocol and nothing more: users, machines and keys are managed from its command line. UMBRA builds the rest around it.

- **Accounts, teams and per-node permissions**, mapped onto isolated Headscale users and a generated ACL policy.
- **One-command enrollment.** A Go agent installs Tailscale, joins the network, advertises an exit node and reports metrics.
- **Exit node routing.** Routes are enabled server-side on enrollment, and clients switch between nodes from the dashboard.
- **Monitoring.** CPU, memory, disk, temperature, latency and traffic per node, stored in TimescaleDB, with alerts.
- **Clients without an agent.** The dashboard issues the `tailscale up` command for any machine; the desktop app runs it for you.

## What it does not do

- **It is not a data plane.** Encryption, NAT traversal and key rotation are WireGuard and Tailscale's. UMBRA never sees a private key.
- **It is not a commercial VPN.** There are no servers to rent. Traffic exits through machines you enroll.
- **It does not replace Tailscale's apps.** Clients run the official Tailscale client, pointed at your server.

## Requirements at a glance

| | |
|---|---|
| Server | Linux, amd64 or arm64, ~2 GB RAM, Docker with Compose, git, python3 |
| Network | A domain on Cloudflare DNS, 443/tcp and 3478/udp forwarded to the server |
| Nodes | Linux with systemd, amd64, arm64 or armv7, `sudo` |
| Clients | Tailscale on Linux, Windows, macOS or Android; or the UMBRA desktop app |

## Next steps

- **New to UMBRA?** Read [How it works](/docs/architecture/) first: two choices in the installation only make sense with it.
- **Ready to install?** Go to [Installation](/docs/install/).
