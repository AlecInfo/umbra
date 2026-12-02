import { useAuthStore, type ApiUser } from '~/stores/auth'

/*
| Starting a single sign-on, on the web and in the app alike.
|
| On the web it is a plain navigation to the dashboard's own server route
| (server/routes/auth/oidc/start.get.ts), which does the rest.
|
| In the app there is no such server: the app opens the identity server in
| the system browser and waits on a loopback port (src-tauri/src/sso.rs), then
| finishes the exchange with the instance itself and keeps the token, as after
| a password login.
*/
type Mode = 'login' | 'link'

export function useSsoSignIn() {
  const { t } = useT()
  const auth = useAuthStore()
  const waiting = useState('sso-waiting', () => false)
  const error = ref('')

  function describe(e: unknown, name: string): string {
    // The app's own codes (sso.rs) come back as plain strings.
    if (e === 'cancelled') return ''
    if (e === 'timeout') return ssoErrorText('expired', t, name) ?? ''
    if (e === 'browser') return t('auth_sso_err_browser')
    const code = (e as { data?: { code?: string } })?.data?.code
    return ssoErrorText(code ?? 'failed', t, name) ?? ''
  }

  /** Resolves true once signed in (or linked); false when it did not happen. */
  async function start(mode: Mode, name: string): Promise<boolean> {
    error.value = ''
    if (!isDesktopApp()) {
      window.location.href = mode === 'link' ? '/auth/oidc/start?link=1' : '/auth/oidc/start'
      return false
    }

    const desktop = useDesktop()
    const api = useApi()
    waiting.value = true
    try {
      const port = await desktop.ssoListen()
      const { url, flow } = await api<{ url: string; flow: string }>(
        mode === 'link' ? '/auth/oidc/link' : '/auth/oidc/start',
        { method: 'POST', body: { appPort: port } }
      )
      const query = await desktop.ssoWait(port, url)

      // The identity server said no (cancelled there, not allowed in).
      const answer = new URLSearchParams(query)
      if (answer.get('error')) {
        error.value = ssoErrorText(answer.get('error') === 'access_denied' ? 'denied' : 'failed', t, name) ?? ''
        return false
      }

      const res = await api<{ linked?: boolean; user?: ApiUser; token?: { value: string } }>(
        '/auth/oidc/callback',
        { method: 'POST', body: { flow, query }, headers: appClientHeaders() }
      )
      if (mode === 'link') {
        await auth.fetchMe()
        return !!res.linked
      }
      if (!res.token?.value || !res.user) {
        error.value = ssoErrorText('failed', t, name) ?? ''
        return false
      }
      auth.adopt(res.token.value, res.user)
      return true
    } catch (e) {
      error.value = describe(e, name)
      return false
    } finally {
      waiting.value = false
    }
  }

  function cancel() {
    if (isDesktopApp()) useDesktop().ssoCancel().catch(() => {})
    waiting.value = false
  }

  return { start, cancel, waiting, error }
}
