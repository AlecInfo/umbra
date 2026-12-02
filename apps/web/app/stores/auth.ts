import { defineStore } from 'pinia'
import { useNodesStore } from '~/stores/nodes'

export interface ApiUser {
  id: string
  email: string
  name: string | null
  avatarUrl: string | null
  emailVerified: boolean
  // Who runs this deployment. Grants no access to anyone's nodes — it only
  // unlocks the instance administration section.
  instanceRole: 'user' | 'operator'
  // Which alert emails this person wants.
  notificationPrefs: { offline: boolean; system: boolean }
  // Agent settings for this account's personal nodes.
  agentDefaults: { heartbeatIntervalSeconds: number; autoUpdate: boolean }
  // Which interface: 'simple', 'full', or null for automatic (useUiMode).
  uiMode: 'simple' | 'full' | null
}

interface AuthResponse {
  user: ApiUser
  mustChangePassword?: boolean
  // Only in the packaged apps: on the web the dashboard's server keeps it.
  token?: { type: string; value: string; expiresAt: string | null }
}

export const useAuthStore = defineStore('auth', () => {
  // On the web the session token is an HttpOnly cookie this page never sees
  // (server/utils/session.ts); `signedIn` only says one exists. The packaged
  // apps have no server in between, so there the page keeps the token and
  // sends it itself. Not a cookie the web build reads, and never part of the
  // store's state there: Pinia serializes state into the rendered HTML.
  // localStorage, not a cookie: the apps are served from a custom scheme
  // (tauri://), whose cookies the webview keeps in memory only — the session
  // was lost every time the app quit. The token still expires on the server
  // (30 days), and a 401 clears it here.
  const appMode = useRuntimeConfig().public.app
  const token = appMode
    ? useLocalStorage<string | null>('umbra.auth_token', null)
    : ref<string | null>(null)
  const signedIn = useCookie<string | null>('umbra-signed-in')
  const user = ref<ApiUser | null>(null)
  // Set on accounts provisioned with a temporary password: the dashboard
  // blocks on a change-password modal until it clears.
  const mustChangePassword = ref(false)
  // Whether the server can send email at all (SMTP configured).
  const mailEnabled = ref(false)
  // An account reached only through single sign-on has no password.
  const hasPassword = ref(true)
  // The instance's identity server, and whether this account is linked to it.
  const sso = ref<{ name: string; icon: string | null; linked: boolean; email: string | null } | null>(null)

  // What this page just did to the session, ahead of the cookie. The server
  // sets and clears umbra-signed-in, but the page sees it change late: where
  // the browser has the Cookie Store API, Nuxt only updates its copy on the
  // store's change event, which fires after the navigation that follows a
  // sign-in or sign-out. Going by the cookie alone, signing out landed back on
  // the dashboard (the middleware still saw a session) until the next click.
  const sessionKnown = ref<boolean | null>(null)

  const isAuthenticated = computed(() =>
    appMode ? !!token.value : (sessionKnown.value ?? !!signedIn.value))
  const isOperator = computed(() => user.value?.instanceRole === 'operator')

  // Not useApi(): this store is what useApi() reads its token from.
  const apiBase = browserApiBase

  // The server set or cleared the cookies; this copy of them is stale.
  function syncSession() {
    if (!appMode) refreshCookie('umbra-signed-in')
  }

  function authHeaders(): Record<string, string> | undefined {
    return token.value ? { Authorization: `Bearer ${token.value}` } : undefined
  }

  /** Drops the session on this side, once the server has refused it. */
  function forget() {
    sessionKnown.value = false
    token.value = null
    user.value = null
    mustChangePassword.value = false
    syncSession()
  }

  async function login(email: string, password: string) {
    const res = await $fetch<AuthResponse>(`${apiBase()}/auth/login`, {
      method: 'POST',
      body: { email, password },
      headers: appClientHeaders(),
    })
    clearAccountState()
    if (res.token) token.value = res.token.value
    sessionKnown.value = true
    syncSession()
    user.value = res.user
    mustChangePassword.value = res.mustChangePassword ?? false
  }

  async function register(email: string, password: string, name?: string) {
    const res = await $fetch<AuthResponse>(`${apiBase()}/auth/register`, {
      method: 'POST',
      body: { email, password, name },
      headers: appClientHeaders(),
    })
    clearAccountState()
    if (res.token) token.value = res.token.value
    sessionKnown.value = true
    syncSession()
    user.value = res.user
    mustChangePassword.value = false
  }

  /** A session obtained some other way (single sign-on in the app). */
  function adopt(value: string, signedInUser: ApiUser) {
    clearAccountState()
    if (appMode) token.value = value
    sessionKnown.value = true
    user.value = signedInUser
    mustChangePassword.value = false
  }

  async function logout() {
    if (isAuthenticated.value) {
      try {
        await $fetch(`${apiBase()}/auth/logout`, {
          method: 'POST',
          headers: { ...authHeaders(), ...appClientHeaders() },
        })
      } catch { /* ignore */ }
    }
    forget()
    clearAccountState()
  }

  // Node data is per-account and partly kept in localStorage, so it has to go
  // when the account does. Signing in also clears first: a browser that never
  // reloads between two accounts would otherwise start on the previous one's
  // data and only correct itself once the fetch returns.
  function clearAccountState() {
    useNodesStore().reset()
  }

  async function fetchMe() {
    if (!isAuthenticated.value) return
    try {
      // useApi(): when rendering on the server it reaches the API directly
      // with the session cookie, so the first page already knows the account
      // (after a single sign-on redirect there is no client-side login to
      // have filled it in).
      const res = await useApi()<{
        user: ApiUser
        mustChangePassword?: boolean
        mailEnabled?: boolean
        hasPassword?: boolean
        sso?: { name: string; icon: string | null; linked: boolean; email: string | null } | null
      }>('/auth/me')
      user.value = res.user
      mustChangePassword.value = res.mustChangePassword ?? false
      mailEnabled.value = res.mailEnabled ?? false
      hasPassword.value = res.hasPassword ?? true
      sso.value = res.sso ?? null
    } catch (e: any) {
      // Only the server saying the token is no good ends the session. An
      // unreachable server (Pi rebooting, tunnel down, app opened offline)
      // says nothing about the token, and used to sign people out.
      if (e?.response?.status === 401) forget()
    }
  }

  return { token, user, mustChangePassword, mailEnabled, hasPassword, sso, isAuthenticated, isOperator, login, register, adopt, logout, forget, fetchMe, authHeaders }
})
