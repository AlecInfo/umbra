import { test } from '@japa/runner'
import db from '@adonisjs/lucid/services/db'
import env from '#start/env'
import { oidcProvider, resetOidcCache, type OidcClaims } from '#services/oidc'

/*
| Single sign-on, without an identity server: the two calls that would reach
| one are replaced (services/oidc.ts), and the identity server's answer is
| whatever `answer` holds. Everything around them — sealed state, account
| lookup, linking and registration rules — is the real code.
*/

const auth = (t: string) => ({ Authorization: `Bearer ${t}` })
const ISSUER = 'https://idp.test/application/o/umbra/'

const KEYS = [
  'OIDC_ISSUER_URL',
  'OIDC_CLIENT_ID',
  'OIDC_CLIENT_SECRET',
  'OIDC_DISPLAY_NAME',
  'OIDC_REDIRECT_URL',
  'OIDC_AUTO_REGISTER',
  'OIDC_DISABLE_PASSWORD_LOGIN',
] as const

let answer: Omit<OidcClaims, 'issuer'>

function claims(over: Partial<OidcClaims> = {}): Omit<OidcClaims, 'issuer'> {
  return { subject: 'sub-1', email: 'sso@test.io', emailVerified: true, name: 'Sso Person', ...over }
}

/** Both legs, the way the dashboard's server routes drive them. */
async function signIn(client: any, headers?: Record<string, string>) {
  const start = headers
    ? await client.post('/api/v1/auth/oidc/link').headers(headers)
    : await client.post('/api/v1/auth/oidc/start')
  start.assertStatus(200)
  const state = new URL(start.body().url).searchParams.get('state')!
  return client
    .post('/api/v1/auth/oidc/callback')
    .json({ flow: start.body().flow, query: `?code=abc&state=${state}` })
}

