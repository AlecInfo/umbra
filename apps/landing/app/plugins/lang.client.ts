import type { Lang } from '~/composables/useLandingT'

/*
| The site is prerendered once, in English. On load, the page takes the
| language from that prerendered state, so a visitor who had picked French
| was shown English again on every visit until they picked it once more.
|
| Once mounted (switching earlier would not match the server's HTML), apply
| the language they chose, or, on a first visit, their browser's.
*/
export default defineNuxtPlugin((nuxtApp) => {
  nuxtApp.hook('app:mounted', () => {
    // Read from the document, not useCookie(): useLandingT declares this
    // cookie with an 'en' default, which would hide that nothing was chosen.
    const raw = /(?:^|;\s*)umbra-lang=(fr|en)(?:;|$)/.exec(document.cookie)?.[1]
    const chosen = raw as Lang | undefined
    const wanted: Lang = chosen ?? (navigator.language?.toLowerCase().startsWith('fr') ? 'fr' : 'en')
    const lang = useState<Lang>('umbra-lang')
    if (lang.value !== wanted) lang.value = wanted
  })
})
