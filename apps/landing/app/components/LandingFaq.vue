<script setup lang="ts">
// The objections a self-hoster raises before trying it, answered plainly.
// Native <details>: keyboard and screen readers get the disclosure for free.
const { t } = useLandingT()
const QUESTIONS = 6
</script>

<template>
  <section
    id="faq"
    class="l-section"
  >
    <div class="wrap l-faq">
      <div class="l-sh reveal">
        <div class="l-sh-eyebrow">
          {{ t('faq_eyebrow') }}
        </div>
        <h2 class="l-sh-title">
          {{ t('faq_title') }}
        </h2>
      </div>
      <div class="l-faq-list reveal d1">
        <details
          v-for="i in QUESTIONS"
          :key="i"
          class="l-faq-item"
          :open="i === 1"
        >
          <summary>{{ t(`faq_q${i}`) }}</summary>
          <p>{{ t(`faq_a${i}`) }}</p>
        </details>
      </div>
    </div>
  </section>
</template>
