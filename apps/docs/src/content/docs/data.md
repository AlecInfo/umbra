---
title: "Data and privacy"
description: "What the server stores, for how long, and what leaves it."
---

Everything UMBRA stores stays on your server, in two places: PostgreSQL (`umbra-pgdata`) and Headscale's SQLite database (`headscale-data`). This page lists what is in them.

## What is stored

| Data | Content | Retention |
|---|---|---|
| Accounts | Email, name, scrypt password hash, role, preferences | Until the account is deleted |
| Session tokens | Hashed token, name (user agent or app), creation and last use | 30 days, or until revoked |
| Audit log | Sign-ins, sign-outs and accepted invitations, with IP address and user agent | Not purged |
| Identities | Single sign-on issuer, subject and last email | Until unlinked or the account is deleted |
| Nodes | Name, category, VPN address, public IP, location, settings | Until deleted |
| Node metrics | One row per heartbeat: CPU, memory, disk, temperature, load, uptime, latency, bytes, peer count | Not purged. Compressed after 30 days; an hourly aggregate backs long ranges. |
| Peer statistics | Per node: each peer's address, endpoint, byte counters, last handshake | Updated in place |
| Sessions (connections) | Account, node, device, start and end, bytes sent and received, the client's public IP at connect time | Not purged |
| Node events | Created, enrolled, renamed, transferred, went offline, back online, agent updated, client connected or disconnected | Not purged |
| Headscale | Machines, node keys, pre-auth keys, routes, ACL policy | Managed by Headscale |

UMBRA never stores WireGuard private keys (they stay in `tailscaled` on each machine) and never sees the content of traffic.

:::note
Metrics, sessions and logs are not purged automatically in this version. On a long-running instance, watch the size of the `umbra-pgdata` volume.
:::

## What leaves the server

| Destination | What | When |
|---|---|---|
| Cloudflare | Dashboard and API traffic, decrypted at Cloudflare's edge | If the tunnel is used |
| Let's Encrypt | Certificate requests for `HEADSCALE_TLS_HOSTNAME` | Issuance and renewal |
| Your OIDC provider | Sign-in requests | If single sign-on is configured |
| Your SMTP server | Invitations, temporary passwords, alerts | If email is configured |
| GitHub | CI status queries and image pulls | When you run `deploy.sh` |

There is no telemetry, no analytics, and no call to an UMBRA-operated service: none exists.

:::caution[Important]
A Cloudflare Tunnel terminates TLS at Cloudflare. Session tokens and dashboard content pass through Cloudflare's infrastructure in clear text there. VPN traffic between your devices and nodes does not: it goes through Headscale's direct path and stays end-to-end encrypted. If that trade-off does not suit you, serve the dashboard and API from your own TLS terminator on another public IP, or keep them on your LAN and reach them over the VPN.
:::

## Deleting data

- **An account** deleted by its owner or by an operator loses its tenant in Headscale: its nodes and clients leave the network. Its rows are soft-deleted.
- **A node** deleted from the dashboard is removed from Headscale and soft-deleted; its metrics remain until the database is pruned by hand.
- **Everything**: `docker compose down -v` removes the containers and every volume.
