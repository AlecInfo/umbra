<script setup lang="ts">
import { useAuthStore } from '~/stores/auth'
import { useUiMode } from '~/composables/useUiMode'

// Settings of the simple interface: only what someone who just uses the network
// needs — who they are, how it looks, the way to the full dashboard, signing out.
definePageMeta({ layout: 'simple' })

const { t, lang, setLang } = useT()
const auth = useAuthStore()
const colorMode = useColorMode()
const isDark = computed(() => colorMode.value === 'dark')
const { preference, setPreference } = useUiMode()

const appUpdate = useAppUpdate()
onMounted(() => appUpdate.loadVersion())
const appStatus = computed(() => appStatusText(appUpdate, t))

const displayName = computed(() => auth.user?.name || auth.user?.email?.split('@')[0] || '')
const initial = computed(() => displayName.value.charAt(0).toUpperCase())

const switching = ref(false)
async function useFull() {
  switching.value = true
  try { await setPreference('full') } finally { switching.value = false }
}

const showSignOutSheet = ref(false)
async function signOut() {
  showSignOutSheet.value = false
  await auth.logout()
  await navigateTo('/login')
}
</script>

<template>
  <div class="ms-shell">
    <header class="ms-header">
      <button class="m-icon-btn" :aria-label="t('common_back')" @click="navigateTo('/simple')">
        <UIcon name="i-lucide-chevron-left" style="width:16px;height:16px" />
      </button>
      <span class="ms-title">{{ t('mset_title') }}</span>
      <div style="width:34px" />
    </header>

    <div class="ms-content">
      <!-- Account -->
      <div class="ms-section">
        <div class="ms-section-label">{{ t('mset_section_account') }}</div>
        <div class="ms-card">
          <div class="ms-row ms-profile-row">
            <div class="ms-avatar">{{ initial }}</div>
            <div class="ms-profile-info">
              <div class="ms-profile-name">{{ displayName }}</div>
              <div class="ms-profile-email">{{ auth.user?.email }}</div>
            </div>
          </div>
        </div>
      </div>

      <!-- Appearance -->
      <div class="ms-section">
        <div class="ms-section-label">{{ t('mset_section_ui') }}</div>
        <div class="ms-card">
          <div class="ms-row">
            <span class="ms-row-label">{{ t('mset_theme') }}</span>
            <div class="ms-segment">
              <button class="ms-seg-btn" :class="{ active: !isDark }" @click="colorMode.preference = 'light'">{{ t('mset_theme_light') }}</button>
              <button class="ms-seg-btn" :class="{ active: isDark }" @click="colorMode.preference = 'dark'">{{ t('mset_theme_dark') }}</button>
            </div>
          </div>
          <div class="ms-divider" />
          <div class="ms-row">
            <span class="ms-row-label">{{ t('settings_lang_label') }}</span>
            <div class="ms-segment">
              <button class="ms-seg-btn" :class="{ active: lang === 'fr' }" @click="setLang('fr')">FR</button>
              <button class="ms-seg-btn" :class="{ active: lang === 'en' }" @click="setLang('en')">EN</button>
            </div>
          </div>
        </div>
      </div>

      <!-- Interface -->
      <div class="ms-section">
        <div class="ms-section-label">{{ t('ui_mode_label') }}</div>
        <div class="ms-card">
          <button class="ms-row ms-row-tap" :disabled="switching" @click="useFull">
            <div class="ms-row-label-wrap">
              <span class="ms-row-label">{{ t('ui_mode_to_full') }}</span>
              <span class="ms-row-hint">{{ t('ui_mode_to_full_hint') }}</span>
            </div>
            <UIcon name="i-lucide-chevron-right" class="ms-chevron" style="width:12px;height:12px" />
          </button>
          <template v-if="preference === 'simple'">
            <div class="ms-divider" />
            <button class="ms-row ms-row-tap" @click="setPreference(null)">
              <span class="ms-row-label">{{ t('ui_mode_reset') }}</span>
            </button>
          </template>
        </div>
      </div>

      <!-- Application: only inside the packaged apps -->
      <div v-if="appUpdate.available" class="ms-section">
        <div class="ms-section-label">{{ t('app_section') }}</div>
        <div class="ms-card">
          <div class="ms-row">
            <div class="ms-row-label-wrap">
              <span class="ms-row-label">{{ t('app_version_label') }}</span>
              <span class="ms-row-hint">{{ appStatus }}</span>
            </div>
          </div>
          <div class="ms-divider" />
          <button
            v-if="appUpdate.update.value"
            class="ms-row ms-row-tap"
            :disabled="appUpdate.installing.value"
            @click="appUpdate.install()"
          >
            <span class="ms-row-label">{{ appUpdate.installing.value ? t('app_update_installing') : t('app_update_install') }}</span>
          </button>
          <button v-else class="ms-row ms-row-tap" :disabled="appUpdate.checking.value" @click="appUpdate.check()">
            <span class="ms-row-label">{{ appUpdate.checking.value ? t('app_update_checking') : t('app_update_check') }}</span>
          </button>
        </div>
      </div>

      <!-- Sign out -->
      <div class="ms-section">
        <div class="ms-card">
          <button class="ms-row ms-row-tap ms-row-danger" @click="showSignOutSheet = true">
            <span class="ms-row-label">{{ t('mset_signout_row') }}</span>
          </button>
        </div>
      </div>

      <div class="ms-bottom-spacer" />
    </div>

    <!-- ── Sign out confirmation sheet ── -->
    <Transition name="sheet">
      <div v-if="showSignOutSheet" class="ms-overlay" @click.self="showSignOutSheet = false">
        <div class="ms-picker-sheet">
          <div class="ms-sheet-handle" />
          <div class="ms-picker-header">{{ t('mset_signout_header') }}</div>

          <div class="ms-signout-body">
            <div class="ms-signout-icon">
              <UIcon name="i-lucide-log-out" style="width:22px;height:22px" />
            </div>
            <div class="ms-signout-title">{{ t('mset_signout_title') }}</div>
            <div class="ms-signout-sub">{{ t('mset_signout_sub') }}</div>

            <button class="ms-sheet-btn ms-sheet-btn-danger" @click="signOut">{{ t('mset_signout_btn') }}</button>
            <button class="ms-sheet-btn ms-sheet-btn-ghost" @click="showSignOutSheet = false">{{ t('common_cancel') }}</button>
          </div>

          <div class="ms-sheet-safe" />
        </div>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
