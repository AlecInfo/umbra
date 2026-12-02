/*
| How this instance lets people in: passwords, the instance's identity server
| (single sign-on, OIDC), or both. Asked once, shared by the login and
| registration pages.
|
| Single sign-on is a web flow for now: its two legs run on the dashboard's
| own server (server/routes/auth/oidc), which the packaged apps do not have.
| There the button is not offered.
*/
export interface AuthMethods {
  password: boolean
  sso: { name: string; icon: string | null } | null
}

export function useAuthMethods() {
  const methods = useState<AuthMethods>('auth-methods', () => ({ password: true, sso: null }))
  const loaded = useState('auth-methods-loaded', () => false)

  async function load() {
    if (loaded.value) return
    try {
      const res = await useApi()<AuthMethods>('/auth/methods')
      methods.value = {
        password: res.password,
        sso: isDesktopApp() ? null : res.sso,
      }
      // Passwords switched off but no way to use SSO here (the apps): showing
      // the form at least says why it fails, an empty page would not.
      if (!methods.value.sso) methods.value.password = true
      loaded.value = true
    } catch { /* an older API without the route: passwords only */ }
  }

  return { methods, load }
}

/** The error a single sign-on attempt came back with, worded. */
export function ssoErrorText(code: unknown, t: (k: string, p?: Record<string, string | number>) => string, name: string): string | null {
  if (typeof code !== 'string' || !code) return null
  const known = ['expired', 'failed', 'denied', 'no_email', 'email_unverified', 'registration_closed', 'disabled', 'already_linked', 'not_configured']
  return t(known.includes(code) ? `auth_sso_err_${code}` : 'auth_sso_err_failed', { name })
}