test.group('Single sign-on (OIDC)', (group) => {
  const saved: Record<string, unknown> = {}
  const original = { ...oidcProvider }

  group.each.setup(() => {
    for (const k of KEYS) saved[k] = env.get(k)
    env.set('OIDC_ISSUER_URL', ISSUER)
    env.set('OIDC_CLIENT_ID', 'umbra')
    env.set('OIDC_CLIENT_SECRET', 'secret')
    env.set('OIDC_DISPLAY_NAME', 'Authentik')
    env.set('OIDC_REDIRECT_URL', 'https://umbra.test/auth/oidc/callback')
    resetOidcCache()
    answer = claims()

    oidcProvider.authorizationUrl = async (_s, p) =>
      `https://idp.test/authorize?state=${p.state}&nonce=${p.nonce}&code_challenge=${p.codeChallenge}`
    // Stands in for the token exchange, keeping its one check that matters
    // here: the state brought back must be the one that was sealed.
    oidcProvider.exchange = async (s, url, flow) => {
      if (url.searchParams.get('state') !== flow.state) throw new Error('state mismatch')
      if (url.origin + url.pathname !== s.redirectUri) throw new Error('redirect_uri mismatch')
      return { issuer: ISSUER, ...answer }
    }

    return () => {
      for (const k of KEYS) {
        env.set(k, saved[k] as any)
        // set() also writes process.env, where undefined would become the
        // string "undefined".
        if (saved[k] === undefined) delete process.env[k]
      }
      Object.assign(oidcProvider, original)
      resetOidcCache()
    }
  })

  test('the login page is told what is on offer', async ({ client, assert }) => {
    const on = await client.get('/api/v1/auth/methods')
    assert.deepEqual(on.body(), { password: true, sso: { name: 'Authentik', icon: 'authentik' } })

    env.set('OIDC_ISSUER_URL', '')
    const off = await client.get('/api/v1/auth/methods')
    assert.deepEqual(off.body(), { password: true, sso: null })
    const start = await client.post('/api/v1/auth/oidc/start')
    start.assertStatus(404)
  })

  test('a first sign-in creates the account, later ones find it by identity', async ({ client, assert }) => {
    const first = await signIn(client)
    first.assertStatus(200)
    assert.match(first.body().token.value, /^umbra_/)
    assert.equal(first.body().user.email, 'sso@test.io')
    // The very first account of the instance runs it, as with a password.
    assert.equal(first.body().user.instanceRole, 'operator')

    // The identity server changed the address: still the same account.
    answer = claims({ email: 'renamed@test.io' })
    const again = await signIn(client)
    again.assertStatus(200)
    assert.equal(again.body().user.id, first.body().user.id)

    const me = await client.get('/api/v1/auth/me').headers(auth(again.body().token.value))
    assert.equal(me.body().hasPassword, false)
    assert.deepEqual(me.body().sso, { name: 'Authentik', icon: 'authentik', linked: true, email: 'renamed@test.io' })
  })

  test('an existing account is attached only when the email is vouched for', async ({ client, assert }) => {
    const reg = await client.post('/api/v1/auth/register').json({ email: 'Sso@test.io', password: 'supersecret' })

    answer = claims({ emailVerified: false })
    const refused = await signIn(client)
    refused.assertStatus(403)
    assert.equal(refused.body().code, 'email_unverified')

    answer = claims()
    const linked = await signIn(client)
    linked.assertStatus(200)
    assert.equal(linked.body().user.id, reg.body().user.id)
  })

  test('the desktop app gets its loopback port in the state, and signs in with it', async ({ client, assert }) => {
    const start = await client.post('/api/v1/auth/oidc/start').json({ appPort: 49152 })
    start.assertStatus(200)
    const state = new URL(start.body().url).searchParams.get('state')!
    assert.match(state, /^app\.49152\./)

    const done = await client
      .post('/api/v1/auth/oidc/callback')
      .header('X-Umbra-Client', 'UMBRA-App (Linux)')
      .json({ flow: start.body().flow, query: `?code=abc&state=${state}` })
    done.assertStatus(200)
    assert.match(done.body().token.value, /^umbra_/)

    const sessions = await client.get('/api/v1/auth/sessions').headers(auth(done.body().token.value))
    assert.include(sessions.body().tokens.map((t: any) => t.name), 'UMBRA-App (Linux)')

    // Only unprivileged ports: the answer must not be aimed at a system service.
    const low = await client.post('/api/v1/auth/oidc/start').json({ appPort: 80 })
    low.assertStatus(422)
  })

  test('a flow that was tampered with or replayed elsewhere is refused', async ({ client, assert }) => {
    const start = await client.post('/api/v1/auth/oidc/start')
    const forged = await client
      .post('/api/v1/auth/oidc/callback')
      .json({ flow: start.body().flow + 'x', query: '?code=abc&state=whatever' })
    forged.assertStatus(403)
    assert.equal(forged.body().code, 'expired')

    // A genuine flow with someone else's state: the exchange refuses it.
    const wrongState = await client
      .post('/api/v1/auth/oidc/callback')
      .json({ flow: start.body().flow, query: '?code=abc&state=not-the-one' })
    wrongState.assertStatus(502)
    assert.equal(wrongState.body().code, 'failed')
  })

  test('registration rules apply to accounts the identity server would create', async ({ client, assert }) => {
    await client.post('/api/v1/auth/register').json({ email: 'owner@test.io', password: 'supersecret' })

    await db.from('instance_settings').where('id', 1).update({ registration_mode: 'closed' })
    const closed = await signIn(client)
    closed.assertStatus(403)
    assert.equal(closed.body().code, 'registration_closed')

    await db.from('instance_settings').where('id', 1).update({ registration_mode: 'open' })
    env.set('OIDC_AUTO_REGISTER', false)
    const noAuto = await signIn(client)
    noAuto.assertStatus(403)
    assert.equal(noAuto.body().code, 'registration_closed')

    env.set('OIDC_AUTO_REGISTER', true)
    const created = await signIn(client)
    created.assertStatus(200)
    assert.equal(created.body().user.instanceRole, 'user')
  })

  test('a signed-in account links its identity, and can unlink while it has a password', async ({ client, assert }) => {
    const reg = await client.post('/api/v1/auth/register').json({ email: 'linker@test.io', password: 'supersecret' })
    const token = reg.body().token.value

    // Different address on the identity server: linking from inside the
    // account is what makes that safe.
    answer = claims({ email: 'other@test.io', emailVerified: false })
    const link = await signIn(client, auth(token))
    link.assertStatus(200)
    assert.deepEqual(link.body(), { linked: true })

    const viaSso = await signIn(client)
    assert.equal(viaSso.body().user.id, reg.body().user.id)

    // The same identity cannot be attached to a second account.
    const other = await client.post('/api/v1/auth/register').json({ email: 'second@test.io', password: 'supersecret' })
    const steal = await signIn(client, auth(other.body().token.value))
    steal.assertStatus(403)
    assert.equal(steal.body().code, 'already_linked')

    const unlink = await client.delete('/api/v1/auth/oidc/link').headers(auth(token))
    unlink.assertStatus(204)
  })

  test('an account with no password cannot cut its only way in', async ({ client, assert }) => {
    const first = await signIn(client)
    const unlink = await client.delete('/api/v1/auth/oidc/link').headers(auth(first.body().token.value))
    unlink.assertStatus(400)
    assert.equal(unlink.body().code, 'only_way_in')
  })

  test('passwords can be switched off, but only once single sign-on works', async ({ client, assert }) => {
    await client.post('/api/v1/auth/register').json({ email: 'pw@test.io', password: 'supersecret' })

    env.set('OIDC_DISABLE_PASSWORD_LOGIN', true)
    const login = await client.post('/api/v1/auth/login').json({ email: 'pw@test.io', password: 'supersecret' })
    login.assertStatus(403)
    assert.equal(login.body().code, 'password_disabled')
    const methods = await client.get('/api/v1/auth/methods')
    assert.equal(methods.body().password, false)

    // A broken setup must not lock everyone out.
    env.set('OIDC_ISSUER_URL', '')
    const fallback = await client.post('/api/v1/auth/login').json({ email: 'pw@test.io', password: 'supersecret' })
    fallback.assertStatus(200)
  })

  test('the app names its sessions itself', async ({ client, assert }) => {
    await client.post('/api/v1/auth/register').json({ email: 'app@test.io', password: 'supersecret' })
    const login = await client
      .post('/api/v1/auth/login')
      .header('X-Umbra-Client', 'UMBRA-App (Linux)')
      .json({ email: 'app@test.io', password: 'supersecret' })
    const sessions = await client.get('/api/v1/auth/sessions').headers(auth(login.body().token.value))
    assert.include(sessions.body().tokens.map((t: any) => t.name), 'UMBRA-App (Linux)')

    // Anything not in that exact shape falls back to the user-agent.
    const junk = await client
      .post('/api/v1/auth/login')
      .header('X-Umbra-Client', '<script>')
      .header('User-Agent', 'curl/8')
      .json({ email: 'app@test.io', password: 'supersecret' })
    const after = await client.get('/api/v1/auth/sessions').headers(auth(junk.body().token.value))
    assert.notInclude(after.body().tokens.map((t: any) => t.name), '<script>')
  })
})

