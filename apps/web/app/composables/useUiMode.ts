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
| everywhere. Otherwise: simple for an account whose every node it may only
| connect through; full for everyone else — read access included, including a new account with no node yet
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
    // Simple is for people who only connect. Someone given read access is
    // there to watch a node — its metrics live in the full dashboard, and the
    // simple one would offer them a connect button they are not allowed to use.
    const onlyConnects = nodes.nodes.every(n => n.permission === 'connect')
    return onlyConnects ? 'simple' : 'full'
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
