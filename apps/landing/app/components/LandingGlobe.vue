<script setup lang="ts">
// Hero globe: the dashboard's dotted world map (apps/web WorldDots) wrapped on a sphere.
// Land comes from a committed Natural Earth bitmap (utils/land-mask.ts), so nothing is
// fetched at runtime. Plain 2D canvas, no WebGL; colors follow the theme tokens.
import { LAND_B64, LAND_H, LAND_W } from '~/utils/land-mask'

type V3 = [number, number, number]

const canvasRef = ref<HTMLCanvasElement>()

// ── Mesh shown on the globe ────────────────────────────────────────
const NODES: [number, number][] = [
  [46.2, 6.15], [50.1, 8.68], [51.5, -0.12], [40.7, -74.0],
  [-23.5, -46.6], [1.35, 103.8], [35.7, 139.7], [-33.9, 151.2],
  [37.8, -122.4], [48.9, 2.35]
]
const ARC_PAIRS: [number, number][] = [
  [0, 1], [0, 2], [0, 9], [2, 3], [3, 8], [5, 6], [5, 7], [8, 5], [4, 8], [1, 3]
]

// ── View ───────────────────────────────────────────────────────────
const D2R = Math.PI / 180
const TILT = -0.4 // look from ~23° N, so Europe sits inside the disc rather than on its rim
const COS_T = Math.cos(TILT)
const SIN_T = Math.sin(TILT)
const START = 0.2 // longitude facing the viewer at load: Geneva
const SPEED = 0.06 // rad/s
const FRAME_MS = 33
const DOT_STEP = 1.6 // degrees between dots, same density on every latitude
const ARC_STEPS = 64

// ── Geometry, computed once ────────────────────────────────────────
const landBits = Uint8Array.from(atob(LAND_B64), c => c.charCodeAt(0))
function isLand(lat: number, lng: number) {
  const x = ((Math.floor((lng + 180) / 360 * LAND_W) % LAND_W) + LAND_W) % LAND_W
  const y = Math.min(LAND_H - 1, Math.max(0, Math.floor((90 - lat) / 180 * LAND_H)))
  const i = y * LAND_W + x
  return ((landBits[i >> 3]! >> (7 - (i & 7))) & 1) === 1
}

function to3D(lat: number, lng: number): V3 {
  const c = Math.cos(lat * D2R)
  return [c * Math.sin(lng * D2R), Math.sin(lat * D2R), c * Math.cos(lng * D2R)]
}

function slerp(a: V3, b: V3, t: number): V3 {
  const dot = Math.min(1, Math.max(-1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))
  const o = Math.acos(dot)
  if (o < 1e-4) return a
  const s = Math.sin(o)
  const k1 = Math.sin((1 - t) * o) / s
  const k2 = Math.sin(t * o) / s
  return [k1 * a[0] + k2 * b[0], k1 * a[1] + k2 * b[1], k1 * a[2] + k2 * b[2]]
}

const LAND_DOTS: V3[] = []
const SEA_DOTS: V3[] = []
for (let lat = -84; lat <= 84; lat += DOT_STEP) {
  const n = Math.max(1, Math.round(360 * Math.cos(lat * D2R) / DOT_STEP))
  for (let k = 0; k < n; k++) {
    const lng = -180 + k * 360 / n
    if (isLand(lat, lng)) LAND_DOTS.push(to3D(lat, lng))
    else if ((k + Math.round(lat / DOT_STEP)) % 4 === 0) SEA_DOTS.push(to3D(lat, lng))
  }
}

const NODES_3D = NODES.map(([lat, lng]) => to3D(lat, lng))
// Arcs lifted off the surface so they read as links, not as borders.
const ARCS_3D: V3[][] = ARC_PAIRS.map(([i, j]) => Array.from({ length: ARC_STEPS }, (_, k) => {
  const t = k / (ARC_STEPS - 1)
  const p = slerp(NODES_3D[i]!, NODES_3D[j]!, t)
  const lift = 1 + 0.16 * Math.sin(Math.PI * t)
  return [p[0] * lift, p[1] * lift, p[2] * lift] as V3
}))

function toView(w: V3, rot: number): V3 {
  const c = Math.cos(rot), s = Math.sin(rot)
  const x = w[0] * c - w[2] * s
  const z1 = w[0] * s + w[2] * c
  return [x, w[1] * COS_T + z1 * SIN_T, -w[1] * SIN_T + z1 * COS_T]
}

// Light from the upper left, a little in front.
const shade = (v: V3) => Math.max(0, Math.min(1, -0.45 * v[0] + 0.35 * v[1] + 0.82 * v[2]))

// ── Theme colors, re-read when the theme class changes ─────────────
const colors = { text: '', muted: '', accent: '', accent2: '', border2: '' }
function readColors() {
  const cs = getComputedStyle(document.documentElement)
  for (const k of Object.keys(colors) as (keyof typeof colors)[]) colors[k] = cs.getPropertyValue(`--${k}`).trim()
}

