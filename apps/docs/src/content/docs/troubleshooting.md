---
title: "Troubleshooting"
description: "Symptoms, causes and fixes, starting with the network path to Headscale."
---

Most failures are on the path to Headscale. Check it first, from any machine:

```bash
curl -sSI https://hs.example.com/health
```

It must return `HTTP/2 200` with a valid certificate. Then the API, through the tunnel:

```bash
curl -s https://umbra-api.example.com/api/v1/health
```

Container logs:

```bash
docker logs umbra-headscale --tail 100
docker logs umbra-api --tail 100
docker logs umbra-cloudflared --tail 50
```

## Clients on mobile data cannot connect

**Symptom.** *"Relay server unavailable"*. Devices on the same LAN as the node work; phones on 4G/5G, hotel Wi-Fi or another home connection do not.

**Cause.** The DERP relay is not reachable. Something sits in front of Headscale, or a port is missing.

**Fix.**

- The `hs` record must be **DNS only** in Cloudflare, not proxied.
- The tunnel must have **no** public hostname for `hs.example.com`.
- 443/tcp **and** 3478/udp must be forwarded to the server.

## Headscale has no certificate

**Symptom.** TLS errors on `https://hs.example.com`, or `curl` hangs.

**Cause.** The TLS-ALPN-01 challenge cannot reach Headscale on port 443.

**Fix.** Check that `hs.example.com` resolves to your public IP (`dig +short hs.example.com`), that 443 is forwarded, and that nothing else on the host listens on 443. Look for `acme` in `docker logs umbra-headscale`.

## The dashboard returns 404, 502 or a TLS error

| Response | Cause | Fix |
|---|---|---|
| `404` from Cloudflare | The hostname is not a public hostname of the tunnel, or does not match `.env` | In **Zero Trust → Tunnels**, the hostnames must equal the hosts of `WEB_PUBLIC_URL` and `API_PUBLIC_URL`, with service `http://caddy:80` |
| `502` | The containers are not running | `docker ps`; run `./deploy.sh` |
| TLS handshake error | The hostname is two levels deep | Use `umbra-api.example.com`, not `api.umbra.example.com` |

A tunnel created from the Cloudflare dashboard takes its routes from the dashboard only; the `config.yaml` that `deploy.sh` generates is ignored. `deploy.sh` prints a warning about this.

## A node never comes online

- The enroll token expired (one hour) or was already used: generate a new command from the node's page.
- The node cannot reach the API: from the node, `curl -s https://umbra-api.example.com/api/v1/health`.
- `install.sh` fails downloading the agent (`404` on `/releases/…`): the API image has no binaries. This only happens with an image built locally without running `agent/build-releases.sh`.
- Read the agent's log: `sudo tail -n 50 /var/log/umbra/agent.log`, and `systemctl status umbra-agent`.

## Connected, but no internet

- The node must be **online** in the dashboard.
- On the client, `tailscale status` must list the node with `exit node`. If not, run the switch command again.
- If `tailscale up` reported that the exit node is not advertised, wait for the node's next heartbeat (the API enables its routes then) and connect again.
- If the client's LAN uses the same range as the node's, LAN access and routing can conflict; check `tailscale status` for overlapping routes.

## `tailscale up` refuses to run

**Symptom.** `Error: changing settings via 'tailscale up' requires mentioning all non-default flags`.

**Fix.** The command includes `--reset` for this reason; make sure it was copied whole. On an existing install with other settings you want to keep, use the *already on the network* command instead.

## The desktop app asks for a password on every connection (Linux)

The machine joined outside the app, so the current user is not Tailscale's operator. Accept the next prompt: the app then sets `--operator=$USER`, and later changes need no prompt.

## `deploy.sh` waits or refuses

- *Waiting for CI to publish…*: images for this commit are not published yet. It waits up to 30 minutes.
- *CI failed for …; nothing was deployed*: that commit failed its tests. Pull again later, or force a local build with `UMBRA_BUILD=1 ./deploy.sh`.

## Postgres is unhealthy after moving hosts

**Symptom.** `container umbra-postgres is unhealthy`, and `could not map anonymous shared memory` in its logs.

**Cause.** The data volume was copied from another machine.

**Fix.** Restore from a dump with `scripts/migrate-volumes.sh` ([Upgrading and backups](/docs/upgrading/#moving-to-another-host)).

## Reporting a problem

Open an issue on [GitHub](https://github.com/AlecInfo/umbra/issues) with the version (`git rev-parse --short HEAD`), the topology, what you ran and the relevant logs. Remove tokens and keys before posting.