/* ══════════════════════════════════════════
   SHELL
══════════════════════════════════════════ */
.ms-shell {
  min-height: 100dvh;
  background: var(--bg);
  width: 100%;
  max-width: 520px;
  margin-inline: auto;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
  display: flex;
  flex-direction: column;
  position: relative;
}

/* ══════════════════════════════════════════
   HEADER
══════════════════════════════════════════ */
.ms-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px 0;
  padding-top: calc(16px + env(safe-area-inset-top));
  flex-shrink: 0;
}

.m-icon-btn {
  width: 34px;
  height: 34px;
  background: var(--surface);
  border: 1px solid var(--border2);
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--muted);
  cursor: pointer;
  transition: color .15s, background-color .15s, border-color .15s, opacity .15s, transform .15s;
}
.m-icon-btn:active { background: var(--surface2); color: var(--text); }

.ms-title {
  font-family: var(--font-head);
  font-size: 15px;
  font-weight: 700;
  color: var(--text);
  letter-spacing: .02em;
}

/* ══════════════════════════════════════════
   CONTENT
══════════════════════════════════════════ */
.ms-content {
  flex: 1;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  padding: 20px 16px 0;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

/* ── Section ── */
.ms-section {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.ms-section-label {
  font-size: 10px;
  font-weight: 600;
  letter-spacing: .12em;
  color: var(--muted);
  text-transform: uppercase;
  padding: 0 4px;
  margin-bottom: 6px;
}

/* ── Card ── */
.ms-card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 12px;
  overflow: hidden;
}

/* ── Row ── */
.ms-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 14px;
  width: 100%;
  background: transparent;
  border: none;
  cursor: default;
  text-align: left;
}
.ms-row-tap { cursor: pointer; transition: background .12s; }
.ms-row-tap:active { background: var(--surface2); }
.ms-row-danger .ms-row-label { color: var(--offline) !important; }


