import { createHash } from 'node:crypto'

/*
| Content-Security-Policy for every page this server renders.
|
| Names of nodes, organisations and people are typed by other users and shown
| to everyone they are shared with. Vue escapes them, but should one ever reach
| the page as markup, the browser still refuses to run any script that is not
| one of ours: files from this origin, and the few inline scripts Nuxt writes
| into the page (its runtime config, the colour-mode switch). Those are allowed
| by the hash of their exact content, computed here on the rendered HTML, so
| nothing else written inline can match.
|
| Styles stay 'unsafe-inline': Vue binds style attributes and the charts set
| theirs from script. An injected style can deface a page, not read it.
|
| connect-src is 'self' because the page only talks to this server, which
| relays to the API (routes/api/v1). Not applied in development, where Vite
| injects its own scripts and a websocket.
*/
export default defineNitroPlugin((nitroApp) => {
  if (import.meta.dev) return

  nitroApp.hooks.hook('render:response', (response) => {
    if (typeof response.body !== 'string') return

    const hashes = new Set<string>()
    for (const [, attrs = '', code = ''] of response.body.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
      if (/\bsrc\s*=/i.test(attrs) || !code) continue
      // The payload (type="application/json") is data the browser never runs.
      const type = /\btype\s*=\s*["']?([^"'\s>]+)/i.exec(attrs)?.[1]?.toLowerCase()
      if (type && type !== 'module' && type !== 'text/javascript') continue
      hashes.add(`'sha256-${createHash('sha256').update(code).digest('base64')}'`)
    }

    const policy = [
      `default-src 'self'`,
      `script-src 'self' ${[...hashes].join(' ')}`.trim(),
      `style-src 'self' 'unsafe-inline'`,
      `img-src 'self' data: blob:`,
      `font-src 'self' data:`,
      `connect-src 'self'`,
      `object-src 'none'`,
      `base-uri 'self'`,
      `form-action 'self'`,
      `frame-ancestors 'none'`,
    ].join('; ')

    response.headers = { ...response.headers, 'content-security-policy': policy }
  })
})
