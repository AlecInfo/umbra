<script setup lang="ts">
// « Le problème »: three objections side by side, then the turn. No scroll effect.
// The contour lines mark the turn: above them, their servers; from there on, your ground.
const { t } = useLandingT()
</script>

<template>
  <section
    id="problem"
    class="l-section"
  >
    <div class="wrap">
      <div class="l-sh reveal">
        <div class="l-sh-eyebrow">
          {{ t('prob_eyebrow') }}
        </div>
        <h2 class="l-sh-title">
          {{ t('prob_t1') }}<br>
          <span style="color:var(--muted)">{{ t('prob_t2') }}</span>
        </h2>
      </div>

      <div class="l-prob-grid">
        <article
          v-for="i in 3"
          :key="i"
          class="l-prob-item reveal"
          :class="`d${i}`"
        >
          <h3 class="l-prob-title">
            {{ t(`prob_${i}t`) }}
          </h3>
          <p class="l-prob-desc">
            {{ t(`prob_${i}d`) }}
          </p>
        </article>
      </div>

      <!-- The turn: the sentence on the left, your ground drawn in the empty half beside it. -->
      <div class="l-prob-turn">
        <div class="l-prob-turn-text reveal">
          <p class="l-prob-turn-title">
            {{ t('prob_transition') }}
          </p>
          <p class="l-prob-desc">
            {{ t('trust_fix') }}
          </p>
        </div>
        <LandingContours
          :seed="7"
          class="l-contours-turn"
        />
      </div>
    </div>
  </section>
</template>
