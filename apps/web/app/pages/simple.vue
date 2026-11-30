<script setup lang="ts">
import { categoryIcons } from '~/composables/useCategoryIcons'

definePageMeta({ layout: 'simple' })

const store     = useNodesStore()
const { t }     = useT()

onMounted(() => { if (!store.nodes.length) store.fetchNodes() })

// ── Connection timer (local, store has no connectedAt) ─────────────────────
const connectionStart = ref<number | null>(null)
const elapsed         = ref(0)
let timer: ReturnType<typeof setInterval> | null = null

watch(() => store.connectedNode, (node) => {
  if (timer) { clearInterval(timer); timer = null }
  if (node) {
    if (!connectionStart.value) connectionStart.value = Date.now()
    elapsed.value = Math.floor((Date.now() - connectionStart.value) / 1000)
    timer = setInterval(() => {
      elapsed.value = Math.floor((Date.now() - connectionStart.value!) / 1000)
    }, 15000)
  } else {
    connectionStart.value = null
    elapsed.value = 0
  }
}, { immediate: true })

onUnmounted(() => { if (timer) clearInterval(timer) })

// In words, not a stopwatch: "2 min", "1 h 05".
const duration = computed(() => {
  const m = Math.floor(elapsed.value / 60)
  if (m < 1) return t('mob_just_now')
  if (m < 60) return `${m} min`
  return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`
})

// ── Last used (use persisted connectedId from store) ────────────────────────
const lastUsedId   = computed(() => store.connectedId ?? null)
const lastUsedNode = computed(() =>
    store.nodes.find(n => n.id === lastUsedId.value && n.status !== 'connected') ?? null
)

// ── Node picker modal ───────────────────────────────────────────────────────
const showModal = ref(false)

const STATUS_ORDER: Record<string, number> = {
  connected: 0, online: 1, warning: 2, pending: 3, offline: 4,
}

const sortedNodes = computed(() =>
    store.nodes.toSorted((a, b) => {
      const sd = STATUS_ORDER[a.status]! - STATUS_ORDER[b.status]!
      if (sd !== 0) return sd
      if (a.latency !== null && b.latency !== null) return a.latency - b.latency
      if (a.latency !== null) return -1
      if (b.latency !== null) return 1
      return a.name.localeCompare(b.name)
    })
)

function selectNode(id: string) {
  store.setConnected(id)
  showModal.value = false
}

</script>

<template>
  <div class="m-shell">

    <!-- ── Header ── -->
    <header class="m-header">
      <div class="m-logo">
        <span class="m-logo-text">UMBRA</span><span class="m-logo-dot">.</span>
      </div>
      <button class="m-icon-btn" @click="navigateTo('/simple-settings')" :aria-label="t('mset_title')">
        <UIcon name="i-lucide-settings" style="width:16px;height:16px" />
      </button>
    </header>

    <!-- ── Hero ── -->
    <div class="m-hero">

      <!-- Animated ring -->
      <div class="m-ring-wrap" :class="{ connected: store.connectedNode }">
        <div class="m-ring m-ring-3" />
        <div class="m-ring m-ring-2" />
        <div class="m-ring m-ring-1" />
        <div class="m-ring-core">
          <UIcon v-if="!store.connectedNode" name="i-lucide-lock" class="m-ring-icon" style="width:28px;height:28px" />
          <UIcon v-else name="i-lucide-shield-check" class="m-ring-icon" style="width:28px;height:28px" />
        </div>
      </div>

      <!-- Status text -->
      <div class="m-hero-status">
        <div class="m-hero-label" :class="{ connected: store.connectedNode }">
          <span class="m-status-pip" :class="{ connected: store.connectedNode }" />
          {{ store.connectedNode ? t('mob_protected') : t('mob_unprotected') }}
        </div>
        <div class="m-hero-detail">
          {{ store.connectedNode
            ? t('mob_connected_since', { place: store.connectedNode.location || store.connectedNode.name, d: duration })
            : t('mob_hero_sub')
          }}
        </div>
      </div>

    </div>

    <!-- ── Actions (fixed 2-slot height to avoid layout shift) ── -->
    <div class="m-actions">

      <!-- Slot 1: primary -->
      <button
          v-if="store.connectedNode"
          class="m-btn m-btn-cut"
          @click="store.disconnect()"
      >
        <UIcon name="i-lucide-square" style="width:14px;height:14px" />
        {{ t('mob_btn_disconnect') }}
      </button>
      <button
          v-else-if="lastUsedNode"
          class="m-btn m-btn-connect"
          @click="store.setConnected(lastUsedNode.id)"
      >
        <div class="nicon" :class="`cat-${lastUsedNode.category}`" style="width:18px;height:18px">
          <UIcon :name="categoryIcons[lastUsedNode.category]" style="width:10px;height:10px" />
        </div>
        {{ t('mob_btn_reconnect', { name: lastUsedNode.name }) }}
      </button>
      <button
          v-else
          class="m-btn m-btn-connect"
          @click="showModal = true"
      >
        <UIcon name="i-lucide-network" style="width:14px;height:14px" />
        {{ t('mob_btn_pick') }}
      </button>

      <!-- Slot 2: secondary (always rendered, invisible when no secondary action) -->
      <button
          class="m-btn m-btn-ghost"
          :class="{ 'is-invisible': !store.connectedNode && !lastUsedNode }"
          :aria-hidden="!store.connectedNode && !lastUsedNode"
          @click="showModal = true"
      >
        <UIcon name="i-lucide-server" style="width:13px;height:13px" />
        {{ store.connectedNode ? t('mob_btn_change') : t('mob_btn_pick') }}
      </button>

    </div>

    <!-- ── Safe area spacer ── -->
    <div class="m-safe-bottom" />

    <!-- ── Node picker bottom sheet ── -->
    <Transition name="sheet">
      <div v-if="showModal" class="m-overlay" @click.self="showModal = false">
        <div class="m-sheet">

          <!-- Handle -->
          <div class="m-sheet-handle" />

          <!-- Header -->
          <div class="m-sheet-header">
            <span class="m-sheet-title">{{ t('mob_sheet_title') }}</span>
            <span class="m-sheet-count">{{ t('mob_sheet_active', { n: store.onlineCount }) }}</span>
            <button class="m-icon-btn" @click="showModal = false">
              <UIcon name="i-lucide-x" style="width:14px;height:14px" />
            </button>
          </div>

          <!-- Node list -->
          <div class="m-sheet-list">
            <div
                v-for="node in sortedNodes"
                :key="node.id"
                class="m-node-row"
                :class="{
                'is-connected': node.status === 'connected',
                'is-warning':   node.status === 'warning',
                'is-disabled':  node.status === 'offline' || node.status === 'pending',
              }"
                @click="node.status !== 'offline' && node.status !== 'pending' && selectNode(node.id)"
            >
              <!-- Icon -->
              <div class="nicon" :class="`cat-${node.category}`">
                <UIcon :name="categoryIcons[node.category]" style="width:14px;height:14px" />
              </div>

              <!-- Info -->
              <div class="m-node-info">
                <div class="m-node-name">
                  {{ node.name }}
                  <span v-if="node.status === 'connected'" class="m-tag m-tag-conn">{{ t('mob_tag_active') }}</span>
                  <span v-else-if="node.id === lastUsedId" class="m-tag m-tag-last">{{ t('mob_tag_last') }}</span>
                </div>
                <div class="m-node-sub">
                  {{ node.location }}
                </div>
              </div>

              <!-- Right: status badge only -->
              <div class="m-node-right">
                <StatusBadge :status="node.status" />
              </div>

            </div>
          </div>

          <div class="m-sheet-safe" />
        </div>
      </div>
    </Transition>

  </div>
</template>

<style scoped>
/* ══════════════════════════════════════════
   SHELL
══════════════════════════════════════════ */
.m-shell {
  min-height: 100dvh;
  background: var(--bg);
  /* One column, the same on a phone and on a laptop. */
  width: 100%;
  max-width: 520px;
  margin-inline: auto;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  position: relative;
}

/* ══════════════════════════════════════════
   HEADER
══════════════════════════════════════════ */
.m-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px 0;
  padding-top: calc(16px + env(safe-area-inset-top));
  flex-shrink: 0;
}

.m-logo { display: flex; align-items: baseline; }
.m-logo-text {
  font-family: var(--font-disp);
  font-size: 16px;
  font-weight: 800;
  color: var(--text);
  letter-spacing: .04em;
}
.m-logo-dot { color: var(--accent); font-family: var(--font-disp); font-size: 16px; font-weight: 800; }

.m-icon-btn {
  background: var(--surface);
  border: 1px solid var(--border2);
  border-radius: 8px;
  width: 34px;
  height: 34px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--muted);
  cursor: pointer;
  transition: color .15s, background-color .15s, border-color .15s, opacity .15s, transform .15s;
}
.m-icon-btn:active { background: var(--surface2); color: var(--text); }

/* ══════════════════════════════════════════
   HERO
══════════════════════════════════════════ */
.m-hero {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 28px;
  padding: 24px 20px 8px;
  min-height: 0;
}

/* ── Ring system ── */
.m-ring-wrap {
  position: relative;
  width: 192px;
  height: 192px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.m-ring {
  position: absolute;
  inset: 0;
  border-radius: 50%;
  border: 1.5px solid;
  border-color: var(--border2);
  transition: border-color .5s, opacity .5s;
}

/* Connected: rings animate outward */
.m-ring-wrap.connected .m-ring-1 {
  border-color: color-mix(in srgb, var(--accent) 50%, transparent);
  animation: ring-out 2.4s ease-out infinite;
}
.m-ring-wrap.connected .m-ring-2 {
  border-color: color-mix(in srgb, var(--accent) 30%, transparent);
  animation: ring-out 2.4s ease-out infinite 0.6s;
}
.m-ring-wrap.connected .m-ring-3 {
  border-color: color-mix(in srgb, var(--accent) 15%, transparent);
  animation: ring-out 2.4s ease-out infinite 1.2s;
}

@keyframes ring-out {
  0%   { transform: scale(.7); opacity: .9; }
  100% { transform: scale(1.3); opacity: 0; }
}

/* Core circle */
.m-ring-core {
  width: 100px;
  height: 100px;
  border-radius: 50%;
  background: var(--surface);
  border: 1.5px solid var(--border2);
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  z-index: 1;
  transition: background-color .5s var(--ease-out), border-color .5s var(--ease-out);
}

.m-ring-wrap.connected .m-ring-core {
  background: color-mix(in srgb, var(--accent) 10%, var(--surface));
  border-color: color-mix(in srgb, var(--accent) 60%, transparent);
  box-shadow: 0 0 32px color-mix(in srgb, var(--accent) 20%, transparent),
  0 0 60px color-mix(in srgb, var(--accent) 10%, transparent);
}

.m-ring-icon {
  color: var(--muted);
  transition: color .5s;
}
.m-ring-wrap.connected .m-ring-icon { color: var(--accent); }

/* ── Status text ── */
.m-hero-status { text-align: center; display: flex; flex-direction: column; gap: 4px; }

.m-hero-label {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  font-size: 28px;
  letter-spacing: -.02em;
  color: var(--text);
  font-weight: 600;
  transition: color .4s;
}
.m-hero-label.connected { color: var(--accent); }

@keyframes pip-pulse {
  0%, 100% { box-shadow: 0 0 4px var(--accent); }
  50%       { box-shadow: 0 0 10px var(--accent), 0 0 18px color-mix(in srgb, var(--accent) 40%, transparent); }
}


.m-hero-detail {
  font-size: 15px;
  color: var(--muted);
  line-height: 1.5;
  max-width: 34ch;
  margin-inline: auto;
}

/* ══════════════════════════════════════════
   STATS STRIP
══════════════════════════════════════════ */




/* Stats: invisible when disconnected, no layout shift */

/* ══════════════════════════════════════════
   ACTIONS
══════════════════════════════════════════ */
.m-actions {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 16px 0;
  flex-shrink: 0;
}

.m-btn {
  width: 100%;
  padding: 15px;
  border-radius: 10px;
  font-family: inherit;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  border: 1.5px solid transparent;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  transition: color .15s, background-color .15s, border-color .15s, opacity .15s, transform .15s;
  letter-spacing: .02em;
}

.m-btn-connect {
  background: var(--accent);
  color: var(--bg);
}
.m-btn-connect:active { filter: brightness(.88); transform: scale(.99); }

.m-btn-cut {
  background: transparent;
  border-color: color-mix(in srgb, var(--offline) 35%, transparent);
  color: var(--offline);
  background: color-mix(in srgb, var(--offline) 8%, transparent);
}
.m-btn-cut:active { background: color-mix(in srgb, var(--offline) 14%, transparent); transform: scale(.99); }

.m-btn-ghost {
  background: var(--surface);
  border-color: var(--border2);
  color: var(--muted);
}
.m-btn-ghost:active { background: var(--surface2); color: var(--text); transform: scale(.99); }

/* ══════════════════════════════════════════
   SAFE AREA
══════════════════════════════════════════ */
.m-safe-bottom {
  height: env(safe-area-inset-bottom, 16px);
  min-height: 8px;
  flex-shrink: 0;
}

/* ══════════════════════════════════════════
   BOTTOM SHEET
══════════════════════════════════════════ */
.m-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,.65);
  backdrop-filter: blur(4px);
  -webkit-backdrop-filter: blur(4px);
  z-index: 200;
  display: flex;
  align-items: flex-end;
  justify-content: center;
}

.m-sheet {
  width: 100%;
  max-width: 520px;
  max-height: 82dvh;
  background: var(--surface);
  border-radius: 20px 20px 0 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border-top: 1px solid var(--border2);
}

.m-sheet-handle {
  width: 36px;
  height: 4px;
  border-radius: 2px;
  background: var(--border2);
  margin: 12px auto 0;
  flex-shrink: 0;
}

.m-sheet-header {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 14px 16px 12px;
  border-bottom: 1px solid var(--border);
  flex-shrink: 0;
}
.m-sheet-title { font-size: 13px; font-weight: 500; color: var(--text); }
.m-sheet-count {
  font-size: 10px;
  color: var(--accent);
  background: color-mix(in srgb, var(--accent) 10%, transparent);
  border: 1px solid color-mix(in srgb, var(--accent) 22%, transparent);
  border-radius: 10px;
  padding: 2px 8px;
  margin-left: 6px;
  flex-shrink: 0;
}
.m-sheet-header .m-icon-btn { margin-left: auto; }

.m-sheet-list {
  overflow-y: auto;
  padding: 8px 12px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  -webkit-overflow-scrolling: touch;
}

/* ── Node row ── */
.m-node-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 11px 10px;
  border-radius: 8px;
  border: 1px solid transparent;
  transition: color .12s, background-color .12s, border-color .12s, opacity .12s, transform .12s;
  cursor: pointer;
}
.m-node-row:not(.is-disabled):active { background: var(--surface2); }

.m-node-row.is-connected {
  background: color-mix(in srgb, var(--accent) 7%, transparent);
  border-color: color-mix(in srgb, var(--accent) 22%, transparent);
}
.m-node-row.is-warning {
  background: color-mix(in srgb, var(--warning) 6%, transparent);
  border-color: color-mix(in srgb, var(--warning) 18%, transparent);
}
.m-node-row.is-disabled { opacity: .45; cursor: default; }

.m-node-info { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }

.m-node-name {
  font-size: 12px;
  font-weight: 500;
  color: var(--text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  display: flex;
  align-items: center;
  gap: 6px;
}
.m-node-sub { font-size: 10px; color: var(--muted); }

/* Tags */
.m-tag {
  font-size: 10px;
  font-weight: 600;
  letter-spacing: .08em;
  padding: 1px 5px;
  border-radius: 3px;
  vertical-align: middle;
}
.m-tag-conn {
  background: color-mix(in srgb, var(--accent) 14%, transparent);
  color: var(--accent);
  border: 1px solid color-mix(in srgb, var(--accent) 28%, transparent);
}
.m-tag-last {
  background: color-mix(in srgb, var(--accent2) 12%, transparent);
  color: var(--accent2);
  border: 1px solid color-mix(in srgb, var(--accent2) 25%, transparent);
}

/* Invisible but keeps layout space */
.is-invisible { opacity: 0; pointer-events: none; }

/* Right side */
.m-node-right {
  display: flex;
  align-items: center;
  flex-shrink: 0;
}


.m-sheet-safe {
  height: env(safe-area-inset-bottom, 16px);
  min-height: 8px;
  flex-shrink: 0;
}

/* ── Sheet transition ── */
.sheet-enter-active { transition: opacity .25s ease; }
.sheet-leave-active { transition: opacity .2s ease; }
.sheet-enter-active .m-sheet,
.sheet-leave-active .m-sheet { transition: transform .3s cubic-bezier(.22,1,.36,1); }
.sheet-enter-from { opacity: 0; }
.sheet-leave-to   { opacity: 0; }
.sheet-enter-from .m-sheet { transform: translateY(100%); }
.sheet-leave-to   .m-sheet { transform: translateY(100%); }
</style>