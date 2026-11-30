/*
| The app's version and its updates, shared by the corner notice (AppUpdate)
| and the settings pages, so a check started from one shows in the other.
| Everything is inert in a browser: there is no app to version or update.
*/
import type { AppUpdate } from '~/composables/useDesktop'

type CheckResult = 'none' | 'up_to_date' | 'available' | 'error'

export function useAppUpdate() {
  const desktop = useDesktop()
  const server = useServerUrl()

  const version = useState<string | null>('app-version', () => null)
  const update = useState<AppUpdate | null>('app-update', () => null)
  const checking = useState('app-update-checking', () => false)
  const installing = useState('app-update-installing', () => false)
  const lastResult = useState<CheckResult>('app-update-result', () => 'none')

  async function loadVersion() {
    if (!desktop.available || version.value) return
    try { version.value = await desktop.version() } catch { /* shown as a dash */ }
  }

  async function check() {
    if (!desktop.available || checking.value) return
    checking.value = true
    try {
      update.value = await desktop.checkUpdate(server.apiBase.value)
      lastResult.value = update.value ? 'available' : 'up_to_date'
    } catch {
      // Offline, or an instance older than updates.
      lastResult.value = 'error'
    } finally {
      checking.value = false
    }
  }

  /** Restarts the app on success, so returning means it failed. */
  async function install(): Promise<boolean> {
    installing.value = true
    try {
      await desktop.installUpdate(server.apiBase.value)
      return true
    } catch {
      return false
    } finally {
      installing.value = false
    }
  }

  return { available: desktop.available, version, update, checking, installing, lastResult, loadVersion, check, install }
}

/** "0.1.2 · up to date", for the settings rows of both interfaces. */
export function appStatusText(app: ReturnType<typeof useAppUpdate>, t: (key: string, vars?: Record<string, string>) => string): string {
  const v = app.version.value ?? t('common_dash')
  if (app.update.value) return `${v} · ${t('app_update_available', { version: app.update.value.version })}`
  if (app.lastResult.value === 'up_to_date') return `${v} · ${t('app_up_to_date')}`
  if (app.lastResult.value === 'error') return `${v} · ${t('app_update_check_failed')}`
  return v
}
