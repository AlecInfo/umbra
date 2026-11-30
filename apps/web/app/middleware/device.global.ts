import { useAuthStore } from '~/stores/auth'
import { useNodesStore } from '~/stores/nodes'
import { SIMPLE_ROUTES, useUiMode } from '~/composables/useUiMode'

// Sends each person to their interface — simple or full (useUiMode) — whatever the
// screen. It used to go by width alone: every phone got the reduced UI and every
// laptop the full one. Client-side only: the choice needs the account and its nodes.
export default defineNuxtRouteMiddleware(async (to) => {
  if (!import.meta.client) return

  const publicRoutes = ['/login', '/register', '/onboarding', '/server']
  if (publicRoutes.includes(to.path)) return

  // Old addresses of the simple interface.
  if (to.path === '/mobile') return navigateTo('/simple')
  if (to.path === '/mobile-settings') return navigateTo('/simple-settings')

  const auth = useAuthStore()
  if (!auth.isAuthenticated) return
  const nodes = useNodesStore()
  if (!auth.user) await auth.fetchMe()
  if (!nodes.loaded) await nodes.fetchNodes()

  const { mode } = useUiMode()
  const onSimple = SIMPLE_ROUTES.includes(to.path)
  if (mode.value === 'simple' && !onSimple) return navigateTo('/simple')
  if (mode.value === 'full' && onSimple) return navigateTo('/')
})
