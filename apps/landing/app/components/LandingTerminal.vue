<script setup lang="ts">
const { t } = useLandingT()

// ── Terminal animation ───────────────────────────────────────────
const termSection = ref<HTMLElement>()
const termHtml = ref('')
const termDone = ref(false)

interface Seg { text: string, cls: string, speed: number }
// The real enrollment: the command the dashboard hands out, and what install.sh prints.
const TERM: Seg[] = [
  { text: '$ curl -sSL https://vpn.example.com/install.sh | bash -s -- \\\n', cls: '', speed: 34 },
  { text: '    --name=raspi-home --token=umbra_reg_a4f2e9…\n', cls: '', speed: 34 },
  { text: '\n', cls: '', speed: 110 },
  { text: '→ Installing Tailscale...\n', cls: 't-dim', speed: 18 },
  { text: '→ Enabling IP forwarding...\n', cls: 't-dim', speed: 18 },
  { text: '→ Downloading umbra-agent (linux-arm64)...\n', cls: 't-dim', speed: 18 },
  { text: '✓ umbra-agent installed\n', cls: 't-ok', speed: 14 },
  { text: '→ Registering node...\n', cls: 't-dim', speed: 18 },
  { text: '\n', cls: '', speed: 90 },
  { text: '✓ Node registered and agent started.\n', cls: 't-bright', speed: 16 },
  { text: '→ Check status: sudo systemctl status umbra-agent\n\n', cls: 't-dim', speed: 14 },
  { text: '$ ', cls: '', speed: 45 }
]

function startTerminal() {
  if (termDone.value) return
  let html = '', curCls = '', buf = ''
  let si = 0, ci = 0

  function flush() {
    if (!buf) return
    html += curCls ? `<span class="${curCls}">${buf}</span>` : buf
    buf = ''
  }

  function append(char: string, cls: string) {
    const e = char === '<' ? '&lt;' : char === '>' ? '&gt;' : char === '&' ? '&amp;' : char
    if (char === '\n') {
      flush()
      html += '<br>'
      curCls = ''
      termHtml.value = html
      return
    }
    if (cls === curCls) {
      buf += e
    } else {
      flush()
      curCls = cls
      buf = e
    }
    termHtml.value = html + (curCls ? `<span class="${curCls}">${buf}</span>` : buf)
  }

  function step() {
    const seg = TERM[si]
    if (!seg) {
      flush()
      termHtml.value = html + (curCls ? `<span class="${curCls}">${buf}</span>` : buf)
      termDone.value = true
      return
    }
    const char = seg.text[ci]
    if (char === undefined) {
      si++
      ci = 0
      step()
      return
    }
    append(char, seg.cls)
    ci++
    stepTimeout = setTimeout(step, seg.speed + Math.random() * (seg.speed * 0.25))
  }

  stepTimeout = setTimeout(step, 400)
}

let stepTimeout: ReturnType<typeof setTimeout>
let termObs: IntersectionObserver | null = null

function setupTermObs() {
  termObs = new IntersectionObserver((entries) => {
    if (entries[0]?.isIntersecting) {
      startTerminal()
      termObs?.disconnect()
    }
  }, { threshold: 0.3 })
  if (termSection.value) termObs.observe(termSection.value)
}

onMounted(() => {
  nextTick(setupTermObs)
})

onUnmounted(() => {
  clearTimeout(stepTimeout)
  termObs?.disconnect()
})
</script>

<template>
  <section
    id="terminal"
    class="l-section"
  >
    <div class="wrap">
      <div class="l-term-grid">
        <div class="l-term-text reveal">
          <div class="l-sh-eyebrow">
            {{ t('term_eyebrow') }}
          </div>
          <h2 class="l-term-text-title">
            {{ t('term_title') }}
          </h2>
          <p class="l-term-text-desc">
            {{ t('term_sub') }}
          </p>
          <div class="l-term-platforms">
            <span class="l-term-plat"><UIcon
              name="i-lucide-terminal"
              style="width:11px;height:11px"
            /> Linux</span>
            <span class="l-term-plat">amd64 · arm64 · armv7</span>
            <span class="l-term-plat"><UIcon
              name="i-lucide-server"
              style="width:11px;height:11px"
            /> {{ t('term_hosts') }}</span>
          </div>
        </div>
        <div
          ref="termSection"
          class="l-term-window reveal d1"
        >
          <div class="l-term-titlebar">
            <div class="l-term-dots">
              <span class="l-term-dot" /><span class="l-term-dot" /><span class="l-term-dot" />
            </div>
            <div class="l-term-tab-title">
              raspi-home — bash
            </div>
          </div>
          <div
            class="l-term-body"
            v-html="termHtml + (termDone ? '' : '<span class=\'t-cursor\'></span>')"
          />
        </div>
      </div>
    </div>
  </section>
</template>
