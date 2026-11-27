<script setup lang="ts">
import { categoryIcons } from '~/composables/useCategoryIcons'
import { useAuthStore } from '~/stores/auth'

definePageMeta({ layout: 'default' })

const route = useRoute()
const store = useNodesStore()
const auth  = useAuthStore()
const { t } = useT()

// ── API state ────────────────────────────────────────────
const apiNode    = ref<any>(null)
const rawMetrics = ref<any[]>([])
const rawPeers   = ref<any[]>([])
const rawActivity = ref<ActivityEvent[]>([])

interface ActivityEvent {
  id:    string
  type:  'created' | 'enrolled' | 'went_offline' | 'back_online' | 'agent_updated'
       | 'renamed' | 'transferred' | 'connected' | 'disconnected'
       | 'alert_triggered' | 'alert_resolved'
  at:    string
  actor: string | null
  data:  Record<string, any> | null
}
const loading    = ref(true)

// Period must be declared before fetch functions (used in fetchMetrics)
const period = ref('1j')
const periods = computed(() => [
  { label: t('nd_period_1h'), value: '1h' },
  { label: t('nd_period_1d'), value: '1j' },
  { label: t('nd_period_1w'), value: '1s' },
  { label: t('nd_period_1m'), value: '1m' },
  { label: t('nd_period_1y'), value: '1a' },
])
const periodLabel = computed(() => {
  const map: Record<string, string> = {
    '1h': t('nd_period_1h_label'),
    '1j': t('nd_period_1d_label'),
    '1s': t('nd_period_1w_label'),
    '1m': t('nd_period_1m_label'),
    '1a': t('nd_period_1y_label'),
  }
  return map[period.value] ?? ''
})

// The page's period labels → the API's. Each period comes back as ~300
// server-side buckets, and is refreshed no more often than its buckets change.
const API_PERIOD: Record<string, { key: string; refreshMs: number }> = {
  '1h': { key: '1h', refreshMs: 10_000 },
  '1j': { key: '1d', refreshMs: 60_000 },
  '1s': { key: '1w', refreshMs: 300_000 },
  '1m': { key: '1m', refreshMs: 300_000 },
  '1a': { key: '1y', refreshMs: 300_000 },
}

async function fetchNode() {
  const api = useApi()
  const res = await api<{ node: any }>(`/nodes/${route.params.id}`)
  apiNode.value = res.node
}
async function fetchMetrics() {
  const api = useApi()
  const res = await api<{ metrics: any[] }>(`/nodes/${route.params.id}/metrics`, {
    params: { period: API_PERIOD[period.value]?.key ?? '1d' },
  })
  rawMetrics.value = res.metrics
}
async function fetchActivity() {
  const api = useApi()
  const res = await api<{ events: ActivityEvent[] }>(`/nodes/${route.params.id}/activity`, {
    params: { limit: 50 },
  })
  rawActivity.value = res.events
}
async function fetchPeers() {
  const api = useApi()
  const res = await api<{ peers: any[] }>(`/nodes/${route.params.id}/peers`)
  rawPeers.value = res.peers
}
async function loadAll() {
  loading.value = true
  try { await Promise.all([fetchNode(), fetchMetrics(), fetchPeers(), fetchActivity()]) } finally { loading.value = false }
}

let pollTimer: ReturnType<typeof setInterval> | null = null
let metricsTimer: ReturnType<typeof setInterval> | null = null

function scheduleMetrics() {
  if (metricsTimer) clearInterval(metricsTimer)
  metricsTimer = setInterval(fetchMetrics, API_PERIOD[period.value]?.refreshMs ?? 60_000)
}

onMounted(() => {
  if (!store.nodes.length) store.fetchNodes()
  loadAll()
  // The cards read the node's latest sample, which travels with the node.
  pollTimer = setInterval(() => { fetchNode(); fetchActivity() }, 10_000)
  scheduleMetrics()
  liveTickHandle = setInterval(() => { liveNow.value = Date.now() }, 1000)
})

onUnmounted(() => {
  if (pollTimer) clearInterval(pollTimer)
  if (metricsTimer) clearInterval(metricsTimer)
  if (liveTickHandle) clearInterval(liveTickHandle)
  if (enrollTickHandle) clearInterval(enrollTickHandle)
})

watch(period, () => { fetchMetrics(); scheduleMetrics() })

// ── Unified node object ──────────────────────────────────
interface AgentInfo {
  latestVersion:            string | null
  updateAvailable:          boolean
  tokenExpiresAt:           string | null
  heartbeatIntervalSeconds: number | null
  // null: the agent is older than 1.1.0 and cannot receive settings.
  settingsApplied:          boolean | null
}
const storeNode     = computed(() => store.nodes.find(n => n.id === route.params.id) ?? null)
const latestMetric  = computed(() => apiNode.value?.latestMetric ?? null)

const node = computed(() => {
  if (!apiNode.value && !storeNode.value) return null
  const a = apiNode.value
  const s = storeNode.value
  const m = latestMetric.value
  return {
    id:       a?.id       ?? s?.id,
    name:     a?.name     ?? s?.name     ?? '—',
    status:   s?.status   ?? a?.status   ?? 'offline',
    category: a?.category ?? s?.category ?? 'other',
    ip:            a?.wireguardIp  ?? s?.ip       ?? '—',
    ipAddress:     a?.ipAddress    ?? null,
    location:      a ? ([a.city, a.countryCode].filter(Boolean).join(', ') || '—') : (s?.location ?? '—'),
    country:       a?.countryCode  ?? s?.country  ?? '—',
    lat:           a?.latitude     ?? s?.lat ?? 0,
    lng:           a?.longitude    ?? s?.lng ?? 0,
    locationSource: (a?.locationSource ?? null) as 'geoip' | 'manual' | null,
    latency:       m?.latencyMs            ?? null,
    cpu:           m?.cpuPercent           ?? null,
    cpuCores:      m?.cpuCores             ?? null,
    loadAvg:       m?.loadAvg              ?? null,
    ram:           m?.memoryPercent        ?? null,
    ramTotalGb:    m?.memTotalGb           ?? null,
    disk:          m?.diskPercent          ?? null,
    diskTotalGb:   m?.diskTotalGb          ?? null,
    temp:          m?.temperatureCelsius   ?? null,
    uptime:        m?.uptimeSeconds        ?? null,
    lastSeen:      a?.lastSeenAt           ?? s?.lastSeen ?? null,
    wireguardPubkey: a?.wireguardPubkey    ?? null,
    wireguardPort:   a?.wireguardPort      ?? 51820,
    hardwareModel:   a?.hardwareModel      ?? null,
    arch:            a?.arch               ?? null,
    osVersion:       a?.osVersion          ?? null,
    agentVersion:    a?.agentVersion       ?? null,
    agent:           (a?.agent ?? null) as AgentInfo | null,
    // What the dashboard asks the agent to run with (sent with each heartbeat).
    intervalSetting: (a?.heartbeatIntervalSeconds ?? 10) as number,
    autoUpdate:      (a?.autoUpdate ?? true) as boolean,
    activePeers:     m?.activePeers        ?? null,
  }
})

// Category icons
const categoryIcon = computed(() => categoryIcons[node.value?.category ?? 'other'])

// Connect
const isPending = computed(() => !!node.value && store.pendingId === node.value.id)

function onConnect() {
  if (!node.value) return
  if (node.value.status === 'connected' || isPending.value) store.disconnect()
  else store.setConnected(node.value.id)
}

// Metric colors
const cpuColor = computed(() => {
  const v = node.value?.cpu ?? 0
  if (v > 90) return 'var(--offline)'
  if (v > 70) return 'var(--warning)'
  return 'var(--accent)'
})
const ramColor = computed(() => {
  const v = node.value?.ram ?? 0
  if (v > 90) return 'var(--offline)'
  if (v > 75) return 'var(--warning)'
  return 'var(--accent2)'
})
const diskColor = computed(() => {
  const v = node.value?.disk ?? 0
  if (v > 90) return 'var(--offline)'
  if (v > 80) return 'var(--warning)'
  return 'var(--accent)'
})
const tempColor = computed(() => {
  const t = node.value?.temp ?? 0
  if (t > 75) return 'var(--offline)'
  if (t > 60) return 'var(--warning)'
  if (t < 40) return 'var(--pending)'
  return 'var(--accent)'
})
const tempStyle = computed(() => ({ color: tempColor.value }))

const ramTotalGb = computed(() => node.value?.ramTotalGb ?? null)
const ramUsed    = computed(() => {
  const pct = node.value?.ram
  const tot = ramTotalGb.value
  if (!pct || !tot) return t('common_dash')
  return ((pct / 100) * tot).toFixed(1)
})
const diskTotalGb = computed(() => node.value?.diskTotalGb ?? null)
const diskUsed    = computed(() => {
  const pct = node.value?.disk
  const tot = diskTotalGb.value
  if (!pct || !tot) return t('common_dash')
  return ((pct / 100) * tot).toFixed(1)
})

