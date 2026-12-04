---
title: "Upgrading and backups"
description: "Updating the server, the agents and the app; backing up and moving to another host."
---

UMBRA has three things to update: the server, the agents on your nodes, and the desktop app. Only the server needs you.

## Upgrading the server

A server runs a **release**: a tag `vX.Y.Z` of the repository. At the end of each deploy, `deploy.sh` says when a newer one exists:

```text
UMBRA 0.9.0 is available (this server runs 0.8.0).
Read its notes (https://umbravpn.io/docs/releases/), then:
  git fetch --tags && git checkout v0.9.0 && ./deploy.sh
```

1. Read the release's notes in [Versions and releases](/docs/releases/#changelog). A minor release (0.8 → 0.9) can ask for a step before or after deploying, such as a new variable in `.env`.
2. From the checkout on the server:

   ```bash
   git fetch --tags
   git checkout v0.9.0
   ./deploy.sh
   ```

`deploy.sh` resolves the images for the checked-out commit:

- it **pulls** `ghcr.io/alecinfo/umbra-api` and `umbra-web` tagged with the commit's SHA, built and tested by CI for that exact commit. For a release, they are the images also tagged `0.9.0`;
- it **builds locally** instead when files under `apps/`, `packages/` or `agent/` have local changes, when GitHub is unreachable, or when you run `UMBRA_BUILD=1 ./deploy.sh`. A local build takes several minutes on a Raspberry Pi.

Database migrations run automatically when the API container starts. Old image tags are removed after each deploy.

:::caution
Going back to an older release after its migrations ran is not supported: restore a backup instead (see below). Back up before a minor upgrade.
:::

:::note
`git checkout` alone changes nothing that is running. The containers only change when `deploy.sh` (or `docker compose up -d`) recreates them. A release checkout is a *detached HEAD*: `git pull` does not apply to it, `git fetch --tags` and `git checkout` do.
:::

### Following `main`

The `main` branch carries work that passed CI but is not released yet. Running it (`git checkout main`, then `git pull && ./deploy.sh`) is how UMBRA is developed and tested, not how to run it for others: its database migrations can change before a release, and this documentation describes releases. `deploy.sh` waits for CI to publish a fresh commit (about five minutes) and refuses a commit whose CI failed.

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
