<script setup lang="ts">
// The product shot under the hero: a real capture of the dashboard (apps/web) on demo
// data, one per theme and language (public/screens/). Both themes are in the markup and
// CSS shows the one that matches; loading="lazy" keeps the hidden one from downloading.
const { lang, t } = useLandingT()
</script>

<template>
  <section class="l-showcase">
    <div class="wrap">
      <!-- Tilted back, it straightens as it scrolls into view (see main.css). -->
      <div class="sc-stage">
        <figure class="sc-window">
          <div class="sc-titlebar">
            UMBRA — Dashboard
          </div>
          <img
            class="sc-shot sc-dark"
            :src="`/screens/dashboard-dark-${lang}.webp`"
            :alt="t('ss_alt')"
            width="2880"
            height="1800"
            loading="lazy"
            decoding="async"
          >
          <img
            class="sc-shot sc-light"
            :src="`/screens/dashboard-light-${lang}.webp`"
            :alt="t('ss_alt')"
            width="2880"
            height="1800"
            loading="lazy"
            decoding="async"
          >
        </figure>
      </div>
      <p class="sc-caption">
        {{ t('ss_caption') }}
      </p>
    </div>
  </section>
</template>
