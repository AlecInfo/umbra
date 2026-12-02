import { useAuthStore } from '~/stores/auth'
import { useNodesStore } from '~/stores/nodes'
import { SIMPLE_ROUTES, useUiMode } from '~/composables/useUiMode'

// Sends each person to their interface — simple or full (useUiMode) — whatever the
// screen. It used to go by width alone: every phone got the reduced UI and every
// laptop the full one. The choice needs the account and its nodes, which are
// loaded here — on the server too, so the first page arrives filled in rather
// than as an empty dashboard that completes itself request by request.
export default defineNuxtRouteMiddleware(async (to) => {

  const publicRoutes = ['/login', '/register', '/onboarding', '/server']
  if (publicRoutes.includes(to.path)) return

  // Old addresses of the simple interface.
  if (to.path === '/mobile') return navigateTo('/simple')
  if (to.path === '/mobile-settings') return navigateTo('/simple-settings')

  const auth = useAuthStore()
  if (!auth.isAuthenticated) return
  const nodes = useNodesStore()
  if (!auth.user) await auth.fetchMe()
  // The API refused the session (expired, revoked from another device).
  if (!auth.isAuthenticated) return navigateTo('/login')
  if (!nodes.loaded) await nodes.fetchNodes()

  const { mode } = useUiMode()
  const onSimple = SIMPLE_ROUTES.includes(to.path)
  if (mode.value === 'simple' && !onSimple) return navigateTo('/simple')
  if (mode.value === 'full' && onSimple) return navigateTo('/')
})
