<script setup lang="ts">
// Hero backdrop: the dashboard's dotted world map (apps/web WorldDots) wrapped on a
// sphere. It is decoration, so it stays quiet: muted dots, faint links, no pulses, a
// spin slow enough not to pull the eye. One moment of motion: on load the links draw
// themselves one after the other, then the globe goes back to being scenery.
// Land comes from a committed Natural Earth bitmap (utils/land-mask.ts), nothing is
// fetched at runtime. Plain 2D canvas.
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
const SPEED = 0.03 // rad/s: about one turn every 3.5 minutes
const FRAME_MS = 50 // 20 fps is plenty at this speed…
const INTRO_FRAME_MS = 16 // …but not for the links drawing in
const INTRO_DELAY = 0.9 // s before the first link starts
const INTRO_STAGGER = 0.16 // s between links
const INTRO_DRAW = 1.1 // s for one link to draw
const INTRO_END = INTRO_DELAY + INTRO_STAGGER * 10 + INTRO_DRAW
const DOT_STEP = 1.1 // degrees between dots, same density on every latitude
const RADIUS = 0.43 // of the canvas side
const SHADES = 6 // land dots are batched into this many alpha levels, one fill each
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
    else if ((k + Math.round(lat / DOT_STEP)) % 6 === 0) SEA_DOTS.push(to3D(lat, lng))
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

function toView(w: V3, r: number): V3 {
  const c = Math.cos(r), s = Math.sin(r)
  const x = w[0] * c - w[2] * s
  const z1 = w[0] * s + w[2] * c
  return [x, w[1] * COS_T + z1 * SIN_T, -w[1] * SIN_T + z1 * COS_T]
}

// Light from the upper left, a little in front.
const shade = (v: V3) => Math.max(0, Math.min(1, -0.45 * v[0] + 0.35 * v[1] + 0.82 * v[2]))

// ── Theme colors, re-read when the theme class changes ─────────────
const colors = { text: '', accent: '', accent2: '' }
function readColors() {
  const cs = getComputedStyle(document.documentElement)
  for (const k of Object.keys(colors) as (keyof typeof colors)[]) colors[k] = cs.getPropertyValue(`--${k}`).trim()
}

// ── Drawing ────────────────────────────────────────────────────────
const easeOut = (x: number) => 1 - Math.pow(1 - x, 3)
// How much of link `a` is drawn, `t` seconds after mount.
const linkProgress = (a: number, t: number) =>
  easeOut(Math.max(0, Math.min(1, (t - INTRO_DELAY - a * INTRO_STAGGER) / INTRO_DRAW)))

function draw(rot: number, t = INTRO_END) {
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
  const R = S * RADIUS
  const c = S / 2
  const px = (v: V3) => c + v[0] * R
  const py = (v: V3) => c - v[1] * R

  ctx.clearRect(0, 0, S, S)

  // A few sea dots, only to give the sphere its outline.
  const sea = new Path2D()
  for (const w of SEA_DOTS) {
    const v = toView(w, rot)
    if (v[2] < 0) continue
    sea.rect(px(v) - 0.5 * u, py(v) - 0.5 * u, u, u)
  }
  ctx.fillStyle = colors.text
  ctx.globalAlpha = 0.06
  ctx.fill(sea)

  // Land, one path per alpha level.
  const paths = Array.from({ length: SHADES }, () => new Path2D())
  for (const w of LAND_DOTS) {
    const v = toView(w, rot)
    if (v[2] < 0) continue
    const x = px(v), y = py(v), r = (0.5 + 0.5 * v[2]) * u
    const p = paths[Math.min(SHADES - 1, Math.floor(shade(v) * SHADES))]!
    p.moveTo(x + r, y)
    p.arc(x, y, r, 0, Math.PI * 2)
  }
  paths.forEach((p, i) => {
    ctx.globalAlpha = 0.08 + 0.42 * (i + 0.5) / SHADES
    ctx.fill(p)
  })

  // Links: faint once drawn; while drawing in, a brighter head leads each one.
  ctx.lineWidth = u
  ARCS_3D.forEach((pts, a) => {
    const p = linkProgress(a, t)
    if (p <= 0) return
    const last = Math.max(1, Math.round(p * (pts.length - 1)))
    ctx.strokeStyle = colors.accent2
    ctx.globalAlpha = 0.3
    ctx.beginPath()
    let pen = false
    for (let k = 0; k <= last; k++) {
      const v = toView(pts[k]!, rot)
      if (v[2] < 0) {
        pen = false
        continue
      }
      if (pen) ctx.lineTo(px(v), py(v))
      else ctx.moveTo(px(v), py(v))
      pen = true
    }
    ctx.stroke()
    const head = toView(pts[last]!, rot)
    if (p < 1 && head[2] >= 0) {
      ctx.fillStyle = colors.accent2
      ctx.globalAlpha = 0.9
      ctx.beginPath()
      ctx.arc(px(head), py(head), 2.2 * u, 0, Math.PI * 2)
      ctx.fill()
    }
  })

  // Nodes light up as the first link reaches them.
  ctx.fillStyle = colors.accent
  NODES_3D.forEach((n, i) => {
    const v = toView(n, rot)
    if (v[2] < 0.02) return
    const firstLink = ARC_PAIRS.findIndex(([a, b]) => a === i || b === i)
    const on = linkProgress(Math.max(0, firstLink), t)
    if (on <= 0) return
    ctx.globalAlpha = 0.7 * on
    ctx.beginPath()
    ctx.arc(px(v), py(v), 2 * u, 0, Math.PI * 2)
    ctx.fill()
  })
  ctx.globalAlpha = 1
}

// ── Loop: only while on screen, never under reduced motion ─────────
let raf = 0
let lastDraw = 0
let t0 = 0
let visible = true
let reduce: MediaQueryList | undefined
let themeObs: MutationObserver | undefined
let viewObs: IntersectionObserver | undefined

const rotAt = (t: number) => START + (t - t0) / 1000 * SPEED

const since = (t: number) => (t - t0) / 1000

function loop(t: number) {
  raf = 0
  const intro = since(t) < INTRO_END
  if (t - lastDraw >= (intro ? INTRO_FRAME_MS : FRAME_MS)) {
    lastDraw = t
    draw(rotAt(t), since(t))
  }
  schedule()
}
function schedule() {
  if (!raf && visible && !reduce?.matches) raf = requestAnimationFrame(loop)
}
// Reduced motion: no spin and no intro, the links are simply there.
function still() {
  const t = lastDraw || t0
  draw(rotAt(t), reduce?.matches ? INTRO_END : since(t))
}

onMounted(() => {
  t0 = performance.now()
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
  <div
    class="l-globe-wrap"
    aria-hidden="true"
  >
    <canvas
      ref="canvasRef"
      class="l-globe-canvas"
    />
  </div>
</template>
