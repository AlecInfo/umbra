/*
| First leg of single sign-on: asks the API where to send the browser, keeps
| the sealed flow in a cookie, and redirects to the identity server.
|
| ?link=1 is a signed-in account attaching its identity from the settings;
| the API then needs to know whose, so the session goes along.
*/
import { SESSION_COOKIE } from '../../../utils/session'
import { FLOW_COOKIE, apiBaseFor, flowCookieOptions, forwardedHeaders } from '../../../utils/oidc'

export default defineEventHandler(async (event) => {
  const link = getQuery(event).link === '1'
  const back = link ? '/settings' : '/login'
  const headers = forwardedHeaders(event)

  if (link) {
    const token = getCookie(event, SESSION_COOKIE)
    if (!token) return sendRedirect(event, '/login', 302)
    headers.set('authorization', `Bearer ${token}`)
  }

  let res: Response
  try {
    res = await fetch(`${apiBaseFor(event)}/auth/oidc/${link ? 'link' : 'start'}`, { method: 'POST', headers })
  } catch {
    return sendRedirect(event, `${back}?oidc_error=failed`, 302)
  }
  const data = await res.json().catch(() => ({})) as { url?: string; flow?: string; code?: string }
  if (!res.ok || !data.url || !data.flow) {
    return sendRedirect(event, `${back}?oidc_error=${encodeURIComponent(data.code ?? 'failed')}`, 302)
  }

  setCookie(event, FLOW_COOKIE, data.flow, flowCookieOptions(event))
  // Remembered with the flow: where to come back to once it is done.
  setCookie(event, `${FLOW_COOKIE}-mode`, link ? 'link' : 'login', flowCookieOptions(event))
  return sendRedirect(event, data.url, 302)
})
