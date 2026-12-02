import type { H3Event } from 'h3'

/*
| The dashboard's half of single sign-on (the API's is services/oidc.ts).
|
| Both legs go through this server rather than the page: the identity server
| redirects the browser here, this server hands its answer to the API and gets
| a session token back, and that token goes straight into the HttpOnly session
| cookie — the page never sees it, as with a password login.
|
| Between the two legs the API's sealed flow (PKCE verifier, state, nonce)
| waits in a cookie of its own. That ties the answer to the browser that asked:
| a callback link sent to someone else finds no cookie and goes nowhere.
*/
export const FLOW_COOKIE = 'umbra-oidc-flow'

export function flowCookieOptions(event: H3Event) {
  return {
    path: '/auth/oidc',
    httpOnly: true,
    // Lax still travels on the identity server's top-level redirect back.
    sameSite: 'lax' as const,
    secure: getRequestProtocol(event, { xForwardedProto: true }) === 'https',
    maxAge: 600,
  }
}

export function apiBaseFor(event: H3Event): string {
  const config = useRuntimeConfig(event)
  return (config.apiBaseSsr || config.public.apiBase).replace(/\/+$/, '')
}

/** Headers the API reads the visitor from, as the /api/v1 relay sends them. */
export function forwardedHeaders(event: H3Event): Headers {
  const headers = new Headers({ 'content-type': 'application/json', accept: 'application/json' })
  const ua = getRequestHeader(event, 'user-agent')
  if (ua) headers.set('user-agent', ua)
  const chain = getRequestHeader(event, 'x-forwarded-for')
  const peer = event.node.req.socket.remoteAddress
  if (chain || peer) headers.set('x-forwarded-for', [chain, peer].filter(Boolean).join(', '))
  return headers
}