const uptimeDisplay = computed(() => {
  const s = node.value?.uptime
  if (!s) return t('common_dash')
  const d = Math.floor(s / 86400)
  const h = Math.floor((s % 86400) / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  if (d > 0) return `${d}j ${h}h`
  if (h > 0) return `${h}h ${m}m`
  if (m > 0) return `${m}m ${sec}s`
  return `${sec}s`
})
const uptimeSince = computed(() => {
  const s = node.value?.uptime
  if (!s) return t('common_dash')
  const d = new Date(Date.now() - s * 1000)
  return d.toLocaleDateString(t('date_locale'), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
})

// ── Chart data from real metrics ─────────────────────────
// Buckets arrive oldest-first, which is what the charts draw.
const sortedMetrics = computed(() => rawMetrics.value)

const systemData = computed(() =>
  sortedMetrics.value.map(m => ({
    ts:   new Date(m.recordedAt).getTime(),
    cpu:  +(m.cpuPercent ?? 0).toFixed(1),
    ram:  +(m.memoryPercent ?? 0).toFixed(1),
    temp: +(m.temperatureCelsius ?? 0).toFixed(1),
  }))
)

/*
| Bandwidth. Short periods show a rate; long ones the volume moved per bucket —
| a day's average rate of a VPN used for an hour rounds to nothing, which is
| how a year of real traffic used to draw as a flat line. Values are scaled to
| the largest unit the data reaches, so small traffic stays visible.
*/
const BW_BUCKET_LABEL: Record<string, string> = { '1s': 'hour', '1m': '2hours', '1a': 'day' }
const bandwidthMode = computed(() => (BW_BUCKET_LABEL[period.value] ? 'volume' : 'rate'))

const bandwidthRaw = computed(() => {
  const ms = sortedMetrics.value
  if (ms.length < 2) return []
  const volume = bandwidthMode.value === 'volume'
  return ms.slice(1).map((cur, i) => {
    const prev  = ms[i]!
    const dtSec = (new Date(cur.recordedAt).getTime() - new Date(prev.recordedAt).getTime()) / 1000
    // Counters are cumulative and restart from zero with tailscaled: a drop is a reset, not negative traffic.
    const delta = (a: number | null, b: number | null) => (a != null && b != null ? Math.max(0, a - b) : 0)
    const up    = delta(cur.bytesSent, prev.bytesSent)
    const down  = delta(cur.bytesReceived, prev.bytesReceived)
    return {
      ts:   new Date(cur.recordedAt).getTime(),
      up:   volume ? up : (dtSec > 0 ? up / dtSec : 0),
      down: volume ? down : (dtSec > 0 ? down / dtSec : 0),
    }
  })
})

const BYTE_UNITS: [number, string][] = [[1e9, 'GB'], [1e6, 'MB'], [1e3, 'KB'], [1, 'B']]
const bandwidthUnit = computed(() => {
  const max = Math.max(0, ...bandwidthRaw.value.flatMap(p => [p.up, p.down]))
  const [factor, label] = BYTE_UNITS.find(([f]) => max >= f) ?? [1, 'B']
  return { factor, label: bandwidthMode.value === 'rate' ? `${label}/s` : label }
})

const bandwidthData = computed(() => {
  const { factor } = bandwidthUnit.value
  return bandwidthRaw.value.map(p => ({ ts: p.ts, up: +(p.up / factor).toFixed(2), down: +(p.down / factor).toFixed(2) }))
})

// The curve shares one unit; a single reading (legend, tooltip) gets its own,
// or a few KB/s next to a peak in MB/s would read "0.00 MB/s".
function fmtBandwidth(v: number): string {
  const bytes = v * bandwidthUnit.value.factor
  const [factor, label] = BYTE_UNITS.find(([f]) => bytes >= f) ?? [1, 'B']
  const n = bytes / factor
  const suffix = bandwidthMode.value === 'rate' ? '/s' : ''
  return `${n < 10 && factor > 1 ? n.toFixed(1) : Math.round(n)} ${label}${suffix}`
}

const bandwidthTitle = computed(() => {
  const bucket = BW_BUCKET_LABEL[period.value]
  return bucket ? t(`nd_chart_traffic_per_${bucket}`) : t('nd_chart_bandwidth')
})

const peersData = computed(() =>
  sortedMetrics.value.map(m => ({
    ts:    new Date(m.recordedAt).getTime(),
    peers: m.activePeers ?? 0,
  }))
)

// X-axis formatter adapts to the actual data span (not the selected period)
function fmtHHmm(ts: number) {
  const d = new Date(ts)
  return d.getHours().toString().padStart(2, '0') + ':' + d.getMinutes().toString().padStart(2, '0')
}
const xFmt = computed(() => {
  const ms = sortedMetrics.value
  const loc = t('date_locale')
  if (ms.length < 2) return fmtHHmm
  const spanMs = new Date(ms[ms.length - 1]!.recordedAt).getTime() - new Date(ms[0]!.recordedAt).getTime()
  const spanDays = spanMs / 86_400_000
  if (spanDays >= 60)
    return (ts: number) => new Date(ts).toLocaleDateString(loc, { month: 'short' }).replace('.', '')
  if (spanDays >= 4)
    return (ts: number) => { const d = new Date(ts); return d.toLocaleDateString(loc, { weekday: 'short' }).replace('.', '') + '\u00a0' + d.getDate() }
  if (spanDays >= 1)
    return (ts: number) => { const d = new Date(ts); return d.getDate() + '\u00a0' + d.toLocaleDateString(loc, { month: 'short' }).replace('.', '') + ' ' + d.getHours() + 'h' }
  return fmtHHmm
})

// ── WireGuard peers from API ─────────────────────────────
const PEER_COLORS = [
  'linear-gradient(135deg,#4fffb0,#3b82f6)',
  'linear-gradient(135deg,#ff6b6b,#ffa726)',
  'linear-gradient(135deg,#4fa8ff,#7b6ef6)',
  'linear-gradient(135deg,#a78bfa,#7b6ef6)',
  'linear-gradient(135deg,#10b981,#3b82f6)',
]
function mapPeer(p: any, i: number) {
  const mb = (bytes: number | null) => bytes != null ? bytes / 1_000_000 : null
  const downMb = mb(p.bytesReceived)
  return {
    id:      p.id,
    name:    p.peerName ?? p.peerPubkey.slice(0, 8),
    device:  p.endpoint ?? '—',
    pubkey:  p.peerPubkey.length > 12 ? p.peerPubkey.slice(0, 6) + '…' + p.peerPubkey.slice(-4) : p.peerPubkey,
    ip:      p.allowedIps?.[0] ?? '—',
    latency: null,
    upMb:    Math.round(mb(p.bytesSent) ?? 0),
    downGb:  downMb != null ? (downMb >= 1000 ? `${(downMb / 1000).toFixed(1)} GB` : `${Math.round(downMb)} MB`) : '—',
    handshakeAt: p.lastHandshakeAt,
    status:  p.isActive ? 'active' : 'inactive',
    avatar:  (p.peerName?.[0] ?? '?').toUpperCase(),
    color:   PEER_COLORS[i % PEER_COLORS.length]!,
  }
}
const wgPeersLocal  = ref<any[]>([])
watch(rawPeers, (peers) => { wgPeersLocal.value = peers.map(mapPeer) }, { immediate: true })
const wgActiveCount = computed(() => wgPeersLocal.value.filter(p => p.status === 'active').length)
function peerHandshake(p: any) {
  if (!p.handshakeAt) return t('common_dash')
  const diff = Date.now() - new Date(p.handshakeAt).getTime()
  const s = Math.floor(diff / 1000)
  if (s < 60)  return t('nd_peer_hs_Xs',  { n: s })
  if (s < 3600) return t('nd_peer_hs_Xm', { n: Math.floor(s / 60) })
  return t('nd_peer_hs_Xh', { n: Math.floor(s / 3600) })
}


// Share modal — real grants, backed by /nodes/:id/members
type Permission = 'read' | 'connect' | 'manage' | 'admin'

interface ShareGrant {
  id:     string
  name:   string
  email:  string
  perm:   Permission
  avatar: string
  color:  string
  isOrg:  boolean
}

const showShare     = ref(false)
const searchQuery   = ref('')
const sharePerm     = ref<Permission>('connect')
const members       = ref<ShareGrant[]>([])
const shareBusy     = ref(false)

const SHARE_COLORS = ['#4fffb0', '#7b6ef6', '#4fa8ff', '#ffb74f', '#ff4f6b']
function colorFor(seed: string) {
  let h = 0
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return SHARE_COLORS[h % SHARE_COLORS.length]
}

function toGrant(g: any): ShareGrant {
  // A grant targets a person or a whole org, never both.
  if (g.org) {
    return {
      id: g.id, name: g.org.name, email: t('nd_share_org_target'), perm: g.permission,
      avatar: g.org.name[0].toUpperCase(), color: 'var(--surface2)', isOrg: true,
    }
  }
  const label = g.user?.name || g.user?.email || '?'
  return {
    id: g.id, name: label, email: g.user?.email ?? '', perm: g.permission,
    avatar: label[0].toUpperCase(), color: colorFor(g.user?.id ?? label), isOrg: false,
  }
}

// People the account already shares an organisation with — the only directory
// we can offer without exposing the instance's user list.
const contacts = ref<{ id: string; email: string; name: string | null }[]>([])
async function fetchContacts() {
  try {
    const api = useApi()
    const res = await api<{ data: typeof contacts.value }>('/orgs/contacts')
    contacts.value = res.data
  } catch { contacts.value = [] }
}

// Contacts who do not already hold this node.
const shareSuggestions = computed(() => {
  const taken = new Set(members.value.filter((m) => !m.isOrg).map((m) => m.email))
  return contacts.value.filter((c) => !taken.has(c.email))
})

async function fetchShares() {
  try {
    const api = useApi()
    const res = await api<{ data: any[]; canShare: boolean }>(`/nodes/${route.params.id}/members`)
    members.value = res.data.map(toGrant)
  } catch {
    members.value = []
  }
}
watch(showShare, (open) => { if (open) { fetchShares(); fetchContacts() } })

const isValidEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)
// There is no user directory endpoint on purpose — exposing one would leak the
// account list. Sharing goes by exact address, and the API says whether it
// matches an account.
const canSubmitShare = computed(() => isValidEmail(searchQuery.value.trim()) && !shareBusy.value)

async function shareWithEmail() {
  const email = searchQuery.value.trim()
  if (!isValidEmail(email) || shareBusy.value) return
  shareBusy.value = true
  try {
    const api = useApi()
    await api(`/nodes/${route.params.id}/members`, {
      method: 'POST',
      body: { email, permission: sharePerm.value },
    })
    searchQuery.value = ''
    await fetchShares()
    notify({ title: t('notif_share_done'), type: 'success' })
  } catch (e: any) {
    notify({ title: t('notif_share_failed'), description: e?.data?.message, type: 'error' })
  } finally {
    shareBusy.value = false
  }
}

async function changeGrant(grant: ShareGrant, perm: Permission) {
  try {
    const api = useApi()
    await api(`/nodes/${route.params.id}/members/${grant.id}`, {
      method: 'PATCH',
      body: { permission: perm },
    })
    await fetchShares()
  } catch (e: any) {
    notify({ title: t('notif_share_failed'), description: e?.data?.message, type: 'error' })
  }
}

async function revokeMember(id: string) {
  try {
    const api = useApi()
    await api(`/nodes/${route.params.id}/members/${id}`, { method: 'DELETE' })
    await fetchShares()
  } catch (e: any) {
    notify({ title: t('notif_share_failed'), description: e?.data?.message, type: 'error' })
  }
}

// One label per permission, so a grant never shows its raw value.
const permLabel = (p: Permission) =>
  permOptions.value.find((o) => o.value === p)?.label ?? p

const permOptions = computed(() => [
  { value: 'read'    as Permission, label: t('nd_share_perm_read'),  desc: t('nd_share_perm_read_d'),  icon: 'i-lucide-eye',         color: '#4fa8ff' },
  { value: 'connect' as Permission, label: t('nd_share_perm_conn'),  desc: t('nd_share_perm_conn_d'),  icon: 'i-lucide-plug',        color: '#4fffb0' },
  { value: 'manage'  as Permission, label: t('nd_share_perm_mgmt'),  desc: t('nd_share_perm_mgmt_d'),  icon: 'i-lucide-settings',    color: '#ffb74f' },
  { value: 'admin'   as Permission, label: t('nd_share_perm_admin'), desc: t('nd_share_perm_admin_d'), icon: 'i-lucide-chess-queen', color: '#7b6ef6' },
])

// A node share always targets an existing account or org, so there is no
// pending state here — unlike an org invitation.
const activeMembers = computed(() => members.value)

// Copy pubkey
const copiedKey = ref(false)
function copyPubkey() {
  const key = node.value?.wireguardPubkey
  if (!key) return
  navigator.clipboard.writeText(key)
  copiedKey.value = true
  setTimeout(() => copiedKey.value = false, 2000)
}

const { notify } = useNotifications()

// Migrate node modal
const showEnrollModal   = ref(false)
const enrollLoading     = ref(false)
const enrollToken       = ref<string | null>(null)
const enrollInstallCommand = ref<string | null>(null)
const enrollExpiresAt   = ref<string | null>(null)
const enrollExpired     = ref(false)
const enrollRegenerating = ref(false)
const enrollCopiedCmd   = ref(false)
const enrollNow         = ref(Date.now())
let enrollTickHandle: ReturnType<typeof setInterval> | null = null

const liveNow = ref(Date.now())
let liveTickHandle: ReturnType<typeof setInterval> | null = null

const lastSeenAgo = computed(() => {
  const ls = node.value?.lastSeen
  if (!ls) return '—'
  const diff = Math.max(0, Math.floor((liveNow.value - new Date(ls).getTime()) / 1000))
  if (diff < 60) return `il y a ${diff}s`
  if (diff < 3600) return `il y a ${Math.floor(diff / 60)}m`
  return `il y a ${Math.floor(diff / 3600)}h`
})

// ── Activity ─────────────────────────────────────────────
const ACTIVITY_STYLE: Record<ActivityEvent['type'], { icon: string; color: string }> = {
  created:       { icon: 'i-lucide-plus',             color: 'var(--muted)' },
  enrolled:      { icon: 'i-lucide-link',             color: 'var(--accent)' },
  went_offline:  { icon: 'i-lucide-circle-x',         color: 'var(--offline)' },
  back_online:   { icon: 'i-lucide-circle-check',     color: 'var(--accent)' },
  agent_updated: { icon: 'i-lucide-circle-arrow-up',  color: 'var(--pending)' },
  renamed:       { icon: 'i-lucide-pencil',           color: 'var(--muted)' },
  transferred:   { icon: 'i-lucide-arrow-right-left', color: 'var(--warning)' },
  connected:     { icon: 'i-lucide-plug',             color: 'var(--accent2)' },
  disconnected:  { icon: 'i-lucide-unplug',           color: 'var(--muted)' },
  alert_triggered: { icon: 'i-lucide-triangle-alert', color: 'var(--warning)' },
  alert_resolved:  { icon: 'i-lucide-circle-check',   color: 'var(--accent)' },
}

function fmtDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds))
  const d = Math.floor(s / 86400)
  const h = Math.floor((s % 86400) / 3600)
  const m = Math.floor((s % 3600) / 60)
  const dayUnit = t('date_locale').startsWith('fr') ? 'j' : 'd'
  if (d > 0) return `${d}${dayUnit} ${h}h`
  if (h > 0) return `${h}h ${m}m`
  if (m > 0) return `${m}m`
  return `${s}s`
}

