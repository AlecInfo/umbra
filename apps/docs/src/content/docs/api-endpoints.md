---
title: "API endpoints"
description: "Every endpoint of the HTTP API: parameters, bodies, responses and required permission."
---

Paths are relative to `/api/v1`. Authentication, errors and pagination are described in [API](/docs/api/). Unless marked **public**, every endpoint requires a session token.

## Authentication

### `GET /auth/methods` — public

The sign-in methods this instance offers.

```json
{ "password": true, "sso": { "name": "Authentik", "icon": "authentik" } }
```

`sso` is `null` without single sign-on; `password` is `false` when `OIDC_DISABLE_PASSWORD_LOGIN` is in effect.

### `POST /auth/register` — public

| Field | Type | |
|---|---|---|
| `email` | email, ≤ 255 | Lower-cased |
| `password` | string, 8–128 | |
| `name` | string, 1–100 | Optional |

Returns `201` with `user` and `token`, as login does. Subject to the [registration mode](/docs/administration/#registration-modes): `403` when it refuses. `409` if the email is taken.

### `POST /auth/login` — public

| Field | Type |
|---|---|
| `email` | email |
| `password` | string |

Returns `user`, `mustChangePassword` and `token`. `400` on wrong credentials, `403` for a disabled account or when passwords are disabled (`code: "password_disabled"`).

### `POST /auth/logout`

Revokes the current token. `204`.

### Single sign-on

`POST /auth/oidc/start`, `POST /auth/oidc/callback` (public) and `POST`/`DELETE /auth/oidc/link` are called by the dashboard's server and the desktop app; their flow is described in [Single sign-on](/docs/sso/). They are not meant for scripts.

## Account

### `GET /auth/me`

```json
{
  "user": {
    "id": "0193…",
    "email": "you@example.com",
    "name": "You",
    "avatarUrl": null,
    "emailVerified": false,
    "instanceRole": "user",
    "notificationPrefs": { "offline": true, "system": true },
    "agentDefaults": { "heartbeatIntervalSeconds": 10, "autoUpdate": true },
    "uiMode": null
  },
  "mustChangePassword": false,
  "mailEnabled": true,
  "hasPassword": true,
  "sso": { "name": "Authentik", "icon": "authentik", "linked": true, "email": "you@example.com" }
}
```

### `PATCH /auth/me`

| Field | Type | Effect |
|---|---|---|
| `name` | string, 1–100 | |
| `avatarUrl` | URL or `null` | |
| `notificationPrefs.offline` | boolean | Email when a node goes offline |
| `notificationPrefs.system` | boolean | Email when a metric threshold is crossed |
| `uiMode` | `"simple"`, `"full"` or `null` | `null` returns to the automatic choice |
| `agentDefaults.heartbeatIntervalSeconds` | 5–300 | Also applied to all your personal nodes |
| `agentDefaults.autoUpdate` | boolean | Also applied to all your personal nodes |

Returns `{ "user": … }`.

### `POST /auth/change-password`

`currentPassword`, `newPassword` (8–128). `204`; `401` on a wrong current password; `400` for an account without a password.

### `GET /auth/sessions`

```json
{
  "tokens": [
    { "id": "…", "name": "UMBRA-App (Linux)", "createdAt": "…", "lastUsedAt": "…", "expiresAt": "…", "isCurrent": true }
  ]
}
```

### `DELETE /auth/sessions/:id`

Revokes one token. `204`, or `404`.

### `GET /auth/login-logs`

The 50 most recent sign-ins and sign-outs: `id`, `action` (`login` or `logout`), `ipAddress`, `userAgent`, `createdAt`.

### `DELETE /auth/account`

Revokes every token, disables the account and deletes its Headscale tenant: its nodes and clients leave the network. `204`.

## Nodes

A node object, as returned by the list and detail endpoints:

```json
{
  "id": "0193…",
  "name": "home-pi",
  "category": "sbc",
  "status": "online",
  "hostname": "home-pi",
  "ipAddress": "203.0.113.7",
  "wireguardIp": "100.64.0.1",
  "countryCode": "CH",
  "city": "Geneva",
  "latitude": 46.2,
  "longitude": 6.14,
  "locationSource": "geoip",
  "hardwareModel": "Raspberry Pi 5 Model B Rev 1.0",
  "arch": "linux-arm64",
  "osVersion": "Debian GNU/Linux 12 (bookworm)",
  "agentVersion": "1.1.0",
  "heartbeatIntervalSeconds": 10,
  "autoUpdate": true,
  "lastSeenAt": "2026-12-02T10:15:00.000+00:00",
  "ownerUserId": "0193…",
  "ownerOrgId": null,
  "org": null,
  "permission": "admin",
  "latestMetric": { "cpuPercent": 3.2, "memoryPercent": 41.5, "…": "…" }
}
```

| Field | Values |
|---|---|
| `category` | `sbc`, `vps`, `router`, `nas`, `desktop`, `other` |
| `status` | `pending` (never reported), `online`, `warning` (an alert is firing), `offline`, `error` |
| `locationSource` | `geoip` (follows the public IP), `manual` (never overwritten), `null` |
| `permission` | Your effective permission: `read`, `connect`, `manage`, `admin` |

### `GET /nodes`

The nodes you can see, newest first, paginated. Filters: `orgId`, `status`, `category`, `page`, `perPage`.

### `POST /nodes`

| Field | Type | |
|---|---|---|
| `name` | string, 1–100 | Required |
| `category` | category | Default `other` |
| `orgId` | UUID | Create it for a team you are owner or admin of |

Returns `201 { "node": … }` in `pending` status. Generate its install command with `POST /nodes/:id/enroll-token`.

### `GET /nodes/:id` — `read`

`{ "node": … }`, with an extra `agent` object: `version`, `latestVersion`, `updateAvailable`, `tokenExpiresAt`, `heartbeatIntervalSeconds`, and `settingsApplied` (`true`, `false` while a change is pending, `null` for agents older than 1.1.0).

### `PATCH /nodes/:id` — `manage`

| Field | Type | |
|---|---|---|
| `name` | string, 1–100 | |
| `category` | category | |
| `countryCode`, `city`, `latitude`, `longitude` | | Sets a manual location |
| `autoLocation` | `true` | Returns to the IP-based location |
| `heartbeatIntervalSeconds` | 5–300 | Delivered in the next heartbeat |
| `autoUpdate` | boolean | |

### `DELETE /nodes/:id` — `admin`

Removes the machine from Headscale and soft-deletes the node. `204`.

### `POST /nodes/:id/enroll-token` — `manage`

```json
{
  "enrollToken": "…",
  "expiresAt": "2026-12-02T11:15:00.000+00:00",
  "installCommand": "curl -sSL https://umbra-api.example.com/install.sh | bash -s -- --name=home-pi --category=sbc --token=…"
}
```

Single use, valid one hour. Enrolling with it on another machine replaces the node's machine and keeps its history.

### `POST /nodes/:id/transfer` — owner

Body: `userId` **or** `orgId`. Moves the node to that account or team, and its machine to their tenant.

### `GET /nodes/:id/metrics` — `read`

With `period`, aggregated buckets for charts:

| `period` | Span | Bucket | Source |
|---|---|---|---|
| `1h` | 1 hour | 15 s | raw samples |
| `1d` | 1 day | 5 min | raw samples |
| `1w` | 7 days | 1 hour | hourly aggregate |
| `1m` | 1 month | 2 hours | hourly aggregate |
| `1y` | 1 year | 1 day | hourly aggregate |

Gauges are averaged per bucket; byte counters keep the bucket's last reading (derive rates between buckets).

Without `period`: raw samples, newest first. `since` (ISO 8601) and `limit` (default 500, max 5000).

### `GET /nodes/:id/peers` — `read`

The node's peers as last reported: `peerName`, `peerPubkey`, `allowedIps`, `endpoint`, `lastHandshakeAt`, `bytesSent`, `bytesReceived`, and `isActive` (handshake in the last three minutes).

### `GET /nodes/:id/activity` — `read`

`{ "events": [ … ] }`, newest first, `limit` 1–100 (default 20). Each event has `id`, `type`, `at`, `actor` and `data`. Types: `created`, `enrolled`, `renamed`, `transferred`, `went_offline`, `back_online`, `agent_updated`, `connected`, `disconnected` (with `durationSeconds`, `bytesSent`, `bytesReceived`).

## Sharing

### `GET /nodes/:id/members` — owner

The explicit grants on the node: accounts and teams, with their `permission`.

### `POST /nodes/:id/members` — owner

| Field | Type | |
|---|---|---|
| `email` | email | An existing account on this server… |
| `orgId` | UUID | …or a team you belong to. Exactly one of the two. |
| `permission` | `read`, `connect`, `manage`, `admin` | |

`201 { "member": … }`. `404` if no account has that email.

### `PATCH /nodes/:id/members/:memberId` — owner

`{ "permission": "connect" }`.

### `DELETE /nodes/:id/members/:memberId` — owner

`204`.

## Connections

### `POST /connect` — `connect`

Body: `{ "nodeId": "…" }`. Closes any session you have open, opens a new one, makes sure the node's tenant, policy and exit routes are in place, and returns:

```json
{
  "ok": true,
  "nodeId": "0193…",
  "nodeName": "home-pi",
  "exitNodeIp": "100.64.0.1",
  "connectCommand": "sudo tailscale up --login-server=https://hs.example.com --authkey=… --exit-node=100.64.0.1 --exit-node-allow-lan-access --accept-routes --accept-dns=false --reset",
  "switchCommand": "sudo tailscale set --exit-node=100.64.0.1 --exit-node-allow-lan-access",
  "disconnectCommand": "sudo tailscale set --exit-node=",
  "headscaleUrl": "https://hs.example.com",
  "authKey": "…"
}
```

`connectCommand` and `authKey` are `null` until the node has reported its VPN address.

### `GET /connect`

Your open session, as the network sees it:

```json
{
  "session": {
    "id": "0193…",
    "nodeId": "0193…",
    "nodeName": "home-pi",
    "state": "active",
    "connectedAt": "…",
    "deviceName": "laptop-work"
  }
}
```

`state` is `pending` until the node reports a handshake or traffic from your machine. `session` is `null` when none is open.

### `DELETE /connect`

Closes your session. The machine stays on the network; run `disconnectCommand` on it to stop routing through the node.

### `GET /connections`

The 200 most recent sessions on every node you can see, at any permission level. Filter with `status=active` or `status=ended`.

Each item: `id`, `user`, `device`, `node`, `nodeId`, `location`, `category`, `connectedAt`, `disconnectedAt`, `bytesSent`, `bytesReceived` (raw), `upload`, `download` (formatted), `clientIp` (public IP at connect time), `status`.

:::note
Read access to a node shows every session on it, including other people's devices and public IPs. Share accordingly.
:::

### `GET /alerts`

Alerts on the nodes you can see: `id`, `type`, `severity`, `node`, `nodeId`, `thresholdValue`, `thresholdUnit`, `lastValue`, `firing`, `isActive`, `triggeredAt`, `resolvedAt`, `createdAt`.

## Teams

| Method | Path | Body | Who |
|---|---|---|---|
| GET | `/orgs` | | Your teams |
| POST | `/orgs` | `name` (1–100) | Anyone; you become owner |
| GET | `/orgs/:id` | | Members |
| PATCH | `/orgs/:id` | `name` | Owner, admin |
| DELETE | `/orgs/:id` | | Owner. Deletes the team's tenant. |
| GET | `/orgs/:id/members` | | Members |
| PATCH | `/orgs/:id/members/:userId` | `role`: `admin` or `member` | Owner, admin |
| DELETE | `/orgs/:id/members/:userId` | | Owner, admin, or yourself |
| GET | `/orgs/:id/invitations` | | Owner, admin |
| POST | `/orgs/:id/invitations` | `email`, `role` | Owner, admin |
| DELETE | `/orgs/:id/invitations/:invitationId` | | Owner, admin |
| POST | `/orgs/invitations/accept` | `token` | The invitee |

An admin cannot change or remove the team's owner. Any member can leave a team by removing themselves.

`POST /orgs/:id/invitations` returns the invitation `token` (`umbra_invite_…`) only when the server cannot send email; otherwise it is emailed and `token` is `null`. Inviting the same email again replaces the pending invitation.

## Instance

Operators only; other accounts get `404`.

| Method | Path | |
|---|---|---|
| GET | `/admin/overview` | Counts: accounts, operators, nodes, teams |
| GET | `/admin/users` | Every account, with node count, role and status |
| POST | `/admin/users` | `email`, `name`; creates the account with a temporary password |
| PATCH | `/admin/users/:id` | `name`, `email`, `isActive`, `instanceRole` |
| DELETE | `/admin/users/:id` | Deletes the account and its tenant |
| POST | `/admin/users/:id/reset-password` | Issues a new temporary password |
| GET | `/admin/orgs` | Every team |
| PATCH, DELETE | `/admin/orgs/:id` | |
| POST, PATCH, DELETE | `/admin/orgs/:id/members` … | Manage any team's members |
| GET, PATCH | `/admin/settings` | `registrationMode`: `open`, `invite_only`, `closed` |

## Other public endpoints

| Path | |
|---|---|
| `GET /health` | `{"status":"ok","version":"0.8.0"}` |
| `GET /desktop/update` | Desktop app update manifest, `204` when none is published |
| `GET /desktop/files/:file` | Files listed in that manifest |
| `GET /places?q=` | Town search, 2–100 characters (GeoNames, local), for placing a node by hand |
| `GET /places/nearest?lat=&lng=` | Nearest town to coordinates |
