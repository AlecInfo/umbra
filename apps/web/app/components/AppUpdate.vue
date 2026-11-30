<script setup lang="ts">
/*
| A newer version of the app, offered by the instance it is connected to.
|
| Only inside the packaged apps; nothing renders in a browser. Quiet on
| purpose: a line in a corner, never a dialog, and installing is the user's
| click — the app restarts, which must not happen mid-connection on its own.
| A failed check says nothing: the next one will try again.
*/
const { t } = useT()
const app = useAppUpdate()

const dismissed = ref(false)
const failed = ref(false)

async function install() {
  failed.value = false
  failed.value = !(await app.install())
}

const CHECK_EVERY = 6 * 60 * 60 * 1000
let first: ReturnType<typeof setTimeout> | null = null
let timer: ReturnType<typeof setInterval> | null = null

onMounted(() => {
  if (!app.available) return
  // Not on the very first paint: the dashboard's own requests come first.
  first = setTimeout(app.check, 4000)
  timer = setInterval(app.check, CHECK_EVERY)
})

onUnmounted(() => {
  if (first) clearTimeout(first)
  if (timer) clearInterval(timer)
})

// A check asked for again (from the settings) brings a dismissed notice back.
watch(app.update, () => { dismissed.value = false })
</script>

<template>
  <div v-if="app.update.value && !dismissed" class="app-update" role="status">
    <UIcon name="i-lucide-circle-arrow-down" class="app-update-icon" />
    <span class="app-update-text">
      {{ failed ? t('app_update_failed') : t('app_update_available', { version: app.update.value.version }) }}
    </span>
    <button class="app-update-btn" :disabled="app.installing.value" @click="install">
      {{ app.installing.value ? t('app_update_installing') : t('app_update_install') }}
    </button>
    <button class="app-update-close" :aria-label="t('app_update_later')" :disabled="app.installing.value" @click="dismissed = true">
      <UIcon name="i-lucide-x" style="width:12px;height:12px" />
    </button>
  </div>
</template>
<style scoped>
.app-update {
  position: fixed;
  top: 14px;
  right: 16px;
  z-index: 60;
  display: flex;
  align-items: center;
  gap: 10px;
  max-width: calc(100vw - 32px);
  padding: 8px 8px 8px 12px;
  font-size: 11px;
  color: var(--text);
  background: var(--surface);
  border: 1px solid var(--border2);
  border-radius: var(--r, 4px);
  box-shadow: 0 8px 24px rgb(0 0 0 / .18);
  animation: overlay-in var(--dur-enter) var(--ease-out);
}
.app-update-icon { width: 14px; height: 14px; flex-shrink: 0; color: var(--accent); }
.app-update-text { min-width: 0; }
.app-update-btn {
  flex-shrink: 0;
  padding: 4px 10px;
  font: inherit;
  color: var(--accent);
  background: color-mix(in srgb, var(--accent) 10%, transparent);
  border: 1px solid color-mix(in srgb, var(--accent) 30%, transparent);
  border-radius: var(--r, 4px);
  cursor: pointer;
}
.app-update-btn:disabled { opacity: .6; cursor: default; }
.app-update-close {
  display: grid;
  place-items: center;
  width: 22px;
  height: 22px;
  flex-shrink: 0;
  color: var(--muted);
  background: none;
  border: 0;
  cursor: pointer;
}
@media (hover: hover) and (pointer: fine) {
  .app-update-btn:not(:disabled):hover { background: color-mix(in srgb, var(--accent) 16%, transparent); }
  .app-update-close:hover { color: var(--text); }
}
</style>