function fmtBytes(b: number): string {
  if (b >= 1e9) return `${(b / 1e9).toFixed(1)} GB`
  if (b >= 1e6) return `${(b / 1e6).toFixed(1)} MB`
  if (b >= 1e3) return `${Math.round(b / 1e3)} KB`
  return `${b} B`
}

function activityTime(iso: string): string {
  const then = new Date(iso)
  const diff = Math.max(0, (liveNow.value - then.getTime()) / 1000)
  const rtf = new Intl.RelativeTimeFormat(t('date_locale'), { numeric: 'auto', style: 'short' })
  if (diff < 60) return rtf.format(-Math.floor(diff), 'second')
  if (diff < 3600) return rtf.format(-Math.floor(diff / 60), 'minute')
  if (diff < 86400) return rtf.format(-Math.floor(diff / 3600), 'hour')
  return then.toLocaleString(t('date_locale'), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
}

function activityMain(ev: ActivityEvent): string {
  const who = ev.actor ?? t('nd_act_someone')
  switch (ev.type) {
    case 'connected':    return t('nd_act_connected', { who })
    case 'disconnected': return t('nd_act_disconnected', { who })
    case 'transferred':  return t('nd_act_transferred', { to: ev.data?.to ?? t('common_dash') })
    case 'alert_triggered':
    case 'alert_resolved':
      return t(`nd_act_${ev.type}`, { title: t(`alert_type_${ev.data?.type}`) })
    default:             return t(`nd_act_${ev.type}`)
  }
}

function activitySub(ev: ActivityEvent): string {
  const d = ev.data ?? {}
  const by = ev.actor ? t('nd_act_by', { who: ev.actor }) : ''
  switch (ev.type) {
    case 'enrolled':
      return [by, d.hostname, d.agentVersion && `v${d.agentVersion}`].filter(Boolean).join(' · ')
    case 'went_offline':
      return t('nd_act_went_offline_sub')
    case 'back_online':
      return d.offlineSince
        ? t('nd_act_back_online_sub', { d: fmtDuration((Date.parse(ev.at) - Date.parse(d.offlineSince)) / 1000) })
        : ''
    case 'agent_updated':
      return `v${d.from} → v${d.to}`
    case 'renamed':
      return [`${d.from} → ${d.to}`, by].filter(Boolean).join(' · ')
    case 'transferred':
      return by
    case 'alert_triggered':
    case 'alert_resolved':
      return d.value != null && d.threshold != null
        ? t('alert_detail_metric', { value: `${Math.round(d.value)}${d.unit ?? ''}`, threshold: `${d.threshold}${d.unit ?? ''}` })
        : ''
    case 'disconnected':
      // Null traffic means the session was never matched to a device — unknown, not zero.
      return d.bytesSent == null
        ? fmtDuration(d.durationSeconds ?? 0)
        : `${fmtDuration(d.durationSeconds ?? 0)} · ↑ ${fmtBytes(d.bytesSent)} · ↓ ${fmtBytes(d.bytesReceived ?? 0)}`
    default:
      return ''
  }
}

const activity = computed(() => rawActivity.value.map(ev => {
  const style = ACTIVITY_STYLE[ev.type] ?? ACTIVITY_STYLE.created
  return {
    id:    ev.id,
    icon:  style.icon,
    style: `background: color-mix(in srgb, ${style.color} 12%, transparent); color: ${style.color}`,
    main:  activityMain(ev),
    sub:   activitySub(ev),
    time:  activityTime(ev.at),
  }
}))
const ACTIVITY_PREVIEW = 6
const showAllActivity = ref(false)
const visibleActivity = computed(() => showAllActivity.value ? activity.value : activity.value.slice(0, ACTIVITY_PREVIEW))

// ── Agent ────────────────────────────────────────────────
const INTERVAL_CHOICES = [10, 30, 60, 300]
const savingAgent = ref(false)
async function saveAgentSetting(body: { heartbeatIntervalSeconds?: number; autoUpdate?: boolean }) {
  if (!node.value || savingAgent.value) return
  savingAgent.value = true
  try {
    await useApi()(`/nodes/${node.value.id}`, { method: 'PATCH', body })
    await fetchNode()
  } catch (e: any) {
    notify({ title: t('notif_save_failed'), description: e?.data?.message, type: 'error' })
  } finally {
    savingAgent.value = false
  }
}
function fmtInterval(sec: number): string {
  return sec >= 60 ? `${sec / 60} min` : `${sec} s`
}

const tokenExpiresIn = computed(() => {
  const exp = node.value?.agent?.tokenExpiresAt
  if (!exp) return null
  const days = Math.round((Date.parse(exp) - liveNow.value) / 86_400_000)
  return new Intl.RelativeTimeFormat(t('date_locale'), { numeric: 'auto' }).format(days, 'day')
})

watch(enrollNow, () => {
  if (enrollExpired.value || !enrollExpiresAt.value) return
  if (new Date(enrollExpiresAt.value).getTime() <= enrollNow.value) enrollExpired.value = true
})

const enrollExpiresLabel = computed(() => {
  if (!enrollExpiresAt.value) return null
  const diff = new Date(enrollExpiresAt.value).getTime() - enrollNow.value
  if (diff <= 0) return t('onb_token_expired')
  const m = Math.floor(diff / 60_000)
  const s = Math.floor((diff % 60_000) / 1_000)
  return `${m}m ${s.toString().padStart(2, '0')}s`
})

const enrollInstallCmd = computed(() => {
  if (!enrollToken.value || !node.value) return null
  return enrollInstallCommand.value ?? `curl -sSL http://localhost:3333/install.sh | bash -s -- --name=${node.value.name} --category=${node.value.category} --token=${enrollToken.value}`
})

async function generateEnrollToken() {
  enrollLoading.value  = true
  enrollToken.value    = null
  enrollExpiresAt.value = null
  enrollExpired.value  = false
  showEnrollModal.value = true
  if (!enrollTickHandle) enrollTickHandle = setInterval(() => { enrollNow.value = Date.now() }, 1000)
  try {
    const api = useApi()
    const res = await api<{ enrollToken: string; expiresAt: string; installCommand: string }>(
      `/nodes/${route.params.id}/enroll-token`, { method: 'POST' }
    )
    enrollToken.value          = res.enrollToken
    enrollExpiresAt.value      = res.expiresAt
    enrollInstallCommand.value = res.installCommand
  } catch {
    notify('Erreur lors de la génération du token', 'error')
    showEnrollModal.value = false
  } finally {
    enrollLoading.value = false
  }
}

async function regenerateEnrollToken() {
  enrollRegenerating.value = true
  try {
    const api = useApi()
    const res = await api<{ enrollToken: string; expiresAt: string; installCommand: string }>(
      `/nodes/${route.params.id}/enroll-token`, { method: 'POST' }
    )
    enrollToken.value          = res.enrollToken
    enrollExpiresAt.value      = res.expiresAt
    enrollInstallCommand.value = res.installCommand
    enrollExpired.value        = false
  } catch {
    notify('Erreur lors du renouvellement', 'error')
  } finally {
    enrollRegenerating.value = false
  }
}

function closeEnrollModal() {
  showEnrollModal.value = false
  if (enrollTickHandle) { clearInterval(enrollTickHandle); enrollTickHandle = null }
}

const enrollCopiedStop = ref(false)
function copyEnrollStop() {
  navigator.clipboard.writeText('sudo umbra-agent stop')
  enrollCopiedStop.value = true
  setTimeout(() => enrollCopiedStop.value = false, 2000)
}
function copyEnrollCmd() {
  if (!enrollInstallCmd.value) return
  navigator.clipboard.writeText(enrollInstallCmd.value)
  enrollCopiedCmd.value = true
  setTimeout(() => enrollCopiedCmd.value = false, 2000)
}

const showDeleteConfirm = ref(false)
const deleting = ref(false)
async function deleteNode() {
  if (!node.value || deleting.value) return
  deleting.value = true
  try {
    const api = useApi()
    await api(`/nodes/${node.value.id}`, { method: 'DELETE' })
    store.deleteNode(node.value.id)
    showDeleteConfirm.value = false
    navigateTo('/nodes')
  } catch (e: any) {
    notify(e?.data?.message || t('nd_delete_notif_fail'), 'warning')
  } finally {
    deleting.value = false
  }
}
/* ── Ce que l'appelant a le droit de faire ──────────────────────────────── */

// Mirrors #services/permissions server-side: read < connect < manage < admin.
// The UI hides what the API would refuse rather than surfacing a 404 on click.
type NodePermission = 'read' | 'connect' | 'manage' | 'admin'
const PERM_LEVEL: Record<NodePermission, number> = { read: 1, connect: 2, manage: 3, admin: 4 }
const permission = computed<NodePermission | null>(() => apiNode.value?.permission ?? null)
const can = (required: NodePermission) =>
  permission.value !== null && PERM_LEVEL[permission.value] >= PERM_LEVEL[required]
const canConnect = computed(() => can('connect'))
const canManage  = computed(() => can('manage'))
const canAdmin   = computed(() => can('admin'))

/* ── Transfert de propriété ─────────────────────────────────────────────── */
// A target is either an org, a person, or back to me — encoded as a single
// select value so the picker stays one control.
interface TransferTarget { value: string; name: string }
// ── Location ─────────────────────────────────────────────
// The API places a node from its public address ('geoip') until someone sets
// the location here ('manual'); "detect automatically" hands it back.
const showLocation   = ref(false)
const savingLocation = ref(false)
const locForm = reactive({ city: '', countryCode: '', lat: null as number | null, lng: null as number | null })
const locMapRef = ref<HTMLElement>()
const { width: locMapW, height: locMapH } = useElementSize(locMapRef)

// v-model.number leaves '' in a cleared field.
const finite = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const locPin = computed(() => {
  const lat = finite(locForm.lat), lng = finite(locForm.lng)
  if (lat === null || lng === null || !locMapW.value) return null
  return mapProject(lat, lng, locMapW.value, locMapH.value)
})
const locValid = computed(() => {
  const lat = finite(locForm.lat), lng = finite(locForm.lng)
  return lat !== null && lng !== null && Math.abs(lat) <= 90 && Math.abs(lng) <= 180
    && (!locForm.countryCode.trim() || /^[A-Za-z]{2}$/.test(locForm.countryCode.trim()))
})
const locationTip = computed(() => t(
  node.value?.locationSource === 'geoip' ? 'nd_loc_tip_geoip'
    : node.value?.locationSource === 'manual' ? 'nd_loc_tip_manual'
      : 'nd_loc_tip_none'
))

function openLocation() {
  citySuggestions.value = []
  const a = apiNode.value
  locForm.city        = a?.city ?? ''
  locForm.countryCode = a?.countryCode ?? ''
  locForm.lat         = a?.latitude ?? null
  locForm.lng         = a?.longitude ?? null
  showLocation.value  = true
}

// Name and position stay together: choosing a town moves the pin, and a click
// on the map names the town it lands on. Both are looked up on the API's own
// copy of GeoNames, never sent elsewhere.
interface PlaceHit { name: string; countryCode: string; region: string | null; latitude: number; longitude: number }
const round4 = (v: number) => Math.round(v * 1e4) / 1e4
const citySuggestions = ref<PlaceHit[]>([])
const cityActive      = ref(-1)

function choosePlace(p: PlaceHit) {
  locForm.city        = p.name
  locForm.countryCode = p.countryCode
  locForm.lat         = round4(p.latitude)
  locForm.lng         = round4(p.longitude)
  citySuggestions.value = []
  cityActive.value      = -1
}

const searchCities = useDebounceFn(async (q: string) => {
  if (q.trim().length < 2) { citySuggestions.value = []; return }
  try {
    const res = await useApi()<{ data: PlaceHit[] }>('/places', { query: { q } })
    // An answer to an older query, typed over since, is dropped.
    if (q !== locForm.city) return
    citySuggestions.value = res.data
    cityActive.value      = -1
  } catch { citySuggestions.value = [] }
}, 200)

function onCityKeydown(e: KeyboardEvent) {
  const n = citySuggestions.value.length
  if (!n) return
  if (e.key === 'ArrowDown') { e.preventDefault(); cityActive.value = (cityActive.value + 1) % n }
  else if (e.key === 'ArrowUp') { e.preventDefault(); cityActive.value = (cityActive.value - 1 + n) % n }
  else if (e.key === 'Enter' && cityActive.value >= 0) { e.preventDefault(); choosePlace(citySuggestions.value[cityActive.value]!) }
  else if (e.key === 'Escape') { e.stopPropagation(); citySuggestions.value = [] }
}

let pickSeq = 0
async function pickOnMap(e: MouseEvent) {
  const box = (e.currentTarget as HTMLElement).getBoundingClientRect()
  const { lat, lng } = mapUnproject(e.clientX - box.left, e.clientY - box.top, box.width, box.height)
  locForm.lat = round4(lat)
  locForm.lng = round4(lng)
  citySuggestions.value = []
  const seq = ++pickSeq
  try {
    const res = await useApi()<{ place: PlaceHit | null }>('/places/nearest', { query: { lat, lng } })
    if (seq !== pickSeq) return
    // Out at sea: the pin stays where it was put, with no town to name.
    if (res.place) choosePlace(res.place)
    else { locForm.city = ''; locForm.countryCode = '' }
  } catch { /* the pin stays, unnamed */ }
}

async function saveLocation(body: Record<string, unknown>) {
  if (!node.value || savingLocation.value) return
  savingLocation.value = true
  try {
    await useApi()(`/nodes/${node.value.id}`, { method: 'PATCH', body })
    showLocation.value = false
    // The store backs the dashboard map and the nodes table.
    await Promise.all([fetchNode(), store.fetchNodes()])
    notify({ title: t('notif_location_saved'), type: 'success' })
  } catch (e: any) {
    notify({ title: t('notif_save_failed'), description: e?.data?.message, type: 'error' })
  } finally {
    savingLocation.value = false
  }
}
const saveManualLocation = () => saveLocation({
  city:        locForm.city.trim() || null,
  countryCode: locForm.countryCode.trim().toUpperCase() || null,
  latitude:    finite(locForm.lat),
  longitude:   finite(locForm.lng),
})
const detectLocation = () => saveLocation({ autoLocation: true })

const showTransfer   = ref(false)
const transferring   = ref(false)
const transferTarget = ref<string>('self')
const myOrgs         = ref<{ id: string; name: string; role: string }[]>([])

// Mirrors canShareNode() on the server: extending access or giving the node
// away are acts of ownership, not of administration. Derived locally rather
// than fetched, so the buttons are right on first paint — the API is still the
// one that decides.
const canShareNode = computed(() => {
  const n = apiNode.value
  if (!n) return false
  if (n.ownerUserId && n.ownerUserId === auth.user?.id) return true
  if (!n.ownerOrgId) return false
  return myOrgs.value.some((o) => o.id === n.ownerOrgId)
})

// Me, every org I administer, and everyone I share an organisation with —
// the three moves the API accepts.
const transferTargets = computed<TransferTarget[]>(() => [
  { value: 'self', name: t('addnode_owner_personal') },
  ...myOrgs.value.map((o) => ({ value: `org:${o.id}`, name: o.name })),
  ...contacts.value.map((c) => ({ value: `user:${c.id}`, name: c.name || c.email })),
])

onMounted(async () => {
  try {
    const api = useApi()
    const res = await api<{ data: { id: string; name: string; role: string }[] }>('/orgs')
    myOrgs.value = res.data.filter((o) => o.role === 'owner' || o.role === 'admin')
  } catch { myOrgs.value = [] }
})

function openTransfer() {
  transferTarget.value = apiNode.value?.ownerOrgId ? `org:${apiNode.value.ownerOrgId}` : 'self'
  fetchContacts()
  showTransfer.value = true
}

async function doTransfer() {
  if (transferring.value || !node.value) return
  transferring.value = true
  try {
    const api = useApi()
    const target = transferTarget.value
    await api(`/nodes/${node.value.id}/transfer`, {
      method: 'POST',
      body: target.startsWith('org:')
        ? { orgId: target.slice(4) }
        : target.startsWith('user:')
          ? { userId: target.slice(5) }
          : { orgId: null },
    })
    showTransfer.value = false
    // The store backs the header, the table and the map: refreshing only the
    // detail left the node showing its former owner everywhere else.
    await Promise.all([fetchNode(), store.fetchNodes()])
    notify({ title: t('notif_transfer_done'), type: 'success' })
  } catch (e: any) {
    notify({ title: t('notif_transfer_failed'), description: e?.data?.message, type: 'error' })
  } finally {
    transferring.value = false
  }
}
</script>

<template>
  <div v-if="loading && !node" class="detail-page" style="display:flex;align-items:center;justify-content:center;min-height:300px">
    <span style="color:var(--muted);font-size:12px">{{ t('common_loading') }}</span>
  </div>
  <div v-else-if="node" class="detail-page">

    <!-- Back -->
    <NuxtLink to="/nodes" class="back-link">{{ t('nd_back_link') }}</NuxtLink>

    <!-- Page header -->
    <div class="page-header">
      <div class="header-left">
        <div class="node-title">
          <div class="nicon" :class="`cat-${node.category}`">
            <UIcon :name="categoryIcon" style="width:17px;height:17px" />
          </div>
          <span class="page-title">{{ node.name }}</span>
          <StatusBadge :status="node.status" />
          <CategoryBadge :category="node.category" />
        </div>
        <div class="page-sub">{{ node.ip }}{{ node.hardwareModel ? ' · ' + node.hardwareModel : '' }}{{ node.osVersion ? ' · ' + node.osVersion : '' }}{{ node.agentVersion ? ' · Agent v' + node.agentVersion : '' }}</div>
      </div>
      <div class="header-actions">
        <!-- Without this, a read-only visitor just sees buttons missing with no
             explanation of why. -->
        <span v-if="permission && !canAdmin" class="perm-chip">
          <UIcon name="i-lucide-shield" style="width:10px;height:10px" /> {{ t(`nd_perm_${permission}`) }}
        </span>
        <button v-if="canShareNode || canAdmin" class="btn-ghost" @click="showShare = true">{{ t('nd_share') }}</button>
        <button
          v-if="canConnect"
          class="btn-primary"
          :class="{ 'btn-danger': node.status === 'connected' || isPending }"
          :disabled="(node.status === 'offline' && !isPending) || store.connecting"
          @click="onConnect"
        >
          {{ isPending ? t('nd_connect_cancel') : node.status === 'connected' ? t('nd_disconnect') : store.connecting ? t('nd_connecting') : t('nd_connect') }}
        </button>
      </div>
    </div>

    <!-- Main grid -->
    <div class="detail-grid">

      <!-- Left col -->
      <div class="col-left">
        <div class="card">
          <div class="card-header">
            <div class="card-title">{{ t('nd_metrics_title') }}</div>
            <div class="card-meta">
              <div class="period-group">
                <button
                  v-for="p in periods" :key="p.value"
                  class="period-btn"
                  :class="{ active: period === p.value }"
                  @click="period = p.value"
                >{{ p.label }}</button>
              </div>
              <span class="heartbeat">{{ lastSeenAgo }}</span>
            </div>
          </div>
          <div class="card-body">

            <!-- Metric boxes -->
            <div class="metrics-grid">
              <div class="metric-box">
                <div class="metric-lbl">{{ t('nd_metric_cpu') }}</div>
                <div class="metric-val">{{ node.cpu ?? t('common_dash') }}<span class="metric-unit">%</span></div>
                <div class="metric-bar"><div class="metric-fill" :style="`width:${node.cpu ?? 0}%;background:${cpuColor}`" /></div>
                <div class="metric-sub">
                  {{ node.loadAvg != null ? 'load ' + node.loadAvg.toFixed(2) : '—' }}
                  {{ node.cpuCores != null ? ' · ' + node.cpuCores + ' cores' : '' }}
                </div>
              </div>
              <div class="metric-box">
                <div class="metric-lbl">{{ t('nd_metric_memory') }}</div>
                <div class="metric-val">{{ node.ram ?? t('common_dash') }}<span class="metric-unit">%</span></div>
                <div class="metric-bar"><div class="metric-fill" :style="`width:${node.ram ?? 0}%;background:${ramColor}`" /></div>
                <div class="metric-sub">{{ ramUsed }} / {{ ramTotalGb ? ramTotalGb.toFixed(0) + ' GB' : '—' }}</div>
              </div>
              <div class="metric-box">
                <div class="metric-lbl">{{ t('nd_metric_disk_label') }}</div>
                <div class="metric-val">{{ node.disk ?? t('common_dash') }}<span class="metric-unit">%</span></div>
                <div class="metric-bar"><div class="metric-fill" :style="`width:${node.disk ?? 0}%;background:${diskColor}`" /></div>
                <div class="metric-sub">{{ diskUsed }} / {{ diskTotalGb ? diskTotalGb.toFixed(0) + ' GB' : '—' }}</div>
              </div>
              <div class="metric-box">
                <div class="metric-lbl">{{ t('nd_metric_temp_label') }}</div>
                <div class="metric-val" :style="tempStyle">{{ node.temp ?? t('common_dash') }}<span class="metric-unit">°C</span></div>
                <div class="metric-bar"><div class="metric-fill" :style="`width:${node.temp ?? 0}%;background:${tempColor}`" /></div>
                <div class="metric-sub">{{ t('nd_metric_temp_thresh') }}</div>
              </div>
              <div class="metric-box">
                <div class="metric-lbl">{{ t('nd_metric_latency_vpn') }}</div>
                <div class="metric-val accent">{{ node.latency ?? t('common_dash') }}<span class="metric-unit">ms</span></div>
                <div class="metric-bar"><div class="metric-fill fill-green" :style="`width:${Math.min((node.latency ?? 0) / 2, 100)}%`" /></div>
                <div class="metric-sub">{{ t('nd_metric_ping') }}</div>
              </div>
              <div class="metric-box">
                <div class="metric-lbl">{{ t('nd_metric_uptime') }}</div>
                <div class="metric-val uptime-val">{{ uptimeDisplay }}</div>
                <div class="metric-bar"><div class="metric-fill fill-green" style="width:100%" /></div>
                <div class="metric-sub">{{ t('nd_metric_uptime_since', { date: uptimeSince }) }}</div>
              </div>
            </div>

            <!-- Chart separator -->
            <div class="chart-sep">
              <span class="chart-sep-lbl">{{ t('nd_history_label') }} <span class="accent">{{ periodLabel }}</span></span>
              <div class="chart-sep-line" />
            </div>

            <!-- Charts -->
            <ClientOnly>
              <div class="charts-section">
                <NodeChart
                  :title="bandwidthTitle"
                  :data="bandwidthData"
                  :categories="{
                    up:   { name: '↑ Upload',   color: '#4fffb0', fmt: fmtBandwidth },
                    down: { name: '↓ Download', color: '#7b6ef6', fmt: fmtBandwidth },
                  }"
                  :height="120"
                  chart-type="area"
                  :x-fmt="xFmt"
                />
                <NodeChart
                  :title="t('nd_chart_cpu_ram_temp')"
                  :data="systemData"
                  :categories="{
                    cpu:  { name: t('nd_metric_cpu'),    color: '#4fffb0', fmt: (v: number) => `${Math.round(v)}%`  },
                    ram:  { name: t('nd_metric_ram'),    color: '#7b6ef6', fmt: (v: number) => `${Math.round(v)}%`  },
                    temp: { name: t('nd_metric_temp'),   color: '#ffb74f', fmt: (v: number) => `${Math.round(v)}°C` },
                  }"
                  :height="120"
                  chart-type="line"
                  val-color="var(--text)"
                  :x-fmt="xFmt"
                />
                <NodeChart
                  :title="t('nd_chart_peers')"
                  :data="peersData"
                  :categories="{
                    peers: { name: t('nd_chart_peers_cat'), color: '#4fa8ff', fmt: (v: number) => t('nd_chart_peers_unit', { n: Math.round(v) }) },
                  }"
                  :height="120"
                  chart-type="area"
                  curve-type="step"
                  :x-fmt="xFmt"
                />
              </div>
            </ClientOnly>

          </div>
        </div>

        <!-- WireGuard peers -->
        <div class="card">
          <div class="card-header">
            <div class="card-title">{{ t('nd_peers_card_title') }}</div>
            <span class="peers-count">{{ t('nd_peers_count', { active: wgActiveCount, total: wgPeersLocal.length }) }}</span>
          </div>
          <div class="peers-table">
            <div class="peers-head">
              <span>{{ t('nd_peers_th_peer') }}</span>
              <span>{{ t('nd_peers_th_pubkey') }}</span>
              <span>{{ t('nd_peers_th_vpnip') }}</span>
              <span>{{ t('nd_peers_th_latency') }}</span>
              <span>{{ t('nd_peers_th_traffic') }}</span>
              <span>{{ t('nd_peers_th_handshake') }}</span>
              <span>{{ t('nd_peers_th_status') }}</span>
            </div>
            <div v-for="p in wgPeersLocal" :key="p.id" class="peer-row">
              <div class="peer-identity">
                <div class="peer-avatar" :style="`background:${p.color}`">{{ p.avatar }}</div>
                <div>
                  <div class="peer-name">{{ p.name }}</div>
                  <div class="peer-device">{{ p.device }}</div>
                </div>
              </div>
              <span class="peer-key">{{ p.pubkey }}</span>
              <span class="peer-ip">{{ p.ip }}</span>
              <span class="peer-latency" :class="{ accent: p.latency !== null }">
                {{ p.latency !== null ? `${p.latency} ms` : t('common_dash') }}
              </span>
              <div class="peer-traffic">
                <span class="traffic-up">↑ {{ p.upMb >= 1000 ? `${(p.upMb/1000).toFixed(1)} GB` : `${p.upMb} MB` }}</span>
                <span class="traffic-down">↓ {{ p.downGb }}</span>
              </div>
              <span class="peer-handshake">{{ peerHandshake(p) }}</span>
              <span class="peer-status" :class="p.status === 'active' ? 'ps-active' : 'ps-inactive'">
                <span class="peer-sdot" />{{ p.status === 'active' ? t('nd_peer_active') : t('nd_peer_inactive') }}
              </span>
            </div>
          </div>
        </div>

        <!-- Recent activity -->
        <div class="card">
          <div class="card-header">
            <div class="card-title">{{ t('nd_activity_title') }}</div>
            <button
              v-if="activity.length > ACTIVITY_PREVIEW"
              class="section-link"
              style="margin-left:auto;background:none;border:none;padding:0;cursor:pointer;font:inherit"
              @click="showAllActivity = !showAllActivity"
            >
              {{ showAllActivity ? t('nd_activity_collapse') : t('nd_activity_view_all', { n: activity.length }) }}
            </button>
          </div>
          <div class="activity-list">
            <div v-for="ev in visibleActivity" :key="ev.id" class="activity-item">
              <div class="activity-icon" :style="ev.style">
                <UIcon :name="ev.icon" style="width:14px;height:14px" />
              </div>
              <div class="activity-body">
                <div class="activity-main">{{ ev.main }}</div>
                <div v-if="ev.sub" class="activity-sub">{{ ev.sub }}</div>
              </div>
              <span class="activity-time">{{ ev.time }}</span>
            </div>
          </div>
        </div>

      </div>

      <!-- Right col -->
      <div class="col-right">

        <!-- Machine -->
        <div class="card">
          <div class="card-header"><div class="card-title">{{ t('nd_machine_title') }}</div></div>
          <div class="card-body card-body--tight">
            <div class="info-row"><span class="info-lbl">{{ t('nd_info_hardware') }}<InfoTip :text="t('nd_info_hardware_tip')" /></span><span class="info-val">{{ node.hardwareModel ?? t('common_dash') }}</span></div>
            <div class="info-row"><span class="info-lbl">{{ t('nd_info_arch') }}<InfoTip :text="t('nd_info_arch_tip')" /></span><span class="info-val">{{ node.arch ?? t('common_dash') }}</span></div>
            <div class="info-row"><span class="info-lbl">{{ t('nd_machine_os') }}<InfoTip :text="t('nd_info_os_tip')" /></span><span class="info-val">{{ node.osVersion ?? t('common_dash') }}</span></div>
            <div class="info-row"><span class="info-lbl">{{ t('nd_info_pubip') }}<InfoTip :text="t('nd_info_pubip_tip')" /></span><span class="info-val">{{ node.ipAddress ?? t('common_dash') }}<span v-if="node.ipAddress" class="badge-blue">{{ node.ipAddress.includes(':') ? 'IPv6' : 'IPv4' }}</span></span></div>
            <div class="info-row">
              <span class="info-lbl">{{ t('nd_info_loc') }}<InfoTip :text="locationTip" /></span>
              <span class="info-val loc-val">
                {{ node.location }}
                <!-- CC BY 4.0: DB-IP is credited wherever its data is shown in full. -->
                <a v-if="node.locationSource === 'geoip'" class="loc-credit" href="https://db-ip.com" target="_blank" rel="noopener">DB-IP</a>
                <button v-if="canManage" class="icon-btn" :aria-label="t('nd_loc_edit')" :title="t('nd_loc_edit')" @click="openLocation">
                  <UIcon name="i-lucide-pencil" style="width:11px;height:11px" />
                </button>
              </span>
            </div>
          </div>
        </div>

        <!-- WireGuard -->
        <div class="card">
          <div class="card-header">
            <div class="card-title">{{ t('nd_card_wireguard') }}</div>
            <span class="badge-accent">{{ t('nd_wg_iface_badge') }}</span>
          </div>
          <div class="card-body card-body--tight">
            <div class="info-row"><span class="info-lbl">{{ t('nd_wg_vpnip_label') }}</span><span class="info-val">{{ node.ip !== '—' ? `${node.ip}/32` : t('common_dash') }}</span></div>
            <div class="info-row">
              <span class="info-lbl">{{ t('nd_wg_pubkey_label') }}<InfoTip :text="t('nd_wg_info_pubkey')" /></span>
              <span class="info-val">
                <template v-if="node.wireguardPubkey">{{ node.wireguardPubkey.slice(0,6) }}…{{ node.wireguardPubkey.slice(-4) }}</template>
                <template v-else>{{ t('common_dash') }}</template>
                <button v-if="node.wireguardPubkey" class="copy-btn" :title="copiedKey ? t('nd_wg_pubkey_copied') : t('nd_wg_pubkey_copy')" @click="copyPubkey"><UIcon :name="copiedKey ? 'i-lucide-check' : 'i-lucide-copy'" style="width:10px;height:10px" /></button>
              </span>
            </div>
            <div class="info-row">
              <span class="info-lbl">{{ t('nd_wg_peers') }}<InfoTip :text="t('nd_wg_info_peers')" /></span>
              <span class="info-val">{{ t('nd_wg_peers_short', { n: wgActiveCount }) }}</span>
            </div>
          </div>
        </div>

        <!-- Agent UMBRA -->
        <div class="card">
          <div class="card-header"><div class="card-title">{{ t('nd_agent_title') }}</div></div>
          <div class="card-body card-body--tight">
            <div class="info-row">
              <span class="info-lbl">{{ t('nd_version_label') }}</span>
              <span class="info-val">
                {{ node.agentVersion ? `v${node.agentVersion}` : t('common_dash') }}
                <span v-if="node.agent?.updateAvailable" class="badge-warning">{{ t('nd_version_avail', { v: node.agent.latestVersion ?? '' }) }}</span>
                <span v-else-if="node.agentVersion && node.agent?.latestVersion" class="badge-green">{{ t('nd_version_uptodate') }}</span>
              </span>
            </div>
            <div class="info-row">
              <span class="info-lbl">{{ t('nd_agent_heartbeat_label') }}<InfoTip :text="t('nd_agent_info_hb')" /></span>
              <span class="info-val accent">{{ lastSeenAgo }}</span>
            </div>
            <div v-if="node.agent?.heartbeatIntervalSeconds" class="info-row">
              <span class="info-lbl">{{ t('nd_agent_interval_label') }}<InfoTip :text="t('nd_agent_info_int')" /></span>
              <span class="info-val">{{ node.agent.heartbeatIntervalSeconds }}s</span>
            </div>
            <div class="info-row">
              <span class="info-lbl">{{ t('nd_agent_interval_setting') }}<InfoTip :text="t('nd_agent_info_interval_setting')" /></span>
              <span class="info-val">
                <select
                  v-if="canManage"
                  class="agent-select"
                  :value="node.intervalSetting"
                  :disabled="savingAgent"
                  :aria-label="t('nd_agent_interval_setting')"
                  @change="saveAgentSetting({ heartbeatIntervalSeconds: Number(($event.target as HTMLSelectElement).value) })"
                >
                  <option v-for="sec in INTERVAL_CHOICES" :key="sec" :value="sec">{{ fmtInterval(sec) }}</option>
                  <option v-if="!INTERVAL_CHOICES.includes(node.intervalSetting)" :value="node.intervalSetting">{{ fmtInterval(node.intervalSetting) }}</option>
                </select>
                <template v-else>{{ fmtInterval(node.intervalSetting) }}</template>
              </span>
            </div>
            <div class="info-row">
              <span class="info-lbl">{{ t('nd_agent_autoupdate') }}<InfoTip :text="t('nd_agent_info_autoupdate')" /></span>
              <span class="info-val">
                <Toggle
                  v-if="canManage"
                  :model-value="node.autoUpdate"
                  :label="t('nd_agent_autoupdate')"
                  @update:model-value="(v: boolean) => saveAgentSetting({ autoUpdate: v })"
                />
                <template v-else>{{ node.autoUpdate ? t('nd_agent_on') : t('nd_agent_off') }}</template>
              </span>
            </div>
            <div class="info-row">
              <span class="info-lbl">{{ t('nd_agent_settings_state') }}</span>
              <span class="info-val">
                <span v-if="node.agent?.settingsApplied === true" class="badge-green">{{ t('nd_agent_applied') }}</span>
                <span v-else-if="node.agent?.settingsApplied === false" class="badge-blue">{{ t('nd_agent_pending') }}</span>
                <span v-else class="badge-warning" :title="t('nd_agent_too_old_tip')">{{ t('nd_agent_too_old') }}</span>
              </span>
            </div>
            <div v-if="tokenExpiresIn" class="info-row">
              <span class="info-lbl">{{ t('nd_agent_jwt_label') }}<InfoTip :text="t('nd_agent_info_jwt')" position="bottom" /></span>
              <span class="info-val">{{ tokenExpiresIn }}</span>
            </div>
          </div>
        </div>

        <!-- Actions -->
        <div class="card">
          <div class="card-header"><div class="card-title">{{ t('nd_actions_title') }}</div></div>
          <div class="actions-body">
            <button v-if="canManage" class="action-btn" @click="generateEnrollToken">
              <UIcon name="i-lucide-arrow-right-left" style="width:13px;height:13px" />
              {{ t('nd_action_enroll') }}
            </button>
            <button v-if="canShareNode && transferTargets.length > 1" class="action-btn" @click="openTransfer">
              <UIcon name="i-lucide-users" style="width:13px;height:13px" />
              {{ t('nd_action_transfer') }}
            </button>
            <div class="actions-separator" />
            <button v-if="canAdmin" class="action-btn danger" @click="showDeleteConfirm = true">
              <UIcon name="i-lucide-trash-2" style="width:13px;height:13px" />
              {{ t('nd_action_delete') }}
            </button>
          </div>
        </div>

      </div>
    </div>

    <!-- Share modal -->
    <div v-if="showShare" class="modal-overlay" @click.self="showShare = false">
      <div class="modal share-modal">
        <div class="modal-header">
          <div>
            <div class="modal-title">{{ t('nd_share_title', { name: node.name }) }}</div>
            <div class="modal-sub">{{ t('nd_share_sub') }}</div>
          </div>
          <button class="close-btn" @click="showShare = false"><UIcon name="i-lucide-x" style="width:12px;height:12px" /></button>
        </div>
        <div class="modal-body">

          <!-- Search -->
          <div class="form-group">
            <label class="form-label">{{ t('nd_share_add_user') }}</label>
            <div v-if="canShareNode" class="share-add-row">
              <EmailSuggest
                v-model="searchQuery"
                :options="shareSuggestions"
                :placeholder="t('nd_share_search_ph')"
                @submit="shareWithEmail"
              />
              <button class="btn-accent-sm" :disabled="!canSubmitShare" @click="shareWithEmail">
                {{ t('nd_share_add') }}
              </button>
            </div>
            <div v-if="canShareNode && searchQuery.trim() && !canSubmitShare" class="form-error">
              {{ t('nd_share_email_hint') }}
            </div>
          </div>

          <!-- Permission picker -->
          <div v-if="canShareNode" class="form-group">
            <label class="form-label">{{ t('nd_share_default_perm') }}</label>
            <div class="share-perm-grid">
              <div
                v-for="p in permOptions" :key="p.value"
                class="share-perm-opt" :class="{ selected: sharePerm === p.value }"
                @click="sharePerm = p.value"
              >
                <div class="perm-icon" :style="`--perm-c: ${p.color}`"><UIcon :name="p.icon" style="width:16px;height:16px" /></div>
                <div class="perm-name">{{ p.label }}</div>
                <div class="perm-desc">{{ p.desc }}</div>
              </div>
            </div>
          </div>

          <!-- Active members -->
          <div v-if="activeMembers.length > 0" class="form-group">
            <label class="form-label">{{ t('nd_share_active', { n: activeMembers.length }) }}</label>
            <div class="members-list">
              <div v-for="m in activeMembers" :key="m.id" class="member-item">
                <div class="member-avatar" :style="`background: ${m.color}`">{{ m.avatar }}</div>
                <div class="member-info">
                  <div class="member-name">{{ m.name }}</div>
                  <div class="member-email">{{ m.email }}</div>
                </div>
                <select
                  v-if="canShareNode"
                  class="perm-select"
                  :value="m.perm"
                  @change="changeGrant(m, ($event.target as HTMLSelectElement).value as Permission)"
                >
                  <option v-for="p in permOptions" :key="p.value" :value="p.value">{{ p.label }}</option>
                </select>
                <span v-else class="role-static">{{ permLabel(m.perm) }}</span>
                <button v-if="canShareNode" class="revoke-btn" @click="revokeMember(m.id)"><UIcon name="i-lucide-x" style="width:10px;height:10px" /></button>
              </div>
            </div>
          </div>

          <div v-if="members.length === 0" class="members-empty">{{ t('nd_share_empty') }}</div>

        </div>
        <div class="modal-footer">
          <button class="btn-ghost-sm" @click="showShare = false">{{ t('common_close') }}</button>
        </div>
      </div>
    </div>


    <!-- Logs modal -->

    <!-- Migrate node modal -->
    <div v-if="showEnrollModal" class="modal-overlay" @click.self="closeEnrollModal">
      <div class="modal enroll-modal">
        <div class="modal-header">
          <div>
            <div class="modal-title">{{ t('nd_enroll_title') }}</div>
            <div class="modal-sub">{{ node.name }}</div>
          </div>
          <button class="close-btn" @click="closeEnrollModal"><UIcon name="i-lucide-x" style="width:12px;height:12px" /></button>
        </div>
        <div class="modal-body">
          <div class="enroll-desc">{{ t('nd_enroll_desc') }}</div>

          <div v-if="enrollLoading" class="enroll-loading">{{ t('onb_cmd_generating') }}</div>

          <template v-else-if="enrollToken">
            <!-- Expired banner -->
            <div v-if="enrollExpired" class="token-expired-banner">
              <div class="token-expired-icon"><UIcon name="i-lucide-clock-alert" style="width:14px;height:14px" /></div>
              <div class="token-expired-body">
                <div class="token-expired-title">{{ t('addnode_expired_title') }}</div>
                <div class="token-expired-desc">{{ t('addnode_expired_desc') }}</div>
              </div>
              <button class="btn-regen" :disabled="enrollRegenerating" @click="regenerateEnrollToken">
                <UIcon :name="enrollRegenerating ? 'i-lucide-loader-circle' : 'i-lucide-rotate-ccw'" :class="{ spin: enrollRegenerating }" style="width:10px;height:10px" />
                {{ enrollRegenerating ? t('addnode_regen_loading') : t('addnode_regen') }}
              </button>
            </div>

            <template v-else>
              <!-- Step 1 -->
              <div class="migrate-step">
                <label class="form-label">{{ t('nd_enroll_step1') }}</label>
                <div class="cmd-block">
                  <button class="cmd-copy" @click="copyEnrollStop">
                    <template v-if="enrollCopiedStop"><UIcon name="i-lucide-check" style="width:10px;height:10px" /> {{ t('nd_enroll_copied') }}</template>
                    <template v-else>{{ t('onb_cmd_copy') }}</template>
                  </button>
                  <div class="cmd-scroll"><pre class="cmd-pre">sudo umbra-agent stop</pre></div>
                </div>
              </div>

              <!-- Step 2 — install command -->
              <div class="migrate-step">
                <label class="form-label">{{ t('nd_enroll_step2') }}</label>
                <div class="cmd-block">
                  <button class="cmd-copy" @click="copyEnrollCmd">
                    <template v-if="enrollCopiedCmd"><UIcon name="i-lucide-check" style="width:10px;height:10px" /> {{ t('nd_enroll_copied') }}</template>
                    <template v-else>{{ t('onb_cmd_copy') }}</template>
                  </button>
                  <div class="cmd-scroll">
