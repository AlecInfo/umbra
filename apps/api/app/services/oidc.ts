import * as client from 'openid-client'
import encryption from '@adonisjs/core/services/encryption'
import db from '@adonisjs/lucid/services/db'
import { DateTime } from 'luxon'
import env from '#start/env'
import User from '#models/user'
import UserIdentity from '#models/user_identity'
import Invitation from '#models/invitation'
import { getInstanceSettings, isFirstAccount } from '#services/instance'

/*
| Single sign-on through the instance's own identity server.
|
| A homelab often already runs one (Authentik, Keycloak, Authelia, Zitadel…),
| and its people would rather not have one more password. The operator
| declares it in .env, the way the rest of UMBRA is configured: the secret
| stays out of the database, the setup is reproducible, and a broken setting
| can always be fixed without first having to sign in.
|
| One identity server per instance, like most self-hosted apps: a homelab has
| one. Talking to it is the only network traffic this adds, and it is the
| operator's own server — nothing leaves for a third party.
|
| The flow is the standard authorization code flow with PKCE, state and nonce,
| as a confidential client. Its redirect lands on the dashboard
| (/auth/oidc/callback, apps/web/server/routes), which relays the answer here
| and turns the token it gets back into the HttpOnly session cookie, exactly as
| a password login does. Between the two legs nothing is stored on this side:
| the verifier, state and nonce travel encrypted with APP_KEY and expire after
| ten minutes, in a cookie the dashboard sets on the browser that started — so
| an answer cannot be replayed from another browser (login CSRF).
*/

export interface OidcSettings {
  issuer: string
  clientId: string
  clientSecret: string | undefined
  displayName: string
  /** Which logo the button shows (apps/web/app/utils/ssoLogos.ts), or null. */
  icon: string | null
  scopes: string
  redirectUri: string
  autoRegister: boolean
  disablePasswordLogin: boolean
}

/** Null unless the instance has a usable single sign-on setup. */
export function oidcSettings(): OidcSettings | null {
  const issuer = env.get('OIDC_ISSUER_URL')?.trim()
  const clientId = env.get('OIDC_CLIENT_ID')?.trim()
  const web = env.get('WEB_PUBLIC_URL')?.trim().replace(/\/+$/, '')
  const redirectUri = env.get('OIDC_REDIRECT_URL')?.trim() || (web ? `${web}/auth/oidc/callback` : '')
  if (!issuer || !clientId || !redirectUri) return null

  return {
    issuer,
    clientId,
    clientSecret: env.get('OIDC_CLIENT_SECRET')?.trim() || undefined,
    displayName: env.get('OIDC_DISPLAY_NAME')?.trim() || 'SSO',
    icon: ssoIcon(issuer, env.get('OIDC_DISPLAY_NAME')),
    scopes: env.get('OIDC_SCOPES')?.trim() || 'openid profile email',
    redirectUri,
    autoRegister: env.get('OIDC_AUTO_REGISTER') ?? true,
    disablePasswordLogin: env.get('OIDC_DISABLE_PASSWORD_LOGIN') ?? false,
  }
}

/*
| The button's logo: OIDC_ICON when set ('none' for the plain key), otherwise
| guessed from the issuer's shape or the display name. The dashboard ignores a
| name it has no logo for.
*/
const KNOWN_ICONS = [
  'authentik', 'authelia', 'keycloak', 'fusionauth', 'ory', 'okta', 'auth0', 'entra',
  'google', 'gitlab', 'github', 'gitea', 'forgejo', 'nextcloud', 'openid',
]

function ssoIcon(issuer: string, displayName: string | undefined): string | null {
  const explicit = env.get('OIDC_ICON')?.trim().toLowerCase()
  if (explicit) return explicit === 'none' ? null : explicit
  const name = (displayName ?? '').toLowerCase()
  const byName = KNOWN_ICONS.find((k) => name.includes(k))
  if (byName) return byName
  if (issuer.includes('/application/o/')) return 'authentik'
  if (issuer.includes('/realms/')) return 'keycloak'
  if (issuer.includes('login.microsoftonline.com')) return 'entra'
  return null
}

/**
 * Whether passwords still open the door. Turning them off only takes effect
 * once single sign-on is actually configured: a typo in OIDC_ISSUER_URL must
 * not lock everyone out.
 */
export function passwordLoginEnabled(): boolean {
  const s = oidcSettings()
  return !(s && s.disablePasswordLogin)
}

/** A reason the sign-in did not go through, worded by the dashboard. */
export class OidcError extends Error {
  constructor(
    public code:
      | 'not_configured'
      | 'expired'
      | 'failed'
      | 'no_email'
      | 'email_unverified'
      | 'registration_closed'
      | 'disabled'
      | 'already_linked',
    message?: string
  ) {
    super(message ?? code)
  }
}

/** What the identity server says about the person, once checked. */
export interface OidcClaims {
  issuer: string
  subject: string
  email: string | null
  emailVerified: boolean
  name: string | null
}

interface Flow {
  state: string
  verifier: string
  nonce: string
  /** Set when a signed-in account is attaching its identity. */
  linkUserId?: string
}

