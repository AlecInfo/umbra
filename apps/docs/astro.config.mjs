// @ts-check
import { defineConfig } from 'astro/config'
import starlight from '@astrojs/starlight'
import starlightLinksValidator from 'starlight-links-validator'

/*
| The UMBRA documentation, served at umbravpn.io/docs.
|
| Built as a static site and copied into the landing's output on deploy
| (.github/workflows/deploy-landing.yml). Search is Pagefind, built into
| Starlight: the index is generated at build time and searched in the
| browser, so no query leaves the visitor's machine.
|
| English lives at the root, French under /fr. Versions: see README.md.
*/
export default defineConfig({
  site: 'https://umbravpn.io',
  base: '/docs',
  integrations: [
    starlight({
      title: 'UMBRA',
      description: 'Documentation for UMBRA, the self-hosted WireGuard network manager.',
      favicon: '/favicon.svg',
      defaultLocale: 'root',
      locales: {
        root: { label: 'English', lang: 'en' },
        fr: { label: 'Français', lang: 'fr' }
      },
      social: [{ icon: 'github', label: 'GitHub', href: 'https://github.com/AlecInfo/umbra' }],
      editLink: { baseUrl: 'https://github.com/AlecInfo/umbra/edit/main/apps/docs/' },
      lastUpdated: false,
      // The landing's wordmark, theme toggle and FR | EN switch, sharing its
      // stored preferences (same origin). See src/components/.
      components: {
        ThemeProvider: './src/components/ThemeProvider.astro',
        ThemeSelect: './src/components/ThemeSelect.astro',
        LanguageSelect: './src/components/LanguageSelect.astro'
      },
      // Fails the build on a link to a page or heading that does not exist.
      plugins: [starlightLinksValidator()],
      customCss: [
        '@fontsource/jetbrains-mono/400.css',
        '@fontsource/jetbrains-mono/600.css',
        '@fontsource/syne/latin-800.css',
        './src/styles/umbra.css'
      ],
      sidebar: [
        {
          label: 'Getting started',
          translations: { fr: 'Démarrer' },
          items: ['index', 'architecture', 'install', 'configuration', 'upgrading']
        },
        {
          label: 'Guides',
          translations: { fr: 'Guides' },
          items: ['nodes', 'connect', 'desktop-app', 'sharing', 'administration', 'sso']
        },
        {
          label: 'Reference',
          translations: { fr: 'Référence' },
          items: ['environment', 'network', 'agent', 'agent-protocol', 'api', 'api-endpoints', 'data']
        },
        {
          label: 'Help',
          translations: { fr: 'Aide' },
          items: ['troubleshooting', 'releases']
        }
      ]
    })
  ]
})
