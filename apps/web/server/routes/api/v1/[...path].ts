/*
| The dashboard's API calls, relayed to the API with the session attached.
|
| The page calls /api/v1/* on its own origin and this handler adds the
| Authorization header from the HttpOnly session cookie (see utils/session.ts).
| Login and registration hand the new token to the cookie and take it out of
| the response body; signing out or deleting the account clears it, and so does
| any 401, which means the token is no longer valid.
|
| Authenticating by cookie brings CSRF with it: a page on another site can make
| the browser send that cookie. SameSite=Lax already keeps it off cross-site
| POSTs, but not off sibling subdomains, which count as the same site. So a
| request that changes anything must also come from this origin.
|
| The packaged apps have no server and never come through here: they keep the
| token themselves and call the instance directly.
*/
import { SESSION_COOKIE, endSession, startSession } from '../../../utils/session'

const OPENS_SESSION = new Set(['auth/login', 'auth/register'])
const ENDS_SESSION = new Set(['POST auth/logout', 'DELETE auth/account'])
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

// What the API needs from the browser's request. Not the cookies: the API does
// not read them, and the session cookie has no business leaving this server.
const FORWARDED_REQUEST = ['accept', 'accept-language', 'content-type', 'user-agent']
// What the browser needs from the API's answer. Content-Length is left to the
// runtime, since the body may be rewritten.
const FORWARDED_RESPONSE = ['content-type', 'content-disposition', 'cache-control', 'retry-after']

export default defineEventHandler(async (event) => {
  const method = event.method
  const path = (getRouterParam(event, 'path') ?? '').replace(/^\/+/, '')

  if (!SAFE_METHODS.has(method)) {
    const origin = getRequestHeader(event, 'origin')
    const host = getRequestHost(event, { xForwardedHost: true })
    // "null" comes from sandboxed frames and file:// pages: refused too.
    if (origin && URL.parse(origin)?.host !== host) {
      throw createError({ statusCode: 403, statusMessage: 'Cross-origin request refused' })
    }
  }

  const config = useRuntimeConfig(event)
  const base = (config.apiBaseSsr || config.public.apiBase).replace(/\/+$/, '')
  const target = `${base}/${path}${getRequestURL(event).search}`

  const headers = new Headers()
  for (const name of FORWARDED_REQUEST) {
    const value = getRequestHeader(event, name)
    if (value) headers.set(name, value)
  }
  const token = getCookie(event, SESSION_COOKIE)
  if (token) headers.set('authorization', `Bearer ${token}`)
  // The API reads the visitor's address from this chain (it trusts private
  // proxies), so this hop appends itself the way Caddy does.
  const chain = getRequestHeader(event, 'x-forwarded-for')
  const peer = event.node.req.socket.remoteAddress
  if (chain || peer) headers.set('x-forwarded-for', [chain, peer].filter(Boolean).join(', '))

  const raw = SAFE_METHODS.has(method) ? undefined : await readRawBody(event, false)
  const body = raw ? new Uint8Array(raw) : undefined

  let res: Response
  try {
    res = await fetch(target, { method, headers, body, redirect: 'manual' })
  } catch {
    throw createError({ statusCode: 502, statusMessage: 'API unreachable' })
  }

  setResponseStatus(event, res.status, res.statusText)
  for (const name of FORWARDED_RESPONSE) {
    const value = res.headers.get(name)
    if (value) setResponseHeader(event, name, value)
  }

  if (res.status === 401 && token) endSession(event)
  if (res.ok && ENDS_SESSION.has(`${method} ${path}`)) endSession(event)

  if (res.ok && method === 'POST' && OPENS_SESSION.has(path)) {
    const data = await res.json() as { token?: { value?: string; expiresAt?: string | null } }
    if (data.token?.value) {
      startSession(event, data.token.value, data.token.expiresAt ?? null)
      delete data.token
    }
    return data
  }

  // Signing out works even when the API cannot confirm it: the cookie goes.
  if (!res.ok && method === 'POST' && path === 'auth/logout') endSession(event)

  return res.body ? sendStream(event, res.body) : null
})
