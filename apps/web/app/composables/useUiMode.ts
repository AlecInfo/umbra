import { useAuthStore } from '~/stores/auth'
import { useNodesStore } from '~/stores/nodes'

/*
| Which interface this person sees.
|
| Two exist. The full dashboard is for whoever runs the network: map, metrics,
| alerts, API keys. The simple one (/simple) is for whoever only uses it — a
| parent on a shared Pi: one status, one button, a list of places to go out from.
|
| It follows the person, not the screen. An explicit choice (users.ui_mode) wins
| everywhere. Otherwise: simple for an account that has nodes but administers
| none of them; full for everyone else, including a new account with no node yet
| (it is about to set one up) and the instance operator.
*/
export type UiMode = 'simple' | 'full'

export const SIMPLE_ROUTES = ['/simple', '/simple-settings']

export function useUiMode() {
  const auth = useAuthStore()
  const nodes = useNodesStore()

  const automatic = computed<UiMode>(() => {
    if (auth.isOperator) return 'full'
    if (!nodes.loaded || nodes.nodes.length === 0) return 'full'
    const administers = nodes.nodes.some(n => n.permission === 'manage' || n.permission === 'admin')
    return administers ? 'full' : 'simple'
  })

  const preference = computed(() => auth.user?.uiMode ?? null)
  const mode = computed<UiMode>(() => preference.value ?? automatic.value)

  async function setPreference(value: UiMode | null) {
    const { user } = await useApi()<{ user: NonNullable<typeof auth.user> }>('/auth/me', {
      method: 'PATCH',
      body: { uiMode: value },
    })
    auth.user = user
    await navigateTo((value ?? automatic.value) === 'simple' ? '/simple' : '/')
  }

  return { mode, preference, automatic, setPreference }
}
