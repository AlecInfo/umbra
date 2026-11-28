import type { H3Event } from 'h3'

/*
| On the web the session token never reaches the page. It lives in an HttpOnly
| cookie that only this server reads (server/routes/api/v1/[...path].ts), so a
| script injected through a node or organisation name — typed by someone else
| and shown to everyone it is shared with — has nothing to steal.
|
| SESSION_HINT carries no secret: it only tells the page, and the route
| middleware, that a session cookie exists.
*/
export const SESSION_COOKIE = 'umbra-session'
export const SESSION_HINT = 'umbra-signed-in'

const THIRTY_DAYS = 60 * 60 * 24 * 30

function cookieOptions(event: H3Event) {
  return {
    path: '/',
    sameSite: 'lax' as const,
    // Plain HTTP only on a LAN or in development, where a Secure cookie would
    // be dropped and nobody could sign in.
    secure: getRequestProtocol(event, { xForwardedProto: true }) === 'https',
  }
}

export function startSession(event: H3Event, token: string, expiresAt: string | null) {
  const left = expiresAt ? Math.floor((Date.parse(expiresAt) - Date.now()) / 1000) : THIRTY_DAYS
  const maxAge = Number.isFinite(left) && left > 0 ? left : THIRTY_DAYS
  setCookie(event, SESSION_COOKIE, token, { ...cookieOptions(event), httpOnly: true, maxAge })
  setCookie(event, SESSION_HINT, '1', { ...cookieOptions(event), maxAge })
}

export function endSession(event: H3Event) {
  deleteCookie(event, SESSION_COOKIE, cookieOptions(event))
  deleteCookie(event, SESSION_HINT, cookieOptions(event))
}