// ── Drawing ────────────────────────────────────────────────────────
function draw(time: number) {
  const canvas = canvasRef.value
  if (!canvas || !canvas.clientWidth) return
  const dpr = Math.min(2, window.devicePixelRatio || 1)
  const S = Math.round(canvas.clientWidth * dpr)
  if (canvas.width !== S) {
    canvas.width = S
    canvas.height = S
  }
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const u = S / 460 // drawing unit: sizes below were tuned on a 460 px globe
  const R = S * 0.43
  const c = S / 2
  const rot = START + time * SPEED
  const px = (v: V3) => c + v[0] * R
  const py = (v: V3) => c - v[1] * R

  ctx.clearRect(0, 0, S, S)
  ctx.globalAlpha = 1
  ctx.strokeStyle = colors.border2
  ctx.lineWidth = u
  ctx.beginPath()
  ctx.arc(c, c, R, 0, Math.PI * 2)
  ctx.stroke()

  ctx.fillStyle = colors.muted
  for (const w of SEA_DOTS) {
    const v = toView(w, rot)
    if (v[2] < 0) continue
    ctx.globalAlpha = 0.04 + 0.18 * v[2]
    ctx.fillRect(px(v) - 0.6 * u, py(v) - 0.6 * u, 1.2 * u, 1.2 * u)
  }

  ctx.fillStyle = colors.text
  for (const w of LAND_DOTS) {
    const v = toView(w, rot)
    if (v[2] < 0) continue
    ctx.globalAlpha = 0.18 + 0.72 * shade(v)
    ctx.beginPath()
    ctx.arc(px(v), py(v), (0.75 + 0.75 * v[2]) * u, 0, Math.PI * 2)
    ctx.fill()
  }

  // Links, each with one packet travelling along it.
  ARCS_3D.forEach((pts, a) => {
    const V = pts.map(p => toView(p, rot))
    ctx.globalAlpha = 0.55
    ctx.strokeStyle = colors.accent2
    ctx.lineWidth = u
    ctx.beginPath()
    let pen = false
    for (const v of V) {
      if (v[2] < 0) {
        pen = false
        continue
      }
      if (pen) ctx.lineTo(px(v), py(v))
      else ctx.moveTo(px(v), py(v))
      pen = true
    }
    ctx.stroke()

    const v = V[Math.floor(((time * 0.28 + a * 0.37) % 1) * (ARC_STEPS - 1))]!
    if (v[2] >= 0) {
      ctx.globalAlpha = 1
      ctx.fillStyle = colors.accent2
      ctx.beginPath()
      ctx.arc(px(v), py(v), 2.2 * u, 0, Math.PI * 2)
      ctx.fill()
    }
  })

  // Nodes, with a ring that pulses outwards.
  NODES_3D.forEach((n, i) => {
    const v = toView(n, rot)
    if (v[2] < 0.02) return
    const phase = (time / 2.4 + i * 0.25) % 1
    ctx.globalAlpha = (1 - phase) * 0.6
    ctx.strokeStyle = colors.accent
    ctx.lineWidth = u
    ctx.beginPath()
    ctx.arc(px(v), py(v), (3 + phase * 11) * u, 0, Math.PI * 2)
    ctx.stroke()
    ctx.globalAlpha = 1
    ctx.fillStyle = colors.accent
    ctx.beginPath()
    ctx.arc(px(v), py(v), 3 * u, 0, Math.PI * 2)
    ctx.fill()
  })
  ctx.globalAlpha = 1
}

// ── Loop: runs only while visible and motion is allowed ────────────
let raf = 0
let last = 0
let visible = true
let reduce: MediaQueryList | undefined
let themeObs: MutationObserver | undefined
let viewObs: IntersectionObserver | undefined

function loop(t: number) {
  raf = 0
  if (t - last >= FRAME_MS) {
    last = t
    draw(t / 1000)
  }
  schedule()
}
function schedule() {
  if (!raf && visible && !reduce?.matches) raf = requestAnimationFrame(loop)
}
function still() {
  draw(last / 1000)
}

onMounted(() => {
  readColors()
  reduce = window.matchMedia('(prefers-reduced-motion: reduce)')
  reduce.addEventListener('change', schedule)
  themeObs = new MutationObserver(() => {
    readColors()
    still()
  })
  themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
  viewObs = new IntersectionObserver(([e]) => {
    visible = !!e?.isIntersecting
    schedule()
  })
  if (canvasRef.value) viewObs.observe(canvasRef.value)
  window.addEventListener('resize', still)
  still()
  schedule()
})

onUnmounted(() => {
  cancelAnimationFrame(raf)
  reduce?.removeEventListener('change', schedule)
  themeObs?.disconnect()
  viewObs?.disconnect()
  window.removeEventListener('resize', still)
})
</script>

<template>
  <div class="l-globe-wrap">
    <canvas
      ref="canvasRef"
      class="l-globe-canvas"
      aria-hidden="true"
    />
  </div>
</template>