<pre class="cmd-pre">curl -sSL <span class="cmd-muted">{{ enrollInstallCmd?.split('/install.sh')[0] }}</span>/install.sh | bash -s -- \
  --name=<span class="cmd-accent">{{ node.name }}</span> \
  --category=<span class="cmd-accent3">{{ node.category }}</span> \
  --token=<span class="cmd-accent2">{{ enrollToken }}</span></pre>
                  </div>
                </div>
              </div>

              <div class="migrate-warn">
                <UIcon name="i-lucide-clock" style="width:11px;height:11px;flex-shrink:0" />
                {{ t('nd_enroll_warn') }} · {{ enrollExpiresLabel }}
              </div>
            </template>
          </template>
        </div>
        <div class="modal-footer">
          <button class="btn-ghost-sm" @click="closeEnrollModal">{{ t('common_close') }}</button>
        </div>
      </div>
    </div>

    <!-- Delete node confirm -->
    <div v-if="showDeleteConfirm" class="modal-overlay" @click.self="showDeleteConfirm = false">
      <div class="modal confirm-modal">
        <div class="modal-header">
          <div class="modal-title">{{ t('nd_delete_modal_title', { name: node.name }) }}</div>
          <button class="close-btn" @click="showDeleteConfirm = false"><UIcon name="i-lucide-x" style="width:12px;height:12px" /></button>
        </div>
        <div class="modal-body">
          <div class="confirm-warn">
            <UIcon name="i-lucide-triangle-alert" style="width:14px;height:14px;flex-shrink:0" />
            {{ t('nd_delete_modal_warn') }}
          </div>
        </div>
        <div class="modal-footer">
          <button class="btn-ghost-sm" @click="showDeleteConfirm = false">{{ t('common_cancel') }}</button>
          <button class="btn-danger-sm" :disabled="deleting" @click="deleteNode">{{ deleting ? t('nd_delete_progress') : t('nd_delete_modal_btn') }}</button>
        </div>
      </div>
    </div>

  </div>

  <div v-else-if="store.loading" class="state-msg">{{ t('nd_state_loading') }}</div>
  <div v-else class="state-msg">{{ t('nd_state_not_found') }}</div>
  <!-- Location -->
  <div v-if="showLocation" class="modal-overlay" @click.self="showLocation = false">
    <div class="modal">
      <div class="modal-header">
        <div>
          <div class="modal-title">{{ t('nd_info_loc') }}</div>
          <div class="modal-sub">{{ t('nd_loc_sub') }}</div>
        </div>
        <button class="close-btn" @click="showLocation = false"><UIcon name="i-lucide-x" style="width:12px;height:12px" /></button>
      </div>
      <div class="modal-body">
        <div ref="locMapRef" class="loc-map" @click="pickOnMap">
          <WorldDots />
          <span v-if="locPin" class="loc-pin" :style="{ left: `${locPin.x}px`, top: `${locPin.y}px` }" />
        </div>
        <div class="cfg-grid">
          <div class="form-group loc-city">
            <label class="form-label" for="loc-city">{{ t('nd_loc_city') }}</label>
            <input
              id="loc-city"
              v-model="locForm.city"
              class="form-input"
              maxlength="100"
              autocomplete="off"
              role="combobox"
              aria-autocomplete="list"
              aria-controls="loc-city-list"
              :aria-expanded="citySuggestions.length > 0"
              :aria-activedescendant="cityActive >= 0 ? `loc-city-opt-${cityActive}` : undefined"
              @input="searchCities(locForm.city)"
              @keydown="onCityKeydown"
              @blur="citySuggestions = []"
            >
            <ul v-show="citySuggestions.length" id="loc-city-list" class="loc-suggest" role="listbox" :aria-label="t('nd_loc_city')">
              <!-- mousedown, not click: the input keeps focus and does not blur the list away first -->
              <li
                v-for="(p, i) in citySuggestions"
                :id="`loc-city-opt-${i}`"
                :key="`${p.name}-${p.latitude}-${p.longitude}`"
                role="option"
                :aria-selected="i === cityActive"
                class="loc-suggest-opt"
                :class="{ active: i === cityActive }"
                @mousedown.prevent="choosePlace(p)"
              >
                <span>{{ p.name }}</span>
                <span class="loc-suggest-meta">{{ [p.region, p.countryCode].filter(Boolean).join(', ') }}</span>
              </li>
            </ul>
          </div>
          <div class="form-group">
            <label class="form-label" for="loc-country">{{ t('nd_loc_country') }}</label>
            <input id="loc-country" v-model="locForm.countryCode" class="form-input" maxlength="2" autocomplete="off" style="text-transform:uppercase">
          </div>
          <div class="form-group">
            <label class="form-label" for="loc-lat">{{ t('nd_loc_lat') }}</label>
            <input id="loc-lat" v-model.number="locForm.lat" class="form-input" type="number" step="0.0001" min="-90" max="90">
          </div>
          <div class="form-group">
            <label class="form-label" for="loc-lng">{{ t('nd_loc_lng') }}</label>
            <input id="loc-lng" v-model.number="locForm.lng" class="form-input" type="number" step="0.0001" min="-180" max="180">
          </div>
        </div>
        <p class="loc-note">{{ t('nd_loc_credit') }}</p>
      </div>
      <div class="modal-footer">
        <button class="btn-ghost loc-detect" :disabled="savingLocation" @click="detectLocation">{{ t('nd_loc_detect') }}</button>
        <button class="btn-ghost" @click="showLocation = false">{{ t('common_cancel') }}</button>
        <button class="btn-accent-sm" :disabled="savingLocation || !locValid" @click="saveManualLocation">{{ t('common_save') }}</button>
      </div>
    </div>
  </div>

  <!-- Transfer ownership -->
  <div v-if="showTransfer" class="modal-overlay" @click.self="showTransfer = false">
    <div class="modal" style="max-width:440px">
      <div class="modal-header">
        <div>
          <div class="modal-title">{{ t('nd_transfer_title') }}</div>
          <div class="modal-sub">{{ t('nd_transfer_sub') }}</div>
        </div>
        <button class="close-btn" @click="showTransfer = false"><UIcon name="i-lucide-x" style="width:12px;height:12px" /></button>
      </div>
      <div class="modal-body">
        <div class="form-group">
          <label class="form-label">{{ t('addnode_owner') }}</label>
          <select v-model="transferTarget" class="form-input">
            <option v-for="o in transferTargets" :key="o.value" :value="o.value">{{ o.name }}</option>
          </select>
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn-ghost" @click="showTransfer = false">{{ t('common_cancel') }}</button>
        <button class="btn-accent-sm" :disabled="transferring" @click="doTransfer">{{ t('nd_transfer_confirm') }}</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.detail-page { display: flex; flex-direction: column; }

