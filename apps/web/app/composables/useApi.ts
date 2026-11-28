import { useAuthStore } from '~/stores/auth'

export function useApi() {
  const config = useRuntimeConfig()
  const auth = useAuthStore()
  // Rendering on the server: straight to the API over the Docker network, with
  // the session cookie the browser sent (readable here, HttpOnly or not).
  // In the browser: see browserApiBase().
  const session = import.meta.server && !config.public.app ? useCookie('umbra-session').value : null
  const apiBase = import.meta.server
    ? (config.apiBaseSsr || config.public.apiBase)
    : browserApiBase()

  return $fetch.create({
    baseURL: apiBase,
    onRequest({ options }) {
      const bearer = auth.token || session
      if (bearer) {
        const headers = new Headers(options.headers)
        headers.set('Authorization', `Bearer ${bearer}`)
        options.headers = headers
      }
    },
    onResponseError({ response }) {
      if (response.status === 401) {
        auth.forget()
        // Otherwise the page stays up, failing every poll until the next
        // navigation happens to pass through the auth middleware.
        if (import.meta.client) navigateTo('/login')
      }
    },
  })
}
