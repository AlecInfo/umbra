---
title: "Upgrading and backups"
description: "Updating the server, the agents and the app; backing up and moving to another host."
---

UMBRA has three things to update: the server, the agents on your nodes, and the desktop app. Only the server needs you.

## Upgrading the server

From the checkout on the server:

```bash
git pull && ./deploy.sh
```

`deploy.sh` resolves the images for the checked-out commit:

- it **pulls** `ghcr.io/alecinfo/umbra-api:<sha>` and `umbra-web:<sha>`, built and tested by CI for that exact commit;
- if CI is still running for that commit, it **waits** (about five minutes, up to 30);
- if CI **failed**, it stops without deploying anything;
- it **builds locally** instead when files under `apps/`, `packages/` or `agent/` have local changes, when GitHub is unreachable, or when you run `UMBRA_BUILD=1 ./deploy.sh`. A local build takes several minutes on a Raspberry Pi.

Database migrations run automatically when the API container starts. Old image tags are removed after each deploy.

:::note
`git pull` alone changes nothing that is running. The containers only change when `deploy.sh` (or `docker compose up -d`) recreates them.
:::

## Agents

Each agent checks `GET /api/v1/agent/version` every six hours and installs a newer binary only if its ed25519 signature matches the public key compiled into it. Binaries are served by your own API, from the image you deployed: upgrading the server is what makes a new agent available. Automatic updates can be turned off per node, or for all your nodes in **Settings → Agent & network**.

## Desktop app

The app checks your API (`/api/v1/desktop/update`) on launch and every six hours, and installs updates signed with UMBRA's release key. The server image carries the latest published release, so it too follows server upgrades. See [Desktop app](/docs/desktop-app/#updates).

## What to back up

| What | Where | Why it matters |
|---|---|---|
| `.env` | checkout root | Addresses and generated secrets |
| `headscale-data` volume | Docker | Machine registry, node keys, Let's Encrypt certificate. Without it, every node and client must re-enroll. |
| `umbra-pgdata` volume | Docker | Accounts, teams, permissions, metrics and history |

`caddy-data` and `derper-certs` hold certificates that are re-issued automatically and do not need a backup.

## Moving to another host

`scripts/migrate-volumes.sh` exports and imports both volumes:

```bash
# on the old host, with the stack running
./scripts/migrate-volumes.sh export ./umbra-backup

# copy ./umbra-backup and .env, then on the new host, before the first deploy
./scripts/migrate-volumes.sh import ./umbra-backup
./deploy.sh
```

The database travels as a SQL dump, not as a volume copy. The TimescaleDB image writes `postgresql.conf` into the data directory sized for the host's RAM on first start, so a raw volume copied from a larger machine fails on a Raspberry Pi with `could not map anonymous shared memory`. Headscale's SQLite volume is copied as is.

After the move, point the router's port forwards (443/tcp, 3478/udp) and the `hs` DNS record at the new host.

:::caution
Never copy the `umbra-pgdata` volume directly between hosts, and never change the pinned TimescaleDB image tag casually: a dump only restores into the same TimescaleDB version.
:::
