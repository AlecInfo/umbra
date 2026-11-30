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
  const appMode = useRuntimeConfig().public.app
  const token = appMode
    ? useCookie<string | null>('umbra-auth-token', { maxAge: 60 * 60 * 24 * 30, sameSite: 'lax' })
    : ref<string | null>(null)
  const signedIn = useCookie<string | null>('umbra-signed-in')
  const user = ref<ApiUser | null>(null)
  // Set on accounts provisioned with a temporary password: the dashboard
  // blocks on a change-password modal until it clears.
  const mustChangePassword = ref(false)
  // Whether the server can send email at all (SMTP configured).
  const mailEnabled = ref(false)

  const isAuthenticated = computed(() => appMode ? !!token.value : !!signedIn.value)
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
    token.value = null
    user.value = null
    mustChangePassword.value = false
    syncSession()
  }

  async function login(email: string, password: string) {
    const res = await $fetch<AuthResponse>(`${apiBase()}/auth/login`, {
      method: 'POST',
      body: { email, password },
    })
    clearAccountState()
    if (res.token) token.value = res.token.value
    syncSession()
    user.value = res.user
    mustChangePassword.value = res.mustChangePassword ?? false
  }

  async function register(email: string, password: string, name?: string) {
    const res = await $fetch<AuthResponse>(`${apiBase()}/auth/register`, {
      method: 'POST',
      body: { email, password, name },
    })
    clearAccountState()
    if (res.token) token.value = res.token.value
    syncSession()
    user.value = res.user
    mustChangePassword.value = false
  }

  async function logout() {
    if (isAuthenticated.value) {
      try {
        await $fetch(`${apiBase()}/auth/logout`, { method: 'POST', headers: authHeaders() })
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
      const res = await $fetch<{ user: ApiUser; mustChangePassword?: boolean; mailEnabled?: boolean }>(
        `${apiBase()}/auth/me`,
        { headers: authHeaders() }
      )
      user.value = res.user
      mustChangePassword.value = res.mustChangePassword ?? false
      mailEnabled.value = res.mailEnabled ?? false
    } catch (e: any) {
      // Only the server saying the token is no good ends the session. An
      // unreachable server (Pi rebooting, tunnel down, app opened offline)
      // says nothing about the token, and used to sign people out.
      if (e?.response?.status === 401) forget()
    }
  }

  return { token, user, mustChangePassword, mailEnabled, isAuthenticated, isOperator, login, register, logout, forget, fetchMe, authHeaders }
})
