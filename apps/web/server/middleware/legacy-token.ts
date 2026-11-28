/*
| Before the session moved to an HttpOnly cookie (utils/session.ts), the web
| dashboard kept its token in umbra-auth-token, readable by any script on the
| page and valid for 30 days. Browsers that still hold one lose it on their next
| visit, and sign in again. The packaged apps still use that name, but they have
| no server and never come through here.
*/
const LEGACY = 'umbra-auth-token'

export default defineEventHandler((event) => {
  if (getCookie(event, LEGACY) !== undefined) deleteCookie(event, LEGACY, { path: '/' })
})