const FLOW_PURPOSE = 'oidc-flow'

/*
| Discovery is done once and kept. An issuer is compared character for
| character with what the server announces, and people paste it with or
| without the trailing slash (Authentik's has one, Keycloak's not): both are
| tried before giving up. The failure is not cached, so fixing the identity
| server does not need a restart.
*/
let discovered: Promise<client.Configuration> | null = null

async function discover(s: OidcSettings): Promise<client.Configuration> {
  const options = {
    // An identity server on the LAN often answers in plain http. It is the
    // operator's own, reached from this server only.
    execute: s.issuer.startsWith('http://') ? [client.allowInsecureRequests] : [],
    timeout: 10,
  }
  const toggled = s.issuer.endsWith('/') ? s.issuer.replace(/\/+$/, '') : `${s.issuer}/`
  let found: client.Configuration
  try {
    found = await client.discovery(new URL(s.issuer), s.clientId, undefined, undefined, options)
  } catch (first) {
    try {
      found = await client.discovery(new URL(toggled), s.clientId, undefined, undefined, options)
    } catch {
      throw first
    }
  }

  // How the secret is presented. The spec's default, and what Authelia
  // expects unless told otherwise, is HTTP Basic; the library's own default
  // is the form body. Basic unless the server says it only takes the body.
  // A public client (no secret) sends only its id, with PKCE as the proof.
  const metadata = found.serverMetadata()
  const supported = metadata.token_endpoint_auth_methods_supported
  const clientAuth = !s.clientSecret
    ? client.None()
    : supported && !supported.includes('client_secret_basic') && supported.includes('client_secret_post')
      ? client.ClientSecretPost(s.clientSecret)
      : client.ClientSecretBasic(s.clientSecret)
  const config = new client.Configuration(metadata, s.clientId, s.clientSecret, clientAuth)
  for (const extension of options.execute) extension(config)
  config.timeout = options.timeout
  return config
}

function configuration(s: OidcSettings): Promise<client.Configuration> {
  if (!discovered) {
    discovered = discover(s).catch((err) => {
      discovered = null
      throw err
    })
  }
  return discovered
}

/*
| The two calls that reach the identity server, kept on an object so the tests
| can replace them (the suite never talks to a real one), the way they replace
| the Headscale client.
*/
export const oidcProvider = {
  async authorizationUrl(
    s: OidcSettings,
    params: { state: string; nonce: string; codeChallenge: string }
  ): Promise<string> {
    const config = await configuration(s)
    return client
      .buildAuthorizationUrl(config, {
        redirect_uri: s.redirectUri,
        scope: s.scopes,
        state: params.state,
        nonce: params.nonce,
        code_challenge: params.codeChallenge,
        code_challenge_method: 'S256',
      })
      .toString()
  },

  async exchange(s: OidcSettings, callbackUrl: URL, flow: Flow): Promise<OidcClaims> {
    const config = await configuration(s)
    const tokens = await client.authorizationCodeGrant(config, callbackUrl, {
      pkceCodeVerifier: flow.verifier,
      expectedState: flow.state,
      expectedNonce: flow.nonce,
      idTokenExpected: true,
    })
    const claims = tokens.claims()!
    let email = typeof claims.email === 'string' ? claims.email : null
    let verified = claims.email_verified === true
    let name = typeof claims.name === 'string' ? claims.name : null
    // Some servers keep the profile out of the ID token and only answer it
    // from userinfo.
    if (!email && config.serverMetadata().userinfo_endpoint) {
      const info = await client.fetchUserInfo(config, tokens.access_token, claims.sub)
      email = typeof info.email === 'string' ? info.email : null
      verified = info.email_verified === true
      name = name ?? (typeof info.name === 'string' ? info.name : null)
    }
    if (!name && typeof claims.preferred_username === 'string') name = claims.preferred_username
    return {
      issuer: config.serverMetadata().issuer,
      subject: claims.sub,
      email: email?.trim() || null,
      emailVerified: verified,
      name,
    }
  },
}

/*
| A sign-in started by the desktop app carries the port the app listens on in
| its state: `app.<port>.<random>`. The dashboard's callback reads it there and
| forwards the answer to http://127.0.0.1:<port>/callback (RFC 8252), so the
| operator declares one redirect URI for the browser and the app alike. The
| state is still checked as a whole against the sealed flow, and the code it
| comes with is useless without the PKCE verifier only the app holds.
*/
export const APP_STATE = /^app\.(\d{4,5})\./

/** First leg: where to send the browser, and the sealed flow to keep. */
export async function beginSignIn(
  opts: { linkUserId?: string; appPort?: number } = {}
): Promise<{ url: string; flow: string }> {
  const { linkUserId, appPort } = opts
  const s = oidcSettings()
  if (!s) throw new OidcError('not_configured')

  const flow: Flow = {
    state: appPort ? `app.${appPort}.${client.randomState()}` : client.randomState(),
    verifier: client.randomPKCECodeVerifier(),
    nonce: client.randomNonce(),
    ...(linkUserId ? { linkUserId } : {}),
  }
  let url: string
  try {
    url = await oidcProvider.authorizationUrl(s, {
      state: flow.state,
      nonce: flow.nonce,
      codeChallenge: await client.calculatePKCECodeChallenge(flow.verifier),
    })
  } catch (err) {
    console.error('OIDC discovery failed:', err)
    throw new OidcError('failed')
  }
  return { url, flow: encryption.encrypt(flow, '10 minutes', FLOW_PURPOSE) }
}

