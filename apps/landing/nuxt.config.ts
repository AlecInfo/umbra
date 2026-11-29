// Nuxt configuration — https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  modules: [
    '@nuxt/eslint',
    '@nuxt/ui',
    '@nuxtjs/sitemap'
  ],

  devtools: {
    enabled: true
  },

  app: {
    head: {
      title: 'UMBRA — Your self-hosted private network | WireGuard + Headscale',
      meta: [
        { name: 'google-site-verification', content: 'UsingBJtmIJfRNwbflBN9xbW0brPx1GuHDIcSroxDl8' },
        { name: 'description', content: 'UMBRA links your machines into one private WireGuard network run from your own server. Reach your homelab from anywhere without opening a port. Open-source, free forever.' },
        { name: 'keywords', content: 'umbra, umbra vpn, umbravpn, self-hosted vpn, wireguard manager, open-source vpn, vpn mesh network, headscale, wireguard gui, vpn manager' },
        { property: 'og:title', content: 'UMBRA — Your self-hosted private network' },
        { property: 'og:description', content: 'Your machines, one private WireGuard network, run from your own server. Open-source, free forever.' },
        { property: 'og:type', content: 'website' },
        { property: 'og:url', content: 'https://umbravpn.io' },
        { property: 'og:site_name', content: 'UMBRA' },
        { property: 'og:image', content: 'https://umbravpn.io/og-image.png' },
        { property: 'og:image:width', content: '1200' },
        { property: 'og:image:height', content: '630' },
        { property: 'og:image:type', content: 'image/png' },
        { property: 'og:locale', content: 'en_US' },
        { property: 'og:locale:alternate', content: 'fr_FR' },
        { name: 'twitter:card', content: 'summary_large_image' },
        { name: 'twitter:title', content: 'UMBRA — Your self-hosted private network' },
        { name: 'twitter:description', content: 'Your machines, one private network, your server. Free forever.' },
        { name: 'twitter:image', content: 'https://umbravpn.io/og-image.png' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { charset: 'utf-8' }
      ],
      link: [
        { rel: 'canonical', href: 'https://umbravpn.io' },
        { rel: 'apple-touch-icon', sizes: '180x180', href: '/apple-touch-icon.png' },
        { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
        { rel: 'icon', type: 'image/png', sizes: '32x32', href: '/favicon-32x32.png' }
      ],
      script: [
        {
          type: 'application/ld+json',
          innerHTML: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'SoftwareApplication',
            'name': 'UMBRA',
            'applicationCategory': 'NetworkApplication',
            'operatingSystem': 'Linux, macOS, Windows',
            'description': 'Open-source self-hosted VPN manager built on WireGuard. Deploy lightweight agents on your machines to form a personal mesh network.',
            'url': 'https://umbravpn.io',
            'image': 'https://umbravpn.io/og-image.png',
            'offers': {
              '@type': 'Offer',
              'price': '0',
              'priceCurrency': 'EUR'
            },
            'author': {
              '@type': 'Organization',
              'name': 'UMBRA',
              'url': 'https://umbravpn.io'
            }
          })
        }
      ],
      style: [
        { children: 'body{background:#0a0a0b}' }
      ]
    }
  },

  css: ['~/assets/css/main.css'],

  site: {
    url: 'https://umbravpn.io'
  },

  colorMode: {
    preference: 'dark',
    fallback: 'dark',
    classSuffix: ''
  },

  runtimeConfig: {
    smtpHost: 'mail.infomaniak.com',
    smtpPort: '587',
    smtpUser: 'contact@umbravpn.io',
    smtpPass: process.env.NUXT_SMTP_PASS || '',
    // Where the waitlist is kept (NUXT_WAITLIST_DIR). Empty = ~/umbra-waitlist.
    waitlistDir: ''
  },

  routeRules: {
    '/': { prerender: true },
    '/about': { prerender: true },
    '/privacy': { prerender: true },
    '/terms': { prerender: true },
    '/_nuxt/**': { headers: { 'cache-control': 'public, max-age=31536000, immutable' } },
    '/favicon.**': { headers: { 'cache-control': 'public, max-age=604800' } },
    '/og-image.png': { headers: { 'cache-control': 'public, max-age=604800' } }
  },

  compatibilityDate: '2025-01-15',

  nitro: {
    compressPublicAssets: true
  },

  eslint: {
    config: {
      stylistic: {
        commaDangle: 'never',
        braceStyle: '1tbs'
      }
    }
  },

  // JetBrains Mono and Syne are downloaded at build time by @nuxt/fonts (via @nuxt/ui)
  // and served from this site's /_fonts. There used to be a Google Fonts <link>: every
  // visitor of a page promising that nothing leaves your server handed their IP to Google.
  fonts: {
    families: [
      { name: 'JetBrains Mono', weights: [400, 500, 600], provider: 'google' },
      { name: 'Syne', weights: [800], provider: 'google' }
    ]
  }
})
