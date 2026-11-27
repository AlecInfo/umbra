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
}

interface AuthResponse {
  user: ApiUser
  mustChangePassword?: boolean
  token: { type: string; value: string; expiresAt: string | null }
}

export const useAuthStore = defineStore('auth', () => {
  const token = useCookie<string | null>('umbra-auth-token', {
    maxAge: 60 * 60 * 24 * 30,
    sameSite: 'lax',
  })
  const user = ref<ApiUser | null>(null)
  // Set on accounts provisioned with a temporary password: the dashboard
  // blocks on a change-password modal until it clears.
  const mustChangePassword = ref(false)
  // Whether the server can send email at all (SMTP configured).
  const mailEnabled = ref(false)

  const isAuthenticated = computed(() => !!token.value)
  const isOperator = computed(() => user.value?.instanceRole === 'operator')

  function apiBase() {
    // Not useApi(): this store is what useApi() reads its token from, so it
    // talks to the API directly. It still has to honour the address the
    // packaged apps were pointed at, which is not the one baked in at build.
    return currentApiBase(useRuntimeConfig().public.apiBase)
  }

  async function login(email: string, password: string) {
    const res = await $fetch<AuthResponse>(`${apiBase()}/auth/login`, {
      method: 'POST',
      body: { email, password },
    })
    clearAccountState()
    token.value = res.token.value
    user.value = res.user
    mustChangePassword.value = res.mustChangePassword ?? false
  }

  async function register(email: string, password: string, name?: string) {
    const res = await $fetch<AuthResponse>(`${apiBase()}/auth/register`, {
      method: 'POST',
      body: { email, password, name },
    })
    clearAccountState()
    token.value = res.token.value
    user.value = res.user
    mustChangePassword.value = false
  }

  async function logout() {
    if (token.value) {
      try {
        await $fetch(`${apiBase()}/auth/logout`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token.value}` },
        })
      } catch { /* ignore */ }
    }
    token.value = null
    user.value = null
    mustChangePassword.value = false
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
    if (!token.value) return
    try {
      const res = await $fetch<{ user: ApiUser; mustChangePassword?: boolean; mailEnabled?: boolean }>(
        `${apiBase()}/auth/me`,
        { headers: { Authorization: `Bearer ${token.value}` } }
      )
      user.value = res.user
      mustChangePassword.value = res.mustChangePassword ?? false
      mailEnabled.value = res.mailEnabled ?? false
    } catch (e: any) {
      // Only the server saying the token is no good ends the session. An
      // unreachable server (Pi rebooting, tunnel down, app opened offline)
      // says nothing about the token, and used to sign people out.
      if (e?.response?.status === 401) {
        token.value = null
        user.value = null
      }
    }
  }

  return { token, user, mustChangePassword, mailEnabled, isAuthenticated, isOperator, login, register, logout, fetchMe }
})