/**
 * Second leg: checks the identity server's answer against the sealed flow.
 * `query` is the callback's query string, as the browser brought it back.
 */
export async function completeSignIn(
  sealed: string,
  query: string
): Promise<{ claims: OidcClaims; linkUserId: string | null }> {
  const s = oidcSettings()
  if (!s) throw new OidcError('not_configured')

  const flow = encryption.decrypt<Flow>(sealed, FLOW_PURPOSE)
  if (!flow?.state || !flow.verifier || !flow.nonce) throw new OidcError('expired')

  // The redirect URI sent with the code must be the registered one, which is
  // this side's setting — not whatever address the request came in on.
  const callbackUrl = new URL(s.redirectUri)
  callbackUrl.search = query.startsWith('?') ? query : `?${query}`

  try {
    const claims = await oidcProvider.exchange(s, callbackUrl, flow)
    return { claims, linkUserId: flow.linkUserId ?? null }
  } catch (err) {
    console.error('OIDC sign-in failed:', err)
    throw new OidcError('failed')
  }
}

async function touch(identity: UserIdentity, claims: OidcClaims) {
  identity.email = claims.email
  identity.lastLoginAt = DateTime.now()
  await identity.save()
}

/**
 * The account these claims open, linking or creating it when the rules allow.
 *
 * 1. An identity already linked: its account, whatever the email says now.
 * 2. An account with the same email: linked, but only when the identity server
 *    vouches for the address. Without that, anyone able to set an email on
 *    the identity server could take over the UMBRA account that has it.
 * 3. Otherwise a new account, as registration would allow one.
 */
export async function accountForIdentity(claims: OidcClaims): Promise<User> {
  const identity = await UserIdentity.query()
    .where('issuer', claims.issuer)
    .where('subject', claims.subject)
    .preload('user')
    .first()
  if (identity) {
    if (!identity.user.isActive) throw new OidcError('disabled')
    await touch(identity, claims)
    return identity.user
  }

  if (!claims.email) throw new OidcError('no_email')

  const existing = await User.query()
    .whereRaw('lower(email) = ?', [claims.email.toLowerCase()])
    .first()
  if (existing) {
    if (!claims.emailVerified) throw new OidcError('email_unverified')
    if (!existing.isActive) throw new OidcError('disabled')
    await linkIdentity(existing, claims)
    return existing
  }

  const first = await isFirstAccount()
  if (!first) await assertMayRegister(claims)

  return db.transaction(async (trx) => {
    const user = await User.create(
      {
        email: claims.email!,
        passwordHash: null,
        name: claims.name?.slice(0, 100) ?? null,
        emailVerified: claims.emailVerified,
        isActive: true,
        instanceRole: first ? 'operator' : 'user',
      },
      { client: trx }
    )
    await UserIdentity.create(
      {
        userId: user.id,
        issuer: claims.issuer,
        subject: claims.subject,
        email: claims.email,
        lastLoginAt: DateTime.now(),
      },
      { client: trx }
    )
    return user
  })
}

/*
| Same rules as a password registration (auth_controller.register), plus the
| operator's switch to keep the identity server from creating accounts at all.
| An invitation is matched on the email, so there the address must be vouched
| for too.
*/
async function assertMayRegister(claims: OidcClaims) {
  const s = oidcSettings()!
  if (!s.autoRegister) throw new OidcError('registration_closed')

  const { registrationMode } = await getInstanceSettings()
  if (registrationMode === 'closed') throw new OidcError('registration_closed')
  if (registrationMode === 'invite_only') {
    const invited = claims.emailVerified
      ? await Invitation.query()
          .whereRaw('lower(email) = ?', [claims.email!.toLowerCase()])
          .whereNull('accepted_at')
          .where('expires_at', '>', DateTime.now().toSQL())
          .first()
      : null
    if (!invited) throw new OidcError('registration_closed')
  }
}

/** Attaches these claims to an account, refusing to steal or double one. */
export async function linkIdentity(user: User, claims: OidcClaims): Promise<void> {
  const taken = await UserIdentity.query()
    .where('issuer', claims.issuer)
    .where((q) => q.where('subject', claims.subject).orWhere('user_id', user.id))
    .first()
  if (taken) {
    if (taken.userId === user.id && taken.subject === claims.subject) {
      await touch(taken, claims)
      return
    }
    throw new OidcError('already_linked')
  }
  await UserIdentity.create({
    userId: user.id,
    issuer: claims.issuer,
    subject: claims.subject,
    email: claims.email,
    lastLoginAt: DateTime.now(),
  })
}

/** For tests: forget the discovered configuration. */
export function resetOidcCache() {
  discovered = null
}
