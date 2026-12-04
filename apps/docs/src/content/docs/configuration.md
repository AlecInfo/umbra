---
title: "Configuration"
description: "Where settings live, which ones are required, and how changes are applied."
---

All server settings live in one file, `.env`, at the root of the `umbra` checkout. `deploy.sh` reads it, and Docker Compose passes the values to the containers. There is no configuration stored in the database except what the dashboard edits (registration mode, accounts, nodes).

## Applying a change

Edit `.env`, then run:

```bash
./deploy.sh
```

Compose recreates the containers whose environment changed. Running `docker compose up -d` directly also works, but skips the checks `deploy.sh` performs (topology, plain-HTTP warnings, tunnel config).

:::caution
`DB_PASSWORD` is written into the database when its volume is created. Changing it afterwards in `.env` locks the API out of the database. To change it, run `ALTER USER umbra PASSWORD '...'` inside the `umbra-postgres` container first.
:::

## Three kinds of settings

**Required.** The addresses of the deployment: `HEADSCALE_TLS_HOSTNAME`, `HEADSCALE_EXTERNAL_URL`, `WEB_PUBLIC_URL`, `API_PUBLIC_URL`, and `CLOUDFLARE_TUNNEL_TOKEN` for the recommended topology.

**Generated.** `APP_KEY`, `DB_PASSWORD` and `HEADSCALE_API_KEY` are filled in by `deploy.sh` on the first deploy. Keep a copy of `.env` with your backups. `APP_KEY` encrypts short-lived state, such as a single sign-on flow in progress; session tokens are stored hashed in the database and do not depend on it.

**Optional.** Email (`SMTP_*`, `MAIL_FROM*`) and single sign-on (`OIDC_*`). Without them, UMBRA works fully; see below.

The complete list, with types and defaults, is in the [Environment reference](/docs/environment/).

## Addresses are baked into commands

`API_PUBLIC_URL` and `HEADSCALE_EXTERNAL_URL` are written into every install command and every client connect command. Nodes enrolled with an address keep using it. Changing either after nodes are enrolled means re-enrolling them, so pick them once.

## Email

Without `SMTP_HOST`, the API sends nothing and returns secrets to the caller instead: invitation codes and temporary passwords are shown once in the dashboard, for you to pass on. With SMTP configured, they are emailed and no longer shown, and alert emails are sent.

```bash title=".env"
SMTP_HOST=mail.example.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=umbra@example.com
SMTP_PASS=...
MAIL_FROM=umbra@example.com
MAIL_FROM_NAME=UMBRA
```

`SMTP_SECURE=true` is for implicit TLS (usually port 465). On 587, leave it `false`: the connection is upgraded with STARTTLS.

## Single sign-on

Optional OIDC login through your own identity server. See [Single sign-on](/docs/sso/).

## See also

- [Environment reference](/docs/environment/)
- [Network reference](/docs/network/)
