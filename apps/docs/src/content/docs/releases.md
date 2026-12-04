---
title: "Versions and releases"
description: "How UMBRA is versioned, how to find your version, and the documentation of older versions."
---

## Three version numbers

UMBRA ships three things on their own schedules:

| Component | Version | Tag | Where to read it |
|---|---|---|---|
| Server (API, dashboard, Headscale setup) | `0.8.0` | `v0.8.0` | `GET /api/v1/health`, **Settings → About** |
| Agent | `1.1.0` | built with the server | The node's page; `GET /api/v1/agent/version` |
| Desktop app | `0.1.5` | `desktop-v0.1.5` | **Settings → Application** in the app |

This documentation follows the **server** version. Agents and the desktop app are updated by the server you run, so a server version implies their versions.

```bash
curl -s https://umbra-api.example.com/api/v1/health
```

```json
{ "status": "ok", "version": "0.8.0" }
```

## Version numbers

Versions follow `MAJOR.MINOR.PATCH`. Before 1.0:

- a **minor** release (0.8 → 0.9) can change configuration, behaviour or the API; its notes say what to do;
- a **patch** release (0.8.0 → 0.8.1) only fixes bugs.

Database migrations always run forward, automatically, when the API starts. Going back to an older version after a migration is not supported: restore a backup instead.

## Documentation for older versions

The documentation at [umbravpn.io/docs](/docs/) describes the latest release. When a new minor version comes out, the documentation of the previous one is archived and stays online at its own address, for example `/docs/0.8/`, with a version selector in the header.

If your server runs an older version than the one documented here, use the selector, or the address of your version.

## Changelog

### 0.8.0 — public beta

First numbered release, and the opening of UMBRA to the public.

- **Install**: `deploy.sh` creates `.env` from `.env.example` and generates `APP_KEY`, `DB_PASSWORD` and the Headscale API key on first run.
- **Single sign-on**: OpenID Connect login through your own identity server, on the web and in the desktop app.
- **Sessions**: sessions whose machine never joined, or that went silent for 30 minutes, are closed automatically.
- **Accounts**: disabling an account revokes its open sessions.
- **Desktop app 0.1.5**: single sign-on through the system browser; the session survives restarts.

Full history: [GitHub](https://github.com/AlecInfo/umbra/commits/main).
