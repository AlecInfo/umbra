/*
| Second leg: the identity server sends the browser back here with a code.
| The API checks it against the sealed flow and answers with a session token
| (or, when linking, a confirmation); the token becomes the session cookie.
|
| This is the address to declare on the identity server as the redirect URI:
| https://<dashboard>/auth/oidc/callback
*/
import { startSession } from '../../../utils/session'
import { FLOW_COOKIE, apiBaseFor, flowCookieOptions, forwardedHeaders } from '../../../utils/oidc'

export default defineEventHandler(async (event) => {
  const flow = getCookie(event, FLOW_COOKIE)
  const link = getCookie(event, `${FLOW_COOKIE}-mode`) === 'link'
  // Single use, whatever happens next.
  deleteCookie(event, FLOW_COOKIE, flowCookieOptions(event))
  deleteCookie(event, `${FLOW_COOKIE}-mode`, flowCookieOptions(event))

  const back = link ? '/settings' : '/login'
  const fail = (code: string) => sendRedirect(event, `${back}?oidc_error=${encodeURIComponent(code)}`, 302)

  // The identity server said no (cancelled, access denied for this app…).
  const query = getQuery(event)
  if (query.error) return fail(query.error === 'access_denied' ? 'denied' : 'failed')
  if (!flow) return fail('expired')

  let res: Response
  try {
    res = await fetch(`${apiBaseFor(event)}/auth/oidc/callback`, {
      method: 'POST',
      headers: forwardedHeaders(event),
      body: JSON.stringify({ flow, query: getRequestURL(event).search }),
    })
  } catch {
    return fail('failed')
  }
  const data = await res.json().catch(() => ({})) as {
    code?: string
    linked?: boolean
    token?: { value?: string; expiresAt?: string | null }
  }
  if (!res.ok) return fail(data.code ?? 'failed')

  if (data.linked) return sendRedirect(event, '/settings?oidc=linked', 302)
  if (!data.token?.value) return fail('failed')

  startSession(event, data.token.value, data.token.expiresAt ?? null)
  return sendRedirect(event, '/', 302)
})
