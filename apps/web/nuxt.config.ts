import { createRequire } from 'node:module'
import { dirname } from 'node:path'
import { categoryIcons } from './app/composables/useCategoryIcons'

/*
| UMBRA_APP=1 builds the same application for the Tauri shells — desktop,
| tablet and phone — instead of for a server.
|
| Two things have to change and nothing else. Rendering becomes client-only:
| there is no Node process inside the bundle to render a page, and the server
| the app talks to is not known until someone types its address. And the output
| becomes a plain directory of files, which is what Tauri embeds.
|
| Everything else is deliberately shared. The pages, the styles, the responsive
| breakpoints and the middleware that sends narrow viewports to /mobile are the
| product; the shell only decides where it runs.
*/
const isApp = process.env.UMBRA_APP === '1'

// vue-chrts' entry re-exports every chart and map, so importing a chart from it
// drags in elkjs, the world's country shapes, proj4 and turf: ~700 Ko gzip. NodeChart
// imports its two charts from their own files through the #vue-chrts/* aliases.
const vueChrtsDist = dirname(createRequire(import.meta.url).resolve('vue-chrts'))

export default defineNuxtConfig({
  compatibilityDate: '2026-02-27',
  devtools: { enabled: true },

  ssr: !isApp,

  app: {
    head: {
      // viewport-fit=cover lets the app paint under the notch; the
      // env(safe-area-inset-*) paddings in the mobile pages are 0 without it.
      viewport: 'width=device-width, initial-scale=1, viewport-fit=cover',
      style: [
        { innerHTML: 'body{background:#0a0a0b}' },
      ],
      link: [
        { rel: 'apple-touch-icon', sizes: '180x180', href: '/apple-touch-icon.png' },
        { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
        { rel: 'icon', type: 'image/png', sizes: '32x32', href: '/favicon-32x32.png' },
      ],
    },
  },
  modules: [
    '@nuxt/devtools',
    '@nuxt/ui',
    'nuxt-charts',
    '@pinia/nuxt',
    '@vueuse/nuxt',
  ],
  css: ['~/assets/css/main.css'],
  // nuxt-charts stays for its unovis aliases and transpile setup, but registers
  // no component: each one resolves to the vue-chrts entry (see #vue-chrts/*).
  // The map's land dots are a static SVG (WorldDots.vue).
  nuxtCharts: {
    include: ['none'],
  },
  // A Vite alias rather than a Nuxt one, so it stays out of tsconfig paths and the
  // types come from app/types/vue-chrts.d.ts (the files only ship prop types).
  vite: {
    resolve: {
      alias: {
        '#vue-chrts/AreaChart': `${vueChrtsDist}/components/AreaChart/AreaChart.js`,
        '#vue-chrts/LineChart': `${vueChrtsDist}/components/LineChart/LineChart.js`,
      },
    },
  },
  // JetBrains Mono and Syne are downloaded at build time by @nuxt/fonts (via
  // @nuxt/ui) and served from /_fonts. There used to be a Google Fonts <link>
  // as well: every visitor of a self-hosted VPN dashboard fetched the fonts a
  // second time and handed their IP to Google — and the offline app had none.
  // Every icon the code names ships in the JavaScript bundle. Left to fetch
  // them, @nuxt/icon asks this server and, if that takes over 1.5 s (a Pi
  // loading the Lucide set on first request), falls back to api.iconify.design —
  // which the CSP now blocks, and which handed every visitor's IP to a third
  // party. The packaged apps, with no server, fetched every icon from there.
  icon: {
    // The scan only reads components: icons named in a plain .ts file (the
    // node categories) have to be listed, or the apps show an empty square.
    clientBundle: { scan: true, icons: Object.values(categoryIcons).map(i => i.replace(/^i-lucide-/, 'lucide:')) },
    provider: isApp ? 'none' : 'server',
    fallbackToApi: false,
  },
  colorMode: {
    preference: 'dark',
    fallback:   'dark',
  },
  ui: {
    theme: {
      colors: ['umbra'],
    },
  },
  // A directory of static files for Tauri to embed. `nuxt generate` would set
  // this too, but the flag has to drive it so one command covers every shell.
  nitro: isApp ? { preset: 'static' } : {},

  runtimeConfig: {
    apiBaseSsr: process.env.NUXT_API_BASE_SSR || '',
    public: {
      // The instance's public API address: what agents and install commands
      // use, and what the packaged apps call. The web dashboard itself calls
      // its own server, which relays (server/routes/api/v1).
      apiBase: process.env.NUXT_PUBLIC_API_BASE || 'http://localhost:3333/api/v1',
      // Packaged apps: no server of ours to hold the session in an HttpOnly
      // cookie, so the page keeps the token and sends it itself.
      app: isApp,
    },
  },
})
