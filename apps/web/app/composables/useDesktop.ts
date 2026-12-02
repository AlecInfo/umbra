/*
| Bridge to the native side, when there is one.
|
| The same Nuxt application is the website, the desktop app and the mobile app —
| Tauri only wraps it in a webview. So every call here has to be safe to reach
| from a plain browser, where the bridge simply does not exist: `available` is
| false and the UI falls back to the copy-paste commands the server already
| returns.
|
| The bridge is read off the window rather than imported from @tauri-apps/api,
| so the web build carries no Tauri code at all. Tauri injects it when
| `withGlobalTauri` is on.
*/

export interface TailscaleStatus {
  installed: boolean
  running: boolean
  ip: string | null
  /** IP of the exit node currently in use, if any. */
  exit_node: string | null
  backend_state: string | null
}

export interface AppUpdate {
  version: string
  current_version: string
  notes: string | null
}

type Invoke = <T>(cmd: string, args?: Record<string, unknown>) => Promise<T>

interface TauriWindow {
  /** Always present in Tauri 2, whatever `withGlobalTauri` is set to. */
  __TAURI_INTERNALS__?: { invoke?: Invoke }
  /** Only when `withGlobalTauri` is on. */
  __TAURI__?: { core?: { invoke: Invoke } }
}

/*
| Looked up on every call rather than cached: the webview evaluates the bundle
| before it injects these, so a value read at module load would be null forever.
*/
function bridge(): Invoke | null {
  if (!import.meta.client) return null
  const w = window as unknown as TauriWindow
  return w.__TAURI_INTERNALS__?.invoke ?? w.__TAURI__?.core?.invoke ?? null
}

/** True inside a Tauri webview — desktop or mobile — false in a browser. */
export function isDesktopApp(): boolean {
  return bridge() !== null
}

/*
| How the app names itself to the instance when it signs in. The webview's own
| user-agent says little (WebKitGTK reads as Safari, and the session name keeps
| only its first 100 characters, which then read as just "Linux"), so the
| sessions list could not tell the app from a browser.
*/
export function appClientHeaders(): Record<string, string> | undefined {
  if (!isDesktopApp()) return undefined
  const ua = navigator.userAgent
  const os = /Windows/.test(ua) ? 'Windows'
    : /Mac OS X/.test(ua) ? 'macOS'
    : /Android/.test(ua) ? 'Android'
    : /iPhone|iPad/.test(ua) ? 'iOS'
    : 'Linux'
  return { 'X-Umbra-Client': `UMBRA-App (${os})` }
}

export function useDesktop() {
  function invoke<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
    const call = bridge()
    if (!call) return Promise.reject(new Error('not running inside the app'))
    return call<T>(cmd, args)
  }

  return {
    available: isDesktopApp(),

    /** Reads local state. Needs no privileges, so it is safe to poll. */
    status: () => invoke<TailscaleStatus>('tailscale_status'),

    /** First connection: joins the mesh and selects the exit node in one step. */
    join: (loginServer: string, authKey: string, exitNode: string) =>
      invoke<string>('tailscale_join', { loginServer, authKey, exitNode }),

    /** Already on the mesh: switching exit node needs no key. */
    setExitNode: (exitNode: string) =>
      invoke<string>('tailscale_set_exit_node', { exitNode }),

    /** Stops routing through an exit node without leaving the mesh. */
    clearExitNode: () => invoke<string>('tailscale_clear_exit_node'),

    /** This app's version, from its bundle. */
    version: () => invoke<string>('plugin:app|version'),

    /** A newer app offered by this instance, or null. Never asks GitHub. */
    checkUpdate: (apiBase: string) =>
      invoke<AppUpdate | null>('app_check_update', { apiBase }),

    /** Downloads, verifies the signature, installs and restarts the app. */
    installUpdate: (apiBase: string) =>
      invoke<void>('app_install_update', { apiBase }),

    /** Single sign-on (src-tauri/src/sso.rs): opens the loopback listener. */
    ssoListen: () => invoke<number>('sso_listen'),

    /** Opens the identity server in the browser; resolves with the callback's query. */
    ssoWait: (port: number, url: string) => invoke<string>('sso_wait', { port, url }),

    /** Gives up on the sign-in in progress. */
    ssoCancel: () => invoke<void>('sso_cancel'),
  }
}
