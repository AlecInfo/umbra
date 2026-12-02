<script setup lang="ts">
import { useAuthStore } from '~/stores/auth'

definePageMeta({ layout: 'auth' })

const colorMode = useColorMode()
const auth = useAuthStore()
const { t } = useT()

// Signing in through the identity server creates the account too.
const { methods, load: loadMethods } = useAuthMethods()

// On the web this navigates away; in the app it waits for the browser and
// signs in here (useSsoSignIn).
const { start: startSso, cancel: cancelSso, waiting: ssoWaiting, error: ssoError } = useSsoSignIn()
async function ssoSignIn() {
  if (await startSso('login', methods.value.sso?.name ?? 'SSO')) await navigateTo('/')
}
watch(ssoError, (message) => { if (message) error.value = message })
onMounted(loadMethods)

const username = ref('')
const email    = ref('')
const password = ref('')
const confirmPwd = ref('')
const showPwd  = ref(false)
const showConfirm = ref(false)
const loading  = ref(false)
const error    = ref('')

const themes = [
  { value: 'dark',  label: 'Dark'  },
  { value: 'light', label: 'Light' },
]

const pwdStrength = computed(() => {
  const p = password.value
  if (!p) return 0
  let score = 0
  if (p.length >= 8)           score++
  if (/[A-Z]/.test(p))        score++
  if (/[0-9]/.test(p))        score++
  if (/[^A-Za-z0-9]/.test(p)) score++
  return score
})

const strengthLabel = computed(() =>
  t(`auth_strength_${pwdStrength.value}`)
)

const pwdMatch = computed(() => !!confirmPwd.value && password.value === confirmPwd.value)

const canSubmit = computed(() =>
  username.value && email.value && password.value && pwdStrength.value >= 2 && pwdMatch.value
)

async function register() {
  if (!canSubmit.value) return
  loading.value = true
  error.value   = ''
  try {
    await auth.register(email.value, password.value, username.value)
    await navigateTo('/')
  } catch (e: any) {
    error.value = e?.data?.message || e?.data?.errors?.[0]?.message || t('auth_err_register')
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="login-wrap">

    <div class="login-left">
      <div class="left-content">
        <div class="login-tagline">
          {{ t('auth_tagline_register_1') }}<br>
          <span class="accent">{{ t('auth_tagline_register_2') }}</span>
        </div>
        <div class="login-desc">
          {{ t('auth_desc_register') }}
        </div>
      </div>
    </div>

    <div class="login-right">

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
        <div class="form-sub">{{ t('auth_register_title') }}</div>

        <div v-if="methods.sso && ssoWaiting" class="btn-sso waiting" :class="{ only: !methods.password }">
          <span class="loading-dots">···</span>
          {{ t('auth_sso_waiting') }}
          <button class="form-link sso-cancel" @click="cancelSso">{{ t('auth_sso_cancel') }}</button>
        </div>
        <a
          v-else-if="methods.sso"
          href="/auth/oidc/start"
          class="btn-sso"
          :class="{ only: !methods.password }"
          :aria-label="t('auth_sso_btn', { name: methods.sso.name })"
          @click.prevent="ssoSignIn"
        >
          <!-- Logo and name only: next to the password form, that reads as
               the other way in. The full sentence stays for screen readers. -->
          <SsoLogo :icon="methods.sso.icon" />
          {{ methods.sso.name }}
        </a>
        <div v-if="methods.sso && methods.password" class="auth-or">{{ t('auth_or') }}</div>


        <div v-if="methods.password" class="form-fields">
          <div class="form-group">
            <label class="form-label">{{ t('auth_username') }}</label>
            <input v-model="username" class="form-input" :placeholder="t('auth_username_ph')" />
          </div>
          <div class="form-group">
            <label class="form-label">{{ t('auth_email') }}</label>
            <input v-model="email" class="form-input" type="email" :placeholder="t('auth_email_ph')" />
          </div>
          <div class="form-group">
            <label class="form-label">{{ t('auth_password') }}</label>
            <div class="input-wrap">
              <input
                v-model="password"
                class="form-input"
                :type="showPwd ? 'text' : 'password'"
                placeholder="••••••••••••"
              />
              <button class="eye-btn" @click="showPwd = !showPwd">
                <UIcon v-if="showPwd" name="i-lucide-eye-off" style="width:14px;height:14px" />
                <UIcon v-else name="i-lucide-eye" style="width:14px;height:14px" />
              </button>
            </div>
          </div>
          <div class="pwd-strength">
            <div class="strength-bars">
              <div
                v-for="i in 4"
                :key="i"
                class="strength-bar"
                :class="{ active: pwdStrength >= i, [`s${pwdStrength}`]: true }"
              />
            </div>
            <span class="strength-lbl">{{ strengthLabel }}</span>
          </div>
          <div class="form-group">
            <label class="form-label">{{ t('auth_password_confirm') }}</label>
            <div class="input-wrap">
              <input
                v-model="confirmPwd"
                class="form-input"
                :type="showConfirm ? 'text' : 'password'"
                placeholder="••••••••••••"
              />
              <button class="eye-btn" @click="showConfirm = !showConfirm">
                <UIcon v-if="showConfirm" name="i-lucide-eye-off" style="width:14px;height:14px" />
                <UIcon v-else name="i-lucide-eye" style="width:14px;height:14px" />
              </button>
            </div>
            <div v-if="confirmPwd && !pwdMatch" class="strength-lbl" style="color:var(--offline);margin-top:4px">
              {{ t('auth_password_mismatch') }}
            </div>
          </div>
        </div>

        <div v-if="error" class="error-msg">{{ error }}</div>

        <button v-if="methods.password" class="btn-submit" :disabled="loading || !canSubmit" @click="register">
          <span v-if="!loading">{{ t('auth_register_btn') }}</span>
          <span v-else class="loading-dots">···</span>
        </button>

        <div class="form-footer">
          {{ t('auth_have_account') }}
          <NuxtLink to="/login" class="form-link">{{ t('auth_login_link') }}</NuxtLink>
        </div>
      </div>
    </div>

  </div>
</template>
