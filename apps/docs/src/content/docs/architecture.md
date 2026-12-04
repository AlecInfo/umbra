---
title: "How it works"
description: "The components, the two network paths, and how accounts are isolated."
---

An UMBRA network has three kinds of machines: one **server** that coordinates, **nodes** that carry traffic, and **clients** that connect. This page explains what runs where and which path traffic takes. Most deployment mistakes come from confusing the two paths described below.

## Components

![Overview: the browser and the agents go through the Cloudflare Tunnel to Caddy, the dashboard and the API; clients and nodes reach Headscale directly; WireGuard traffic goes from client to node.](/docs/diagrams/topology.en.svg)

```text title="Server (Docker Compose)"
headscale    Control plane: machines, keys, ACL policy, DERP relay
api          AdonisJS API: accounts, permissions, enrollment, metrics
web          Nuxt dashboard
postgres     PostgreSQL 16 + TimescaleDB, all state but Headscale's
caddy        Routes dashboard and API hostnames, behind the tunnel
cloudflared  Cloudflare Tunnel connector (optional, recommended)
```

On each **node**, the `umbra-agent` service wraps the `tailscale` CLI. It runs `tailscale up --advertise-exit-node`, reads `tailscale status --json` for its peers, and sends a heartbeat with metrics to the API.

**Clients** run the official Tailscale client. They need no UMBRA software; the desktop app is a convenience that drives `tailscale` for you.

## Control plane and data plane

Two paths carry very different things.

![Control plane: dashboard, API and Headscale; clients and nodes register with it. Data plane: WireGuard from client to node and on to the internet, direct or through DERP.](/docs/diagrams/planes.en.svg)

- **Control plane.** Clients and nodes talk to Headscale to register and to learn how to reach each other. It carries no user traffic.
- **Data plane.** Clients and nodes exchange WireGuard packets directly, peer to peer. When no direct path exists (carrier-grade NAT on mobile data, most home connections), packets are relayed through **DERP**, a relay embedded in Headscale. Relayed packets stay end-to-end encrypted.

Headscale serves the control plane, the DERP relay and its ACME certificate challenge on **one TLS listener**, port 443. DERP is a long-lived HTTP upgrade that is not a WebSocket, and its STUN companion is UDP (3478). **No reverse proxy can carry it.** This is why the recommended setup exposes Headscale directly and puts only the dashboard and API behind a tunnel.

:::caution
Putting Headscale behind Caddy, nginx, or a proxied (orange-cloud) Cloudflare record looks fine at first: nodes come online and the dashboard works. Clients behind CGNAT then fail with *"Relay server unavailable"*.
:::

UMBRA uses only its own DERP relay. Tailscale's public relays are not configured, so relayed traffic never leaves your server.

## Accounts and isolation

Each UMBRA account, and each team, is a separate **Headscale user** (`u-<id>`, `o-<id>`), called a *tenant*. The API generates the ACL policy and pushes it to Headscale on every change: a tenant can reach itself and `autogroup:internet`, nothing else. Two accounts on the same server cannot see each other's machines.

A client connecting to a node joins **the node's tenant**. Sharing a node therefore gives access to that node's network only, never to the sharer's other machines.

![Two tenants in Headscale, isolated by the ACL policy. Bob, with whom Alice shared home-pi, joins Alice’s tenant and reaches only that node.](/docs/diagrams/tenants.en.svg)

Permissions are additive across three layers: the instance (operator or user), the team (owner, admin, member) and the node (read, connect, manage, admin). See [Sharing and permissions](/docs/sharing/).

## Addressing

Headscale allocates addresses sequentially from `100.64.0.0/10` and `fd7a:115c:a1e0::/48`. Clients connect with `--accept-dns=false`: MagicDNS is off, and your local resolver keeps working.

## What the server sees

The server knows which machines exist, which session connects to which node, when, from which public IP, and how many bytes each session moves (read from the node's peer counters). It never sees packet contents. The full list is in [Data and privacy](/docs/data/).

## See also

- [Network reference](/docs/network/): every port and hostname.
- [Agent reference](/docs/agent/): what the agent installs and runs.
