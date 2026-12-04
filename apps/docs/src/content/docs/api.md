---
title: "API"
description: "Base URL, authentication, conventions, errors and rate limits of the HTTP API."
---

The dashboard, the desktop app and the agent all use the same HTTP API. Anything they do, a script can do. This page covers what applies to every request; each endpoint is described in [API endpoints](/docs/api-endpoints/), and the agent's three requests in [Agent protocol](/docs/agent-protocol/).

## Base URL

```text
https://umbra-api.example.com/api/v1
```

The value of `API_PUBLIC_URL`. Two paths live outside `/api/v1`: `GET /install.sh` and `GET /releases/<file>`.

## Authentication

### Session tokens

Sign in to obtain a token:

```bash
curl -s https://umbra-api.example.com/api/v1/auth/login \
  -H 'content-type: application/json' \
  -d '{"email":"you@example.com","password":"..."}'
```

```json
{
  "user": { "id": "0193…", "email": "you@example.com", "instanceRole": "operator", "…": "…" },
  "mustChangePassword": false,
  "token": {
    "type": "auth_token",
    "value": "umbra_…",
    "expiresAt": "2027-01-01T00:00:00.000Z"
  }
}
```

Send `token.value` as a bearer token on every request:

```bash
curl -s https://umbra-api.example.com/api/v1/nodes \
  -H "authorization: Bearer umbra_…"
```

| Property | Value |
|---|---|
| Format | `umbra_` followed by an opaque secret |
| Lifetime | 30 days |
| Storage | Hashed in `auth_access_tokens`; the clear value is only returned once |
| Name | The request's `User-Agent` (first 100 characters), or the desktop app's `X-Umbra-Client` |
| Revocation | `DELETE /auth/sessions/:id`, `POST /auth/logout` (current token), disabling or deleting the account |

When `mustChangePassword` is `true` (an account created or reset by an operator), the dashboard requires a password change before anything else. The API itself does not block other calls.

:::note
API keys created on the **API keys** page are stored but not yet accepted by the API. Use a session token for scripts until they are.
:::

### Agent tokens

Agents authenticate with their own tokens, issued at registration. They are only valid on `/agent/*`. See [Agent protocol](/docs/agent-protocol/).

### The web dashboard

The dashboard never exposes its token to the page. Its server keeps the token in an HttpOnly cookie (`umbra-session`) and relays `/api/v1/*` calls made to its own origin, adding the `Authorization` header. Writes through the relay are refused unless they come from the dashboard's own origin. This is why the dashboard's domain does not need CORS, while the API allows only `WEB_PUBLIC_URL` and the desktop app's origins.

## Conventions

- Request and response bodies are JSON. User-facing fields are `camelCase`; the agent protocol uses `snake_case`.
- Identifiers are UUIDv7 strings.
- Timestamps are ISO 8601 in UTC.
- `PATCH` is partial: omitted fields are left unchanged, `null` clears a nullable field.

### Pagination

`GET /nodes` is paginated:

| Parameter | Default | Range |
|---|---|---|
| `page` | `1` | ≥ 1 |
| `perPage` | `50` | 1–200 |

```json
{
  "meta": { "total": 3, "perPage": 50, "currentPage": 1, "lastPage": 1, "firstPage": 1 },
  "data": [ ]
}
```

Other lists return everything, or a fixed number of the most recent items (stated per endpoint).

## Errors

| Status | Meaning |
|---|---|
| `400` | Malformed request outside validation (for example both `email` and `orgId`) |
| `401` | Token missing, expired or revoked |
| `403` | Authenticated, but not allowed |
| `404` | Not found, **or** not visible to you: resources you have no access to are reported as missing, so their existence is not disclosed |
| `409` | Conflict with the current state (email already used, last operator) |
| `422` | Validation failed |
| `429` | Rate limit reached; see `Retry-After` |
| `502` | An upstream (Headscale, the identity server) failed |

Error bodies carry a `message`:

```json
{ "message": "Node introuvable" }
```

Validation errors list each field:

```json
{
  "errors": [
    { "field": "email", "rule": "email", "message": "The email field must be a valid email address" }
  ]
}
```

Single sign-on errors also carry a machine-readable `code` (`expired`, `email_unverified`, `registration_closed`…), listed in [Single sign-on](/docs/sso/).

:::caution
Most `message` strings are currently in French. Rely on the status code and, where present, `code`, not on the text.
:::

## Rate limits

Per client IP, in a sliding window:

| Endpoint | Limit |
|---|---|
| `POST /auth/login`, `POST /auth/oidc/*` | 10 per minute, then blocked 5 minutes |
| `POST /auth/register` | 5 per hour |
| `POST /agent/register` | 10 per hour |

Behind the tunnel, the client IP is read from `X-Forwarded-For`, trusted only when the request comes from a private address (Caddy, the dashboard's relay).
