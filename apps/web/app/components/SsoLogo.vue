<script setup lang="ts">
// The identity server's logo on the single sign-on button (utils/ssoLogos.ts),
// in its brand colour, or a key when it is not one we carry.
const props = defineProps<{ icon?: string | null; size?: number }>()
const colorMode = useColorMode()

const logo = computed(() => (props.icon && SSO_LOGOS[props.icon]) || null)
const fill = computed(() => {
  const l = logo.value
  if (!l?.color) return 'currentColor'
  return l.dark && colorMode.value === 'dark' ? 'currentColor' : l.color
})
const px = computed(() => `${props.size ?? 18}px`)
</script>

<template>
  <!-- svg: constant markup from utils/ssoLogos.ts, never from a request. -->
  <svg
    v-if="logo?.svg"
    :viewBox="logo.viewBox"
    :width="px"
    :height="px"
    aria-hidden="true"
    class="sso-logo"
    v-html="logo.svg"
  />
  <svg
    v-else-if="logo?.path"
    :viewBox="logo.viewBox"
    :width="px"
    :height="px"
    aria-hidden="true"
    class="sso-logo"
  ><path :fill="fill" :d="logo.path" /></svg>
  <UIcon v-else name="i-lucide-key-round" :style="{ width: px, height: px }" />
</template>

<style scoped>
.sso-logo { flex-shrink: 0; }
</style>