.ms-row-label {
  font-size: 13px;
  color: var(--text);
  flex: 1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.ms-row-label-wrap {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}
.ms-row-hint {
  font-size: 10px;
  color: var(--muted);
  line-height: 1.3;
}

.ms-row-value {
  font-size: 12px;
  color: var(--muted);
  white-space: nowrap;
  flex-shrink: 0;
}
.ms-row-value.mono { font-family: var(--font-mono); }

.ms-chevron {
  color: var(--border2);
  flex-shrink: 0;
}

.ms-divider {
  height: 1px;
  background: var(--border);
  margin: 0 14px;
}

/* ── Profile row ── */
.ms-profile-row { padding: 14px; cursor: default; }
.ms-avatar {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: linear-gradient(135deg, var(--accent2), var(--accent));
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: var(--font-head);
  font-size: 14px;
  font-weight: 700;
  color: #fff;
  flex-shrink: 0;
}
.ms-profile-info { flex: 1; display: flex; flex-direction: column; gap: 1px; }
.ms-profile-name { font-size: 13px; font-weight: 600; color: var(--text); }
.ms-profile-email { font-size: 11px; color: var(--muted); }

/* ── Toggle ── */

/* ── Segmented control ── */
.ms-segment {
  display: flex;
  background: var(--bg);
  border: 1px solid var(--border2);
  border-radius: 7px;
  overflow: hidden;
  flex-shrink: 0;
}
.ms-seg-btn {
  padding: 5px 10px;
  font-family: var(--font-mono);
  font-size: 11px;
  border: none;
  background: transparent;
  color: var(--muted);
  cursor: pointer;
  transition: color .15s, background-color .15s, border-color .15s, opacity .15s, transform .15s;
}
.ms-seg-btn.active {
  background: var(--surface);
  color: var(--text);
  box-shadow: inset 0 0 0 1px var(--border2);
}

/* ── Bottom spacer ── */
.ms-bottom-spacer {
  height: calc(env(safe-area-inset-bottom, 16px) + 20px);
  min-height: 36px;
  flex-shrink: 0;
}

/* ══════════════════════════════════════════
   PICKER SHEET
══════════════════════════════════════════ */
.ms-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,.6);
  backdrop-filter: blur(4px);
  -webkit-backdrop-filter: blur(4px);
  z-index: 200;
  display: flex;
  align-items: flex-end;
  justify-content: center;
}

.ms-picker-sheet {
  width: 100%;
  max-width: 520px;
  background: var(--surface);
  border-radius: 20px 20px 0 0;
  border-top: 1px solid var(--border2);
  display: flex;
  flex-direction: column;
}

.ms-sheet-handle {
  width: 36px;
  height: 4px;
  border-radius: 2px;
  background: var(--border2);
  margin: 12px auto 0;
  flex-shrink: 0;
}

.ms-picker-header {
  font-family: var(--font-head);
  font-size: 13px;
  font-weight: 600;
  color: var(--muted);
  letter-spacing: .06em;
  text-transform: uppercase;
  padding: 14px 18px 8px;
  border-bottom: 1px solid var(--border);
}



.ms-sheet-safe {
  height: env(safe-area-inset-bottom, 16px);
  min-height: 12px;
}

/* ── Sheet transition ── */
.sheet-enter-active { transition: opacity .25s ease; }
.sheet-leave-active { transition: opacity .2s ease; }
.sheet-enter-active .ms-picker-sheet,
.sheet-leave-active .ms-picker-sheet { transition: transform .3s cubic-bezier(.22,1,.36,1); }
.sheet-enter-from { opacity: 0; }
.sheet-leave-to   { opacity: 0; }
.sheet-enter-from .ms-picker-sheet { transform: translateY(100%); }
.sheet-leave-to   .ms-picker-sheet { transform: translateY(100%); }

/* ── Sheet generic button ── */
.ms-sheet-btn {
  display: block;
  width: calc(100% - 36px);
  margin: 6px 18px 0;
  padding: 13px;
  border-radius: 10px;
  border: none;
  font-family: var(--font-mono);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  text-align: center;
  background: var(--surface2);
  color: var(--text);
  border: 1px solid var(--border2);
  transition: opacity .15s;
}
.ms-sheet-btn:active { opacity: .7; }
.ms-sheet-btn-danger { background: color-mix(in srgb, var(--offline) 14%, transparent); color: var(--offline); border-color: color-mix(in srgb, var(--offline) 25%, transparent); }
.ms-sheet-btn-ghost  { background: transparent; color: var(--muted); border-color: transparent; margin-top: 4px; }

/* ══════════════════════════════════════════
   SUBSCRIPTION SHEET
══════════════════════════════════════════ */




/* ══════════════════════════════════════════
   API KEYS SHEET
══════════════════════════════════════════ */



/* ══════════════════════════════════════════
   LOGS SHEET
══════════════════════════════════════════ */


/* ══════════════════════════════════════════
   SIGN OUT SHEET
══════════════════════════════════════════ */
.ms-signout-body {
  padding: 20px 18px 4px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}
.ms-signout-icon {
  width: 52px;
  height: 52px;
  border-radius: 16px;
  background: color-mix(in srgb, var(--offline) 12%, transparent);
  color: var(--offline);
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 4px;
}
.ms-signout-title { font-family: var(--font-head); font-size: 16px; font-weight: 700; color: var(--text); }
.ms-signout-sub   { font-size: 12px; color: var(--muted); text-align: center; line-height: 1.5; margin-bottom: 4px; }
</style>