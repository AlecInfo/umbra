<script setup lang="ts">
const { lang, t, setLang } = useLandingT()
const colorMode = useColorMode()
const isDark = computed(() => colorMode.value !== 'light')
function toggleTheme() {
  colorMode.preference = colorMode.value === 'dark' ? 'light' : 'dark'
}
</script>

<template>
  <footer class="l-footer">
    <div class="l-footer-top">
      <div>
        <div class="l-footer-brand-logo">
          UMBRA<span class="dot">.</span>
        </div>
        <div class="l-footer-brand-sub">
          {{ t('footer_sub') }}
        </div>
        <div class="l-footer-controls">
          <div class="btn-lang">
            <span
              class="btn-lang-opt"
              :class="{ active: lang === 'fr' }"
              @click="setLang('fr')"
            >FR</span>
            <div class="btn-lang-sep" />
            <span
              class="btn-lang-opt"
              :class="{ active: lang === 'en' }"
              @click="setLang('en')"
            >EN</span>
          </div>
          <button
            class="btn-icon"
            aria-label="Toggle theme"
            @click="toggleTheme"
          >
            {{ isDark ? '☀' : '☾' }}
          </button>
        </div>
      </div>
      <div class="l-footer-cols">
        <div class="l-footer-col">
          <div class="l-footer-col-title">
            {{ t('footer_col1') }}
          </div>
          <NuxtLink to="/#problem">
            {{ t('nav_why') }}
          </NuxtLink>
          <NuxtLink to="/#how">
            {{ t('nav_how') }}
          </NuxtLink>
          <NuxtLink to="/#pricing">
            {{ t('nav_pricing') }}
          </NuxtLink>
        </div>
        <div class="l-footer-col">
          <div class="l-footer-col-title">
            {{ t('footer_col2') }}
          </div>
          <a
            href="https://github.com/AlecInfo/umbra/blob/main/DEPLOYMENT.md"
            target="_blank"
            rel="noopener"
          >{{ t('footer_docs') }}</a>
          <a
            href="https://github.com/AlecInfo/umbra"
            target="_blank"
            rel="noopener"
          >GitHub</a>
          <a
            href="https://github.com/AlecInfo/umbra/tree/main/agent"
            target="_blank"
            rel="noopener"
          >{{ t('footer_agent') }}</a>
          <a
            href="https://github.com/AlecInfo/umbra/tags"
            target="_blank"
            rel="noopener"
          >{{ t('footer_changelog') }}</a>
        </div>
        <div class="l-footer-col">
          <div class="l-footer-col-title">
            {{ t('footer_col3') }}
          </div>
          <NuxtLink to="/about">
            {{ t('footer_about') }}
          </NuxtLink>
          <a href="mailto:contact@umbravpn.io">
            {{ t('footer_contact') }}
          </a>
          <NuxtLink to="/privacy">
            {{ t('footer_privacy') }}
          </NuxtLink>
          <NuxtLink to="/terms">
            {{ t('footer_terms') }}
          </NuxtLink>
        </div>
      </div>
    </div>
    <div class="l-footer-bottom">
      <div class="l-footer-copy">
        {{ t('footer_copy') }}
      </div>
      <div class="l-footer-links">
        <NuxtLink to="/privacy">
          {{ t('footer_privacy') }}
        </NuxtLink>
        <NuxtLink to="/terms">
          {{ t('footer_terms') }}
        </NuxtLink>
      </div>
    </div>
    <div
      class="l-footer-mark"
      aria-hidden="true"
    >
      UMBRA<span class="dot">.</span>
    </div>
  </footer>
</template>
