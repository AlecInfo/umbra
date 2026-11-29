<script setup lang="ts">
// Contour lines between two sections: a strip of terrain, green to violet, fading into
// the page above and below. Each `seed` gives a different relief. Drawn once on a 2D
// canvas (no animation), redrawn only on resize or theme change. Decorative.
const props = defineProps<{ seed: number }>()
const canvasRef = ref<HTMLCanvasElement>()

const LEVELS = 11
const CELL = 6 // px between samples
const SCALE = 0.0032 // noise frequency per px

// Gradient noise (Perlin), seeded so each strip is stable from one visit to the next.
function makeNoise(seed: number) {
  let s = seed
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647
  const perm = new Uint8Array(512)
  const grad: [number, number][] = []
  for (let i = 0; i < 256; i++) {
    perm[i] = i
    const a = rnd() * Math.PI * 2
    grad.push([Math.cos(a), Math.sin(a)])
  }
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    const t = perm[i]!
    perm[i] = perm[j]!
    perm[j] = t
  }
  for (let i = 0; i < 256; i++) perm[i + 256] = perm[i]!
  const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)
  const dot = (h: number, x: number, y: number) => {
    const g = grad[h & 255]!
    return g[0] * x + g[1] * y
  }
  return (x: number, y: number) => {
    const X = Math.floor(x), Y = Math.floor(y), xf = x - X, yf = y - Y
    const u = fade(xf), v = fade(yf)
    const aa = perm[perm[X & 255]! + (Y & 255)]!, ab = perm[perm[X & 255]! + ((Y + 1) & 255)]!
    const ba = perm[perm[(X + 1) & 255]! + (Y & 255)]!, bb = perm[perm[(X + 1) & 255]! + ((Y + 1) & 255)]!
    const x1 = dot(aa, xf, yf) + u * (dot(ba, xf - 1, yf) - dot(aa, xf, yf))
    const x2 = dot(ab, xf, yf - 1) + u * (dot(bb, xf - 1, yf - 1) - dot(ab, xf, yf - 1))
    return x1 + v * (x2 - x1)
  }
}

function parseRgb(color: string): [number, number, number] {
  const m = color.match(/#([0-9a-f]{6})/i)
  if (m) return [0, 2, 4].map(i => parseInt(m[1]!.slice(i, i + 2), 16)) as [number, number, number]
  const n = color.match(/\d+(\.\d+)?/g)?.map(Number) ?? [0, 0, 0]
  return [n[0] ?? 0, n[1] ?? 0, n[2] ?? 0]
}

function draw() {
  const cv = canvasRef.value
  if (!cv || !cv.clientWidth) return
  const dpr = Math.min(2, window.devicePixelRatio || 1)
  const W = Math.round(cv.clientWidth * dpr), H = Math.round(cv.clientHeight * dpr)
  cv.width = W
  cv.height = H
  const ctx = cv.getContext('2d')
  if (!ctx) return

  const cs = getComputedStyle(document.documentElement)
  const a = parseRgb(cs.getPropertyValue('--accent').trim())
  const b = parseRgb(cs.getPropertyValue('--accent2').trim())
  const color = (t: number) => `rgb(${a.map((c, i) => Math.round(c + (b[i]! - c) * t)).join(',')})`

  const noise = makeNoise(props.seed)
  const step = CELL * dpr
  const sc = SCALE / dpr
  const cols = Math.ceil(W / step) + 1, rows = Math.ceil(H / step) + 1
  const field = new Float32Array(cols * rows)
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const x = i * step * sc, y = j * step * sc * 1.6
      field[j * cols + i] = noise(x, y) + 0.5 * noise(x * 2.3 + 9, y * 1.4 + 3)
    }
  }

  // Marching squares, one path per level; colour runs from green to violet.
  ctx.lineWidth = dpr
  ctx.globalAlpha = 0.5
  for (let L = 0; L < LEVELS; L++) {
    const th = -0.55 + L * 0.1
    ctx.strokeStyle = color(L / (LEVELS - 1))
    ctx.beginPath()
    for (let j = 0; j < rows - 1; j++) {
      for (let i = 0; i < cols - 1; i++) {
        const v0 = field[j * cols + i]!, v1 = field[j * cols + i + 1]!
        const v2 = field[(j + 1) * cols + i + 1]!, v3 = field[(j + 1) * cols + i]!
        const x = i * step, y = j * step
        const pts: [number, number][] = []
        const edge = (p: number, q: number, x1: number, y1: number, x2: number, y2: number) => {
          const t = (th - p) / (q - p)
          pts.push([x1 + (x2 - x1) * t, y1 + (y2 - y1) * t])
        }
        if ((v0 > th) !== (v1 > th)) edge(v0, v1, x, y, x + step, y)
        if ((v1 > th) !== (v2 > th)) edge(v1, v2, x + step, y, x + step, y + step)
        if ((v2 > th) !== (v3 > th)) edge(v2, v3, x + step, y + step, x, y + step)
        if ((v3 > th) !== (v0 > th)) edge(v3, v0, x, y + step, x, y)
        for (let k = 0; k + 1 < pts.length; k += 2) {
          ctx.moveTo(pts[k]![0], pts[k]![1])
          ctx.lineTo(pts[k + 1]![0], pts[k + 1]![1])
        }
      }
    }
    ctx.stroke()
  }
}

let themeObs: MutationObserver | undefined
let width = 0
function onResize() {
  const w = canvasRef.value?.clientWidth ?? 0
  if (w !== width) {
    width = w
    draw()
  }
}

onMounted(() => {
  width = canvasRef.value?.clientWidth ?? 0
  draw()
  window.addEventListener('resize', onResize)
  themeObs = new MutationObserver(draw)
  themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
})
onUnmounted(() => {
  window.removeEventListener('resize', onResize)
  themeObs?.disconnect()
})
</script>

<template>
  <div
    class="l-contours"
    aria-hidden="true"
  >
    <canvas ref="canvasRef" />
  </div>
</template>
