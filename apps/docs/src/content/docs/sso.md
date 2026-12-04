---
title: "Single sign-on"
description: "Sign in with your own OpenID Connect identity server."
---

UMBRA can delegate sign-in to an OpenID Connect provider you run: Authentik, Keycloak, Authelia, Zitadel, Pocket ID, or any compliant server. It works on the web dashboard and in the desktop app, next to passwords or instead of them.

One provider per instance, configured in `.env`. The only traffic this adds goes from the API to your identity server.

## How the flow works

UMBRA is a confidential client using the authorization code flow with PKCE, `state` and `nonce`.

1. The dashboard's server asks the API to start a sign-in. The API returns the provider's authorization URL and a **sealed flow**: the PKCE verifier, state and nonce, encrypted with `APP_KEY` and valid ten minutes.
2. The dashboard keeps the sealed flow in an HttpOnly cookie (`umbra-oidc-flow`) and redirects the browser to the provider.
3. The provider redirects to `<WEB_PUBLIC_URL>/auth/oidc/callback`. The dashboard sends the code and the sealed flow to the API.
4. The API exchanges the code, verifies the ID token, resolves the account and returns a session token, which becomes the dashboard's session cookie.

Nothing is stored between the two legs on the server side. The cookie binds the answer to the browser that started the flow, which prevents login CSRF.

The desktop app uses the same redirect URI. Its sign-ins carry a loopback port in `state`, and the callback forwards them to `http://127.0.0.1:<port>/callback` ([details](/docs/desktop-app/#single-sign-on)).

## 1. Register UMBRA on the provider

Create an OIDC application:

| Setting | Value |
|---|---|
| Client type | Confidential |
| Grant | Authorization code |
| Scopes | `openid profile email` |
| Redirect URI | `https://umbra.example.com/auth/oidc/callback` |

The redirect URI is the **dashboard's** address (`WEB_PUBLIC_URL`), not the API's.

The client secret is sent with HTTP Basic (`client_secret_basic`), unless the provider's discovery document lists only `client_secret_post`. Without a secret, UMBRA acts as a public client and relies on PKCE alone.

## 2. Configure UMBRA

```bash title=".env"
OIDC_ISSUER_URL=https://auth.example.com/application/o/umbra/
OIDC_CLIENT_ID=umbra
OIDC_CLIENT_SECRET=...
OIDC_DISPLAY_NAME=Authentik
```

Run `./deploy.sh`. The sign-in page shows a button with the display name and the provider's logo.

`OIDC_ISSUER_URL` must match the `issuer` in the provider's `/.well-known/openid-configuration`. Both forms, with and without a trailing slash, are tried. An `http://` issuer is accepted, for providers on a LAN.

Other options (scopes, redirect URI override, logo, registration) are listed in the [Environment reference](/docs/environment/#single-sign-on).

## Account matching

An account is linked to the pair **(issuer, subject)**, the provider's permanent identifier for the person. The email is never used as an identity, because it can be changed on the provider.

On a sign-in:

1. **A known identity** signs in to its linked account, whatever its email is now.
2. **An unknown identity whose email matches an account** is linked to it, only if the provider asserts `email_verified: true`. Otherwise the sign-in is refused, and the person links it themselves: signed in with their password, **Settings → Security → Link**.
3. **An unknown identity** gets a new account, if `OIDC_AUTO_REGISTER` is true (the default) and the [registration mode](/docs/administration/#registration-modes) allows it. In `invite_only` mode, the email must be verified and have a pending invitation.

The first account of an instance becomes its operator, whether it signed up with a password or through the provider.

An identity can be unlinked from **Settings → Security**, unless it is the account's only way in (no password, or passwords disabled).

## Disabling passwords

```bash title=".env"
OIDC_DISABLE_PASSWORD_LOGIN=true
```

Password sign-in and registration are refused, and the forms disappear. This setting is ignored while `OIDC_ISSUER_URL` is unset, so a broken configuration can always be reverted without locking everyone out.

:::caution
Accounts with no linked identity cannot sign in while passwords are disabled. Have the operator link their own identity first.
:::

## Provider notes

| Provider | Issuer URL |
|---|---|
| Authentik | `https://auth.example.com/application/o/<slug>/` |
| Keycloak | `https://auth.example.com/realms/<realm>` |
| Authelia | `https://auth.example.com` |
| Zitadel | `https://<instance>.zitadel.cloud` or your domain |

Some providers report `email_verified: false` by default. Account linking by email then does not happen automatically; link from **Settings → Security** instead.
