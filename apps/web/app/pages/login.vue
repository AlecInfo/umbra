<script setup lang="ts">
import { useAuthStore } from '~/stores/auth'

definePageMeta({ layout: 'auth' })

const colorMode = useColorMode()
const auth = useAuthStore()
const { t } = useT()

/*
| Inside the apps, which instance this form talks to, and a way out of it. The
| address is asked for once; without this link a typo that still answered
| /health, or a move to another server, meant reinstalling.
| Read after mount: the page is prerendered, where there is no app.
*/
const serverHost = ref<string | null>(null)
onMounted(() => {
  if (!isDesktopApp()) return
  const base = useServerUrl().stored.value
  try { serverHost.value = base ? new URL(base).host : null } catch { serverHost.value = null }
})

const email    = ref('')
const password = ref('')
const showPwd  = ref(false)
const loading  = ref(false)
const error         = ref('')
const forgotSent    = ref(false)

function forgotPassword() {
  if (!email.value) { error.value = t('auth_err_forgot_email'); return }
  forgotSent.value = true
}

const themes = [
  { value: 'dark',  label: 'Dark'  },
  { value: 'light', label: 'Light' },
]

async function login() {
  if (!email.value || !password.value) {
    error.value = t('auth_err_fill')
    return
  }
  loading.value = true
  error.value   = ''
  try {
    await auth.login(email.value, password.value)
    await navigateTo('/')
  } catch (e: any) {
    // No response at all means nothing answered, which is a different problem
    // from a rejected password — and blaming the credentials for an unreachable
    // server sends people looking in the wrong place entirely.
    error.value = e?.data?.message
      || e?.data?.errors?.[0]?.message
      || (e?.response ? t('auth_err_invalid') : t('auth_err_unreachable'))
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="login-wrap">

    <!-- Left panel -->
    <div class="login-left">
      <div class="left-content">
        <div class="login-tagline">
          {{ t('auth_tagline_login_1') }}<br>
          <span class="accent">{{ t('auth_tagline_login_2') }}</span>
        </div>
        <div class="login-desc">
          {{ t('auth_desc_login') }}
        </div>
      </div>
    </div>

    <!-- Right panel -->
    <div class="login-right">

      <!-- Theme + lang toggles -->
      <div class="auth-toggles">
        <LangToggle />
        <div class="theme-toggle">
          <button
            v-for="th in themes"
            :key="th.value"
            class="theme-dot"
            :class="{ active: colorMode.value === th.value }"
            :title="th.label"
            @click="colorMode.preference = th.value"
          >
            <div class="dot-preview" :class="`prev-${th.value}`" />
          </button>
        </div>
      </div>

      <div class="login-form">
        <div class="form-logo">UMBRA<span class="accent">.</span></div>
        <div class="form-sub">{{ t('auth_login_title') }}</div>


        <div class="form-fields">
          <div class="form-group">
            <label class="form-label">{{ t('auth_email') }}</label>
            <input v-model="email" class="form-input" type="email" :placeholder="t('auth_email_ph')" />
          </div>
          <div class="form-group">
            <label class="form-label">
              {{ t('auth_password') }}
              <a class="form-link" style="cursor:pointer" @click.prevent="forgotPassword">{{ t('auth_password_forgot') }}</a>
            </label>
            <div class="input-wrap">
              <input
                v-model="password"
                class="form-input"
                :type="showPwd ? 'text' : 'password'"
                placeholder="••••••••••••"
                @keyup.enter="login"
              />
              <button class="eye-btn" @click="showPwd = !showPwd">
                <UIcon v-if="showPwd" name="i-lucide-eye-off" style="width:14px;height:14px" />
                <UIcon v-else name="i-lucide-eye" style="width:14px;height:14px" />
              </button>
            </div>
          </div>
        </div>

        <div v-if="forgotSent" class="success-msg">
          <UIcon name="i-lucide-mail" style="width:12px;height:12px;flex-shrink:0" />
          {{ t('auth_forgot_sent') }} {{ email }}
        </div>
        <div v-else-if="error" class="error-msg">{{ error }}</div>

        <button class="btn-submit" :disabled="loading" @click="login">
          <span v-if="!loading">{{ t('auth_login_btn') }}</span>
          <span v-else class="loading-dots">···</span>
        </button>

        <div class="form-footer">
          {{ t('auth_no_account') }}
          <NuxtLink to="/register" class="form-link">{{ t('auth_register_link') }}</NuxtLink>
        </div>
        <div v-if="serverHost" class="form-footer">
          {{ t('auth_server', { host: serverHost }) }}
          <NuxtLink to="/server" class="form-link">{{ t('auth_server_change') }}</NuxtLink>
        </div>
      </div>
    </div>

  </div>
</template>