.cfg-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }

.loc-val    { display: inline-flex; align-items: center; gap: 6px; }
.loc-credit { font-size: 9px; color: var(--muted); text-decoration: underline; text-underline-offset: 2px; }
.loc-credit:hover { color: var(--text); }
.loc-map    { position: relative; height: 190px; margin-bottom: 14px; background: var(--bg); border: 1px solid var(--border); border-radius: var(--r); cursor: crosshair; }
.loc-pin    { position: absolute; width: 10px; height: 10px; border-radius: 50%; background: var(--accent); box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 25%, transparent); transform: translate(-50%, -50%); pointer-events: none; }
.loc-note   { margin-top: 12px; font-size: 10px; line-height: 1.5; color: var(--muted); }
.loc-detect { margin-right: auto; }
.loc-city   { position: relative; }
.loc-suggest {
  position: absolute; top: 100%; left: 0; right: 0; z-index: 10; margin-top: 4px;
  max-height: 220px; overflow-y: auto; list-style: none; padding: 4px;
  background: var(--surface); border: 1px solid var(--border2); border-radius: var(--r);
  box-shadow: 0 8px 24px rgba(0,0,0,.35);
}
.loc-suggest-opt { display: flex; justify-content: space-between; gap: 10px; padding: 7px 8px; border-radius: 4px; font-size: 11px; cursor: pointer; }
.loc-suggest-opt.active,
.loc-suggest-opt:hover { background: var(--surface2); }
.loc-suggest-meta { color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

.peers-mgmt-list { display: flex; flex-direction: column; gap: 2px; }
.peers-mgmt-row { display: flex; align-items: center; gap: 10px; padding: 8px 4px; border-bottom: 1px solid var(--border); }
.peers-mgmt-row:last-child { border-bottom: none; }
.peers-mgmt-info { flex: 1; min-width: 0; }

.peers-add-row { display: flex; gap: 8px; align-items: center; }

.confirm-modal { max-width: 420px; }
.confirm-warn {
  display: flex; align-items: flex-start; gap: 10px;
  padding: 12px 14px; border-radius: var(--r);
  background: color-mix(in srgb, var(--warning) 10%, transparent);
  border: 1px solid color-mix(in srgb, var(--warning) 25%, transparent);
  color: var(--warning); font-size: 12px; line-height: 1.5;
}

.enroll-modal { max-width: 540px; }
.enroll-desc  { font-size: 12px; color: var(--muted); line-height: 1.6; }
.enroll-loading { text-align: center; padding: 24px; color: var(--muted); font-size: 12px; }

.migrate-step { margin-bottom: 14px; }
.migrate-step .cmd-block { margin-top: 6px; }
.migrate-raw {
  margin-bottom: 14px; font-size: 11px; color: var(--muted);
}
.migrate-raw summary { cursor: pointer; user-select: none; }
.migrate-warn {
  display: flex; align-items: center; gap: 6px;
  font-size: 10px; color: var(--muted);
  padding: 6px 10px; border-radius: var(--r);
  background: var(--surface2); margin-top: 4px;
}


.agent-select {
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--text);
  background: var(--bg);
  border: 1px solid var(--border2);
  border-radius: 4px;
  padding: 2px 6px;
  cursor: pointer;
}
</style>
