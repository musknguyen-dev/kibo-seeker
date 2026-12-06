import * as THREE from 'three'

// Procedural textures for the gacha packs: a studio "glare" matcap that makes the foil read as glossy,
// and the soft light behind a pack being opened (a halo and tapered rays). All generated in code
// (DataTexture), so they work the same on native (expo-gl) and the web.

function dataTex(S: number, fill: (u: number, v: number, out: number[]) => void, linear = true) {
  const data = new Uint8Array(S * S * 4)
  const o = [0, 0, 0, 0]
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      fill(((x + 0.5) / S) * 2 - 1, ((y + 0.5) / S) * 2 - 1, o)
      const i = (y * S + x) * 4
      data[i] = Math.min(255, Math.round(o[0] * 255))
      data[i + 1] = Math.min(255, Math.round(o[1] * 255))
      data[i + 2] = Math.min(255, Math.round(o[2] * 255))
      data[i + 3] = Math.min(255, Math.round(o[3] * 255))
    }
  const t = new THREE.DataTexture(data, S, S, THREE.RGBAFormat)
  t.needsUpdate = true
  if (linear) {
    t.magFilter = THREE.LinearFilter
    t.minFilter = THREE.LinearFilter
  }
  return t
}

const soft = (d: number, w: number) => Math.exp(-(d * d) / (w * w))
const box = (x: number, y: number, cx: number, cy: number, w: number, h: number, edge: number) => {
  // a rounded softbox: ~1 inside, smooth falloff outside
  const dx = Math.max(0, Math.abs(x - cx) - w)
  const dy = Math.max(0, Math.abs(y - cy) - h)
  return soft(Math.hypot(dx, dy), edge)
}

let glare: THREE.DataTexture | null = null
/**
 * Additive matcap for the foil: black everywhere except the reflections of a little photo studio
 * (a big key softbox up-left, a tall strip light on the right, a floor bounce and a bright rim).
 * Layered on top of the printed foil with additive blending, so highlights go brighter than the print.
 */
export function glareMatcap() {
  if (glare) return glare
  glare = dataTex(128, (u, v, o) => {
    const r2 = u * u + v * v
    if (r2 > 1) { o[0] = o[1] = o[2] = 0; o[3] = 1; return }
    const nz = Math.sqrt(1 - r2)
    const key = box(u, v, -0.42, 0.46, 0.2, 0.14, 0.13) * 0.6
    const strip = box(u, v, 0.62, 0.18, 0.05, 0.42, 0.07) * 0.5
    const fill = box(u, v, 0.1, -0.62, 0.36, 0.06, 0.12) * 0.15
    const spot = soft(Math.hypot(u + 0.2, v - 0.25), 0.08) * 0.45
    const rim = Math.pow(1 - nz, 3.2) * 0.4
    const k = key + strip + fill + spot + rim
    o[0] = k
    o[1] = k * 0.98
    o[2] = k * 0.94
    o[3] = 1
  })
  return glare
}

let halo: THREE.DataTexture | null = null
/** Soft round glow (white, alpha falls off smoothly; tint it with the material colour). */
export function haloTexture() {
  if (halo) return halo
  halo = dataTex(64, (u, v, o) => {
    const d = Math.hypot(u, v)
    const a = Math.max(0, 1 - d)
    o[0] = o[1] = o[2] = 1
    o[3] = Math.pow(a, 2.4) * 0.9 + Math.pow(a, 8) * 0.6
  })
  return halo
}

let rays: THREE.DataTexture | null = null
/** Thin tapered light rays fanning out from the centre, fading in and out along their length. */
export function raysTexture() {
  if (rays) return rays
  const N = 16
  const widths = Array.from({ length: N }, (_, i) => 0.05 + 0.05 * (0.5 + 0.5 * Math.sin(i * 2.7)))
  const lens = Array.from({ length: N }, (_, i) => 0.7 + 0.3 * (0.5 + 0.5 * Math.cos(i * 1.9)))
  const centres = Array.from({ length: N }, (_, i) => (i / N) * Math.PI * 2 + Math.sin(i * 5.3) * 0.12)
  const gain = Array.from({ length: N }, (_, i) => 0.55 + 0.45 * Math.sin(i * 3.1) ** 2)
  const step = (Math.PI * 2) / N
  // 160 px is plenty for a soft glow; only the nearest two rays are evaluated per pixel (cheap on the JS thread)
  rays = dataTex(160, (u, v, o) => {
    const r = Math.hypot(u, v)
    o[0] = o[1] = o[2] = 1
    if (r < 0.08 || r > 1) { o[3] = 0; return }
    let a = Math.atan2(v, u)
    if (a < 0) a += Math.PI * 2
    const base = Math.floor(a / step)
    let k = 0
    for (const i of [base % N, (base + 1) % N]) {
      let d = Math.abs(a - centres[i])
      d = Math.min(d, Math.PI * 2 - d)
      const w = widths[i] * (1 - r * 0.5)
      const along = THREE.MathUtils.smoothstep(r, 0.08, 0.25) * (1 - THREE.MathUtils.smoothstep(r, lens[i] * 0.55, lens[i]))
      k = Math.max(k, soft(d, w) * along * gain[i])
    }
    o[3] = k
  })
  return rays
}

/** An additive, untoned material for glows. */
export function glowMaterial(map: THREE.Texture, color: string) {
  const m = new THREE.MeshBasicMaterial({ map, color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })
  m.toneMapped = false
  return m
}