/*
| The real client against a minimal identity server on localhost: discovery,
| the authorization URL, PKCE, the code exchange with client authentication,
| and the signed ID token (signature, audience, nonce). Over plain http, as an
| identity server on a LAN would be.
*/
import { createServer, type Server } from 'node:http'
import { createHash, generateKeyPairSync, sign } from 'node:crypto'

test.group('Single sign-on against a real OIDC exchange', (group) => {
  let server: Server
  let issuer = ''
  const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
  const jwk = { ...publicKey.export({ format: 'jwk' }), kid: 'k1', alg: 'RS256', use: 'sig' }
  const pending = new Map<string, { challenge: string; nonce: string }>()
  const b64 = (v: object | Buffer) => Buffer.from(v instanceof Buffer ? v : JSON.stringify(v)).toString('base64url')
  const saved: Record<string, unknown> = {}

  group.setup(async () => {
    server = createServer(async (req, res) => {
      const url = new URL(req.url!, issuer)
      const json = (status: number, body: object) => {
        res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body))
      }
      if (url.pathname === '/.well-known/openid-configuration') {
        return json(200, {
          issuer,
          authorization_endpoint: `${issuer}/authorize`,
          token_endpoint: `${issuer}/token`,
          jwks_uri: `${issuer}/jwks`,
          response_types_supported: ['code'],
          subject_types_supported: ['public'],
          id_token_signing_alg_values_supported: ['RS256'],
          code_challenge_methods_supported: ['S256'],
        })
      }
      if (url.pathname === '/jwks') return json(200, { keys: [jwk] })
      if (url.pathname === '/token' && req.method === 'POST') {
        let raw = ''
        for await (const chunk of req) raw += chunk
        const form = new URLSearchParams(raw)
        const basic = Buffer.from((req.headers.authorization ?? '').replace(/^Basic /, ''), 'base64').toString()
        const grant = pending.get(form.get('code') ?? '')
        const verifier = createHash('sha256').update(form.get('code_verifier') ?? '').digest('base64url')
        if (basic !== 'umbra:secret') return json(401, { error: 'invalid_client' })
        if (!grant || verifier !== grant.challenge) return json(400, { error: 'invalid_grant' })
        if (form.get('redirect_uri') !== 'https://umbra.test/auth/oidc/callback') return json(400, { error: 'invalid_grant' })
        const now = Math.floor(Date.now() / 1000)
        const head = b64({ alg: 'RS256', typ: 'JWT', kid: 'k1' })
        const body = b64({
          iss: issuer, aud: 'umbra', sub: 'real-sub', nonce: grant.nonce, iat: now, exp: now + 300,
          email: 'real@test.io', email_verified: true, preferred_username: 'real',
        })
        const sig = sign('sha256', Buffer.from(`${head}.${body}`), privateKey).toString('base64url')
        return json(200, { access_token: 'at', token_type: 'Bearer', expires_in: 300, id_token: `${head}.${body}.${sig}` })
      }
      json(404, {})
    })
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
    const port = (server.address() as { port: number }).port
    issuer = `http://127.0.0.1:${port}`

    for (const k of KEYS) saved[k] = env.get(k)
    env.set('OIDC_ISSUER_URL', issuer)
    env.set('OIDC_CLIENT_ID', 'umbra')
    env.set('OIDC_CLIENT_SECRET', 'secret')
    env.set('OIDC_REDIRECT_URL', 'https://umbra.test/auth/oidc/callback')
    resetOidcCache()

    return async () => {
      for (const k of KEYS) {
        env.set(k, saved[k] as any)
        if (saved[k] === undefined) delete process.env[k]
      }
      resetOidcCache()
      await new Promise((resolve) => server.close(resolve))
    }
  })

  test('a full sign-in goes through', async ({ client, assert }) => {
    const start = await client.post('/api/v1/auth/oidc/start')
    start.assertStatus(200)
    const authorize = new URL(start.body().url)
    assert.equal(authorize.origin + authorize.pathname, `${issuer}/authorize`)
    assert.equal(authorize.searchParams.get('code_challenge_method'), 'S256')
    assert.equal(authorize.searchParams.get('redirect_uri'), 'https://umbra.test/auth/oidc/callback')

    // What the identity server does once the person has signed in there.
    pending.set('the-code', {
      challenge: authorize.searchParams.get('code_challenge')!,
      nonce: authorize.searchParams.get('nonce')!,
    })
    const done = await client.post('/api/v1/auth/oidc/callback').json({
      flow: start.body().flow,
      query: `?code=the-code&state=${authorize.searchParams.get('state')}`,
    })
    done.assertStatus(200)
    assert.equal(done.body().user.email, 'real@test.io')
    assert.equal(done.body().user.name, 'real')
    assert.match(done.body().token.value, /^umbra_/)

    // The code is good once; the same answer again is refused.
    pending.delete('the-code')
    const replay = await client.post('/api/v1/auth/oidc/callback').json({
      flow: start.body().flow,
      query: `?code=the-code&state=${authorize.searchParams.get('state')}`,
    })
    replay.assertStatus(502)
  })
})
