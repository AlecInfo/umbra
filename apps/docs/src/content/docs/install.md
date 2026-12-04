---
title: "Installation"
description: "Deploy the server with Docker Compose, Headscale on 443 and a Cloudflare Tunnel."
---

This guide deploys the recommended topology: Headscale terminates TLS itself on port 443, and the dashboard and API are served over HTTPS through a Cloudflare Tunnel. It is the topology validated end to end, including clients on mobile data behind CGNAT. Other topologies are covered in [Network reference](/docs/network/#other-topologies).

## Prerequisites

On the server:

- Linux, amd64 or arm64, with about 2 GB of free RAM. On a Raspberry Pi, use an SSD rather than the SD card for the database.
- Docker Engine with the Compose plugin, `git` and `python3`. The user running `deploy.sh` must be able to run `docker` without `sudo`.

```bash
docker compose version
python3 --version
```

Elsewhere:

- A domain whose DNS is hosted on Cloudflare. The free plan is enough.
- Port forwarding on your router: **443/tcp** and **3478/udp** to the server. On a VPS, open both in the firewall instead.

This guide uses `example.com` and three hostnames:

| Hostname | Serves | Reached through |
|---|---|---|
| `hs.example.com` | Headscale | A DNS-only record pointing at your public IP |
| `umbra.example.com` | Dashboard | The Cloudflare Tunnel |
| `umbra-api.example.com` | API, install script, agent binaries | The Cloudflare Tunnel |

:::tip
Keep tunnel hostnames one level below your domain. Cloudflare's free Universal SSL certificate covers `example.com` and `*.example.com` only: `api.umbra.example.com` fails with a TLS handshake error.
:::

## 1. DNS record for Headscale

In Cloudflare **DNS → Records**, create:

| Type | Name | Content | Proxy status |
|---|---|---|---|
| A | `hs` | your public IPv4 | **DNS only** (grey cloud) |

The record must resolve to your server directly. A proxied record breaks the DERP relay and the TLS-ALPN-01 challenge Headscale uses to obtain its certificate.

## 2. Cloudflare Tunnel

In **Zero Trust → Networks → Tunnels**, create a tunnel of type *Cloudflared*. Copy the token from the install command it displays; you do not need to run that command, UMBRA runs the connector in Docker.

Add two **public hostnames** to the tunnel:

| Public hostname | Service type | URL |
|---|---|---|
| `umbra.example.com` | HTTP | `caddy:80` |
| `umbra-api.example.com` | HTTP | `caddy:80` |

`caddy` is the container that routes each hostname to the dashboard or the API, inside the Compose network.

## 3. Clone and create `.env`

```bash
git clone --branch v0.8.0 https://github.com/AlecInfo/umbra.git
cd umbra
./deploy.sh
```

`--branch v0.8.0` checks out the release, not the development branch: replace it with the latest version listed in [Versions and releases](/docs/releases/#changelog). On the first run, `deploy.sh` copies `.env.example` to `.env` (mode `600`) and exits.

## 4. Configure

Set the addresses and the tunnel token:

```bash title=".env"
HEADSCALE_TLS_HOSTNAME=hs.example.com
HEADSCALE_EXTERNAL_URL=https://hs.example.com

WEB_PUBLIC_URL=https://umbra.example.com
API_PUBLIC_URL=https://umbra-api.example.com/api/v1
CLOUDFLARE_TUNNEL_TOKEN=eyJh...
```

Leave `APP_KEY`, `DB_PASSWORD` and `HEADSCALE_API_KEY` empty. Every variable is described in the [Environment reference](/docs/environment/).

## 5. Deploy

```bash
./deploy.sh
```

On this run, `deploy.sh`:

1. generates `APP_KEY` and, since no database volume exists yet, `DB_PASSWORD`, and writes them to `.env`;
2. starts Headscale alone and creates an API key for UMBRA (`HEADSCALE_API_KEY`, valid 999 days);
3. pulls the `umbra-api` and `umbra-web` images of the release, built and tested by CI;
4. starts the stack and the tunnel connector.

:::note
`deploy.sh` pulls the images of the exact commit checked out, published by CI under its SHA (a release's images also carry its version: `umbra-api:0.8.0`). It never deploys a commit whose CI failed.
:::

## 6. Verify

Headscale requests its Let's Encrypt certificate on the first TLS handshake. Trigger and check it:

```bash
curl -sSI https://hs.example.com/health
```

Expect `HTTP/2 200`. Then check the API through the tunnel:

```bash
curl -s https://umbra-api.example.com/api/v1/health
```

Expect `{"status":"ok"}`.

## 7. Create the first account

Open `https://umbra.example.com` and register. **The first account becomes the instance operator.** It manages accounts and instance settings, and has no access to other accounts' nodes.

Registration is open by default. On a private server, set it to *invitation only* or *closed* in **Settings → Instance** right away.

## Next steps

- [Add a node](/docs/nodes/).
- [Configuration](/docs/configuration/): email, single sign-on, and how to apply changes.
- [Upgrading and backups](/docs/upgrading/) before you rely on it.
