// Projection of <WorldDots>: Web Mercator over the bounds the dots were generated
// with, drawn in a 126×60 viewBox with preserveAspectRatio="xMidYMid meet" — so
// the map is centered inside its box with blank margins on two sides.
const LAT_MIN = -56, LAT_MAX = 71
const LNG_MIN = -179, LNG_MAX = 179
const VB_W = 126, VB_H = 60

function mercY(lat: number) {
  return Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360))
}
const M_Y_MAX   = mercY(LAT_MAX)
const M_Y_RANGE = M_Y_MAX - mercY(LAT_MIN)

// Where the drawn map sits inside a box of the given size.
function fit(boxW: number, boxH: number) {
  const scale = Math.min(boxW / VB_W, boxH / VB_H)
  return { scale, xOff: (boxW - VB_W * scale) / 2, yOff: (boxH - VB_H * scale) / 2 }
}

/** lat/lng → pixel inside a box of boxW × boxH holding <WorldDots>. */
export function mapProject(lat: number, lng: number, boxW: number, boxH: number): { x: number; y: number } {
  const { scale, xOff, yOff } = fit(boxW, boxH)
  return {
    x: xOff + (lng - LNG_MIN) / (LNG_MAX - LNG_MIN) * VB_W * scale,
    y: yOff + (M_Y_MAX - mercY(lat)) / M_Y_RANGE * VB_H * scale,
  }
}

/** Pixel inside the box → lat/lng, clamped to the drawn bounds. */
export function mapUnproject(x: number, y: number, boxW: number, boxH: number): { lat: number; lng: number } {
  const { scale, xOff, yOff } = fit(boxW, boxH)
  const u = Math.min(1, Math.max(0, (x - xOff) / (VB_W * scale)))
  const v = Math.min(1, Math.max(0, (y - yOff) / (VB_H * scale)))
  const my = M_Y_MAX - v * M_Y_RANGE
  return {
    lat: (2 * Math.atan(Math.exp(my)) - Math.PI / 2) * 180 / Math.PI,
    lng: LNG_MIN + u * (LNG_MAX - LNG_MIN),
  }
}
