import * as THREE from 'three'

/**
 * Kibo's wardrobe, built procedurally in three.js: no model files, a few thousand triangles per piece.
 * Every piece lives in Kibo's BODY group space, so it bounces, squashes and turns with the body.
 *
 * Fit reference (measured from the body mesh; fur adds ~0.05 outward):
 *   head top y 2.44, head ≈ ellipsoid centre (0, 1.95, 0) radii (0.62, 0.49, 0.60)
 *   face oval centre (0, 1.86, ~0.67), half size 0.34 × 0.265; eyes at x ±0.133, y 1.886
 *   neck (narrowest, under the face) y ≈ 1.6: half-width 0.66, front 0.59, back 0.56
 *   belly widest y 1.1: half-width 0.80, front 0.68, back 0.64; arm pivots (±0.66, 1.5, 0.06)
 *
 * Materials are matcaps generated in code (gold, pearl, velvet, silk…): they look rich without any lights
 * and cost the same as an unlit material.
 */

export type OutfitSlot = 'head' | 'face' | 'neck' | 'back'
export type Outfit = Partial<Record<OutfitSlot, string>>
export type Piece = { group: THREE.Group; tick?: (t: number) => void; dispose: () => void }

// ---------------------------------------------------------------------------------------------- matcaps

type Mc = { base: string; shadow: string; spec?: string; specPow?: number; specK?: number; rim?: string; rimK?: number; metal?: number; sheen?: number }
const MC: Record<string, Mc> = {
  gold: { base: '#f0c25a', shadow: '#6b3f0c', spec: '#fffbe6', specPow: 60, specK: 1.1, rim: '#ffe7a3', rimK: 0.5, metal: 1 },
  roseGold: { base: '#f2b49a', shadow: '#7a3f33', spec: '#fff4ee', specPow: 55, specK: 1, rim: '#ffd9c9', rimK: 0.4, metal: 0.8 },
  silver: { base: '#dfe3ee', shadow: '#4a4f63', spec: '#ffffff', specPow: 70, specK: 1.1, rim: '#ffffff', rimK: 0.4, metal: 1 },
  pearl: { base: '#f7f1ea', shadow: '#a99aa8', spec: '#ffffff', specPow: 40, specK: 0.9, rim: '#c9d8ff', rimK: 0.75, sheen: 0.4 },
  diamond: { base: '#eaf6ff', shadow: '#6c86b8', spec: '#ffffff', specPow: 90, specK: 1.6, rim: '#ffe3fb', rimK: 0.9, metal: 0.6 },
  ruby: { base: '#e2244a', shadow: '#4a0313', spec: '#ffe0e6', specPow: 80, specK: 1.3, rim: '#ff8fa6', rimK: 0.5 },
  sapphire: { base: '#3b62f0', shadow: '#0b1450', spec: '#e6edff', specPow: 80, specK: 1.3, rim: '#93b0ff', rimK: 0.5 },
  emerald: { base: '#1fbf7a', shadow: '#023d24', spec: '#e3fff2', specPow: 80, specK: 1.2, rim: '#8cf5c6', rimK: 0.5 },
  velvetRed: { base: '#b3122e', shadow: '#33020c', spec: '#ff7d93', specPow: 6, specK: 0.18, rim: '#ff6f8a', rimK: 0.85, sheen: 1 },
  velvetNavy: { base: '#25307a', shadow: '#070b2a', spec: '#8f9cff', specPow: 6, specK: 0.15, rim: '#7f8cff', rimK: 0.8, sheen: 1 },
  silkBlack: { base: '#2a2733', shadow: '#050407', spec: '#cfd3ff', specPow: 36, specK: 0.75, rim: '#6d6a8a', rimK: 0.5 },
  satinRose: { base: '#ff9ec0', shadow: '#a8406a', spec: '#fff1f6', specPow: 30, specK: 0.8, rim: '#ffd0df', rimK: 0.5, sheen: 0.5 },
  satinWine: { base: '#7c1736', shadow: '#22030d', spec: '#ff9ab8', specPow: 30, specK: 0.6, rim: '#d65c82', rimK: 0.5 },
  knitLilac: { base: '#c9b8f7', shadow: '#6a58a8', spec: '#ffffff', specPow: 8, specK: 0.12, rim: '#e9e0ff', rimK: 0.35 },
  knitCream: { base: '#fbf3e6', shadow: '#a69580', spec: '#ffffff', specPow: 8, specK: 0.1, rim: '#ffffff', rimK: 0.3 },
  leather: { base: '#b9773f', shadow: '#3f210b', spec: '#ffe2c4', specPow: 22, specK: 0.35, rim: '#e7b583', rimK: 0.35 },
  leatherDark: { base: '#7a4724', shadow: '#241105', spec: '#ffd6b0', specPow: 22, specK: 0.3, rim: '#c88c5c', rimK: 0.3 },
  feather: { base: '#fffdf8', shadow: '#b9b2c9', spec: '#ffffff', specPow: 12, specK: 0.25, rim: '#fff3c9', rimK: 0.6, sheen: 0.4 },
  fairy: { base: '#cfe9ff', shadow: '#8f8fd6', spec: '#ffffff', specPow: 30, specK: 0.8, rim: '#ffc6f2', rimK: 1, sheen: 0.6 },
  ermine: { base: '#ffffff', shadow: '#bdb6c6', spec: '#ffffff', specPow: 6, specK: 0.1, rim: '#ffffff', rimK: 0.3 },
  petalPink: { base: '#ffb3c9', shadow: '#c2557a', spec: '#ffffff', specPow: 14, specK: 0.3, rim: '#ffe6ee', rimK: 0.4 },
  petalPeach: { base: '#ffd0a3', shadow: '#c7764a', spec: '#ffffff', specPow: 14, specK: 0.3, rim: '#fff0e0', rimK: 0.4 },
  petalLilac: { base: '#d8c2ff', shadow: '#7c5fc4', spec: '#ffffff', specPow: 14, specK: 0.3, rim: '#f1e9ff', rimK: 0.4 },
  petalWhite: { base: '#fffaf2', shadow: '#c7b9a6', spec: '#ffffff', specPow: 14, specK: 0.3, rim: '#ffffff', rimK: 0.4 },
  pollen: { base: '#ffd23f', shadow: '#a86b00', spec: '#fff7cf', specPow: 20, specK: 0.4, rim: '#fff0a8', rimK: 0.3 },
  leaf: { base: '#7fcf7a', shadow: '#22602a', spec: '#eaffde', specPow: 18, specK: 0.3, rim: '#c4f5b8', rimK: 0.3 },
  heartPink: { base: '#ff5c9a', shadow: '#7a0f3c', spec: '#fff0f6', specPow: 50, specK: 1, rim: '#ffb3d1', rimK: 0.5 },
  dragon: { base: '#7a4cf0', shadow: '#1a0b4a', spec: '#d6fff4', specPow: 40, specK: 0.9, rim: '#4fffd0', rimK: 1, sheen: 0.7 },
  dragonBone: { base: '#3a2b5e', shadow: '#0c0618', spec: '#c9b8ff', specPow: 30, specK: 0.6, rim: '#8f7bff', rimK: 0.5 },
  crystal: { base: '#bfe6ff', shadow: '#4a5fd0', spec: '#ffffff', specPow: 90, specK: 1.6, rim: '#ffb8f5', rimK: 1, metal: 0.5 },
  rocketRed: { base: '#ff4d5e', shadow: '#5e0612', spec: '#fff0f2', specPow: 60, specK: 1.1, rim: '#ffb0b8', rimK: 0.5 },
  ribbonBlue: { base: '#2f6bff', shadow: '#081a5a', spec: '#dfe8ff', specPow: 30, specK: 0.6, rim: '#93b4ff', rimK: 0.5, sheen: 0.5 },
  foil: { base: '#ffffff', shadow: '#9ea4b8', spec: '#ffffff', specPow: 30, specK: 0.85, rim: '#ffffff', rimK: 0.55, metal: 0.2 },
  flame: { base: '#ffb23a', shadow: '#ff4d1a', spec: '#fff7c2', specPow: 8, specK: 0.8, rim: '#fff2a8', rimK: 1 },
}

const hex = (h: string) => new THREE.Color(h)
function makeMatcap(m: Mc, S = 96): THREE.DataTexture {
  const data = new Uint8Array(S * S * 4)
  const base = hex(m.base)
  const shadow = hex(m.shadow)
  const spec = hex(m.spec ?? '#ffffff')
  const rim = hex(m.rim ?? '#ffffff')
  const L = new THREE.Vector3(-0.45, 0.68, 0.6).normalize()
  const L2 = new THREE.Vector3(0.55, -0.35, 0.75).normalize()
  const H = L.clone().add(new THREE.Vector3(0, 0, 1)).normalize()
  const H2 = L2.clone().add(new THREE.Vector3(0, 0, 1)).normalize()
  const n = new THREE.Vector3()
  const c = new THREE.Color()
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      let u = ((x + 0.5) / S) * 2 - 1
      let v = ((y + 0.5) / S) * 2 - 1 // DataTexture row 0 is the bottom (v = -1)
      const r2 = u * u + v * v
      if (r2 > 0.999) {
        const k = 0.9995 / Math.sqrt(r2)
        u *= k
        v *= k
      }
      n.set(u, v, Math.sqrt(Math.max(0, 1 - u * u - v * v)))
      const diff = Math.max(0, n.dot(L))
      const wrap = diff * 0.78 + 0.22
      c.copy(shadow).lerp(base, Math.min(1, wrap))
      if (m.metal) {
        // a soft "horizon" reflection band, which is what makes metal read as metal
        const k = m.metal
        const sky = THREE.MathUtils.smoothstep(n.y, -0.25, 0.7)
        c.multiplyScalar(1 - k * 0.32 + k * 0.48 * sky)
        const band = Math.exp(-((n.y + 0.12) * (n.y + 0.12)) / 0.008)
        c.multiplyScalar(1 - k * 0.38 * band)
      }
      if (m.sheen) {
        // velvet / satin: brighter at grazing angles
        const g = Math.pow(1 - n.z, 1.6) * m.sheen * 0.55
        c.lerp(rim, Math.min(1, g))
      }
      const s1 = Math.pow(Math.max(0, n.dot(H)), m.specPow ?? 30) * (m.specK ?? 0.6)
      const s2 = Math.pow(Math.max(0, n.dot(H2)), (m.specPow ?? 30) * 0.6) * (m.specK ?? 0.6) * 0.3
      c.r += spec.r * (s1 + s2)
      c.g += spec.g * (s1 + s2)
      c.b += spec.b * (s1 + s2)
      const rr = Math.pow(1 - n.z, 3) * (m.rimK ?? 0.3)
      c.r += rim.r * rr * 0.6
      c.g += rim.g * rr * 0.6
      c.b += rim.b * rr * 0.6
      const i = (y * S + x) * 4
      data[i] = Math.min(255, Math.round(c.r * 255))
      data[i + 1] = Math.min(255, Math.round(c.g * 255))
      data[i + 2] = Math.min(255, Math.round(c.b * 255))
      data[i + 3] = 255
    }
  }
  const tex = new THREE.DataTexture(data, S, S, THREE.RGBAFormat)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.magFilter = THREE.LinearFilter
  tex.minFilter = THREE.LinearFilter
  tex.needsUpdate = true
  return tex
}

const texCache: Record<string, THREE.DataTexture> = {}
const matCache: Record<string, THREE.Material> = {}
/** Shared matcap material (cached for the app's lifetime: there are only ~25 of them). */
export function mat(name: keyof typeof MC, opts: { transparent?: number; double?: boolean; vertexColors?: boolean } = {}): THREE.Material {
  const key = `${name}|${opts.transparent ?? 1}|${opts.double ? 1 : 0}|${opts.vertexColors ? 1 : 0}`
  if (matCache[key]) return matCache[key]
  texCache[name] = texCache[name] ?? makeMatcap(MC[name])
  const m = new THREE.MeshMatcapMaterial({ matcap: texCache[name], side: opts.double ? THREE.DoubleSide : THREE.FrontSide, vertexColors: !!opts.vertexColors })
  if (opts.transparent != null && opts.transparent < 1) {
    m.transparent = true
    m.opacity = opts.transparent
    m.depthWrite = false
  }
  m.toneMapped = false // the fur shader isn't tone-mapped either, so colours match
  matCache[key] = m
  return m
}
/** A matcap material that also carries a colour map (the printed foil of the gacha packs). Not cached. */
export function matWithMap(name: keyof typeof MC, map: THREE.Texture, opts: { alphaTest?: number; double?: boolean } = {}): THREE.MeshMatcapMaterial {
  texCache[name] = texCache[name] ?? makeMatcap(MC[name])
  const m = new THREE.MeshMatcapMaterial({ matcap: texCache[name], map, alphaTest: opts.alphaTest ?? 0, side: opts.double ? THREE.DoubleSide : THREE.FrontSide })
  m.toneMapped = false
  return m
}
function glass(color: string, opacity: number): THREE.Material {
  const key = `glass|${color}|${opacity}`
  if (matCache[key]) return matCache[key]
  const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide })
  m.toneMapped = false
  matCache[key] = m
  return m
}

// ---------------------------------------------------------------------------------------------- helpers

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
function mesh(geo: THREE.BufferGeometry, m: THREE.Material, p?: THREE.Vector3, r?: [number, number, number], s?: [number, number, number]) {
  const o = new THREE.Mesh(geo, m)
  if (p) o.position.copy(p)
  if (r) o.rotation.set(r[0], r[1], r[2])
  if (s) o.scale.set(s[0], s[1], s[2])
  return o
}
/** Rounded box (superellipsoid from a sphere): soft leather / plush shapes. */
export function roundedBox(w: number, h: number, d: number, e = 0.28) {
  const g = new THREE.SphereGeometry(1, 28, 20)
  const p = g.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < p.count; i++) {
    const f = (v: number) => Math.sign(v) * Math.pow(Math.abs(v), e)
    p.setXYZ(i, f(p.getX(i)) * (w / 2), f(p.getY(i)) * (h / 2), f(p.getZ(i)) * (d / 2))
  }
  g.computeVertexNormals()
  return g
}
/** Points on the head surface (+ fur), from the head ellipsoid. */
function headPoint(x: number, z: number, lift = 0.05) {
  const k = 1 - (x / 0.62) ** 2 - (z / 0.6) ** 2
  return V(x, 1.95 + 0.49 * Math.sqrt(Math.max(0, k)) + lift, z)
}
/** A tilted ring around the neck, lower at the front (like a real necklace hanging). */
function neckRing(n: number, opts: { rx?: number; rzF?: number; rzB?: number; yF?: number; yB?: number; sag?: number } = {}) {
  const { rx = 0.73, rzF = 0.69, rzB = 0.63, yF = 1.5, yB = 1.66, sag = 0.06 } = opts
  const pts: THREE.Vector3[] = []
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 // 0 = front
    const fz = Math.cos(a)
    const z = fz > 0 ? rzF * fz : rzB * fz
    const front = (fz + 1) / 2
    const y = yB + (yF - yB) * front - sag * Math.pow(Math.max(0, fz), 6)
    pts.push(V(Math.sin(a) * rx, y, z))
  }
  return pts
}
function instanced(geo: THREE.BufferGeometry, m: THREE.Material, mats: THREE.Matrix4[]) {
  const im = new THREE.InstancedMesh(geo, m, mats.length)
  mats.forEach((mm, i) => im.setMatrixAt(i, mm))
  im.instanceMatrix.needsUpdate = true
  im.frustumCulled = false
  return im
}
export function starShape(R: number, r: number, n = 5) {
  const s = new THREE.Shape()
  for (let i = 0; i < n * 2; i++) {
    const a = (i / (n * 2)) * Math.PI * 2 + Math.PI / 2
    const rad = i % 2 ? r : R
    if (i === 0) s.moveTo(Math.cos(a) * rad, Math.sin(a) * rad)
    else s.lineTo(Math.cos(a) * rad, Math.sin(a) * rad)
  }
  s.closePath()
  return s
}
function heartShape(w: number) {
  const s = new THREE.Shape()
  const k = w / 2
  s.moveTo(0, -k * 0.95)
  s.bezierCurveTo(-k * 0.2, -k * 0.6, -k * 1.05, -k * 0.25, -k * 1.0, k * 0.25)
  s.bezierCurveTo(-k * 0.95, k * 0.85, -k * 0.2, k * 0.95, 0, k * 0.45)
  s.bezierCurveTo(k * 0.2, k * 0.95, k * 0.95, k * 0.85, k * 1.0, k * 0.25)
  s.bezierCurveTo(k * 1.05, -k * 0.25, k * 0.2, -k * 0.6, 0, -k * 0.95)
  return s
}
const ringOf = (shape: THREE.Shape, inner: THREE.Shape) => {
  shape.holes.push(new THREE.Path(inner.getPoints(24)))
  return shape
}

// ---------------------------------------------------------------------------------------------- HEAD

function ribbonBow(): Piece {
  const g = new THREE.Group()
  const satin = mat('satinRose')
  // two puffy wings (pinched toward the knot), a knot, and two notched tails
  const wing = new THREE.SphereGeometry(1, 28, 18)
  const wp = wing.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < wp.count; i++) {
    const x = wp.getX(i)
    const pinch = 0.35 + 0.65 * Math.min(1, (x + 1) / 1.2) // thin at the knot end (x = -1)
    wp.setXYZ(i, x, wp.getY(i) * pinch, wp.getZ(i) * pinch)
  }
  wing.computeVertexNormals()
  for (const sd of [-1, 1]) {
    g.add(mesh(wing, satin, V(sd * 0.09, 0.008, 0), [0, 0, sd * 0.18], [sd * 0.095, 0.072, 0.04]))
    const tail = roundedBox(0.045, 0.12, 0.018, 0.45)
    g.add(mesh(tail, satin, V(sd * 0.032, -0.07, -0.005), [0, 0, sd * 0.38]))
  }
  g.add(mesh(new THREE.SphereGeometry(0.036, 16, 12), mat('satinRose'), V(0, 0.004, 0.012), undefined, [1, 1.1, 0.85]))
  g.add(mesh(new THREE.SphereGeometry(0.016, 12, 10), mat('pearl'), V(0, 0.006, 0.044)))
  const p = headPoint(0.26, 0.16, 0.1)
  g.position.copy(p)
  g.rotation.set(-0.1, 0.3, -0.45)
  g.scale.setScalar(1.55)
  return { group: g, dispose: () => disposeGroup(g) }
}

function starBeanie(): Piece {
  const g = new THREE.Group()
  const R = [0.62 * 1.1, 0.49 * 1.32, 0.6 * 1.1]
  const cutY = 2.17
  const theta = Math.acos((cutY - 1.95) / R[1])
  const shell = new THREE.SphereGeometry(1, 64, 24, 0, Math.PI * 2, 0, theta)
  const p = shell.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i)
    const y = p.getY(i)
    const z = p.getZ(i)
    const phi = Math.atan2(x, z)
    const rib = 1 + 0.02 * Math.cos(phi * 30) * Math.min(1, (1 - y) * 3) // knit ribs, fading at the crown
    p.setXYZ(i, x * R[0] * rib, 1.95 + y * R[1], z * R[2] * rib)
  }
  shell.computeVertexNormals()
  g.add(mesh(shell, mat('knitLilac', { double: true })))
  // folded cuff: a fat ring following the head ellipse at the cut line
  const cuffPts: THREE.Vector3[] = []
  const k = Math.sin(theta)
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2
    cuffPts.push(V(Math.sin(a) * R[0] * k * 1.03, cutY + 0.005, Math.cos(a) * R[2] * k * 1.03))
  }
  const cuff = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cuffPts, true), 96, 0.06, 10, true)
  const cp = cuff.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < cp.count; i++) {
    const phi = Math.atan2(cp.getX(i), cp.getZ(i))
    const f = 1 + 0.03 * Math.cos(phi * 40)
    cp.setX(i, cp.getX(i) * f)
    cp.setZ(i, cp.getZ(i) * f)
  }
  cuff.computeVertexNormals()
  g.add(mesh(cuff, mat('knitLilac')))
  // fluffy pom-pom
  const pom = new THREE.IcosahedronGeometry(0.12, 3)
  const pp = pom.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < pp.count; i++) {
    const v = V(pp.getX(i), pp.getY(i), pp.getZ(i))
    const n = 1 + 0.12 * Math.sin(v.x * 70) * Math.sin(v.y * 64) * Math.sin(v.z * 58)
    v.multiplyScalar(n)
    pp.setXYZ(i, v.x, v.y, v.z)
  }
  pom.computeVertexNormals()
  g.add(mesh(pom, mat('knitCream'), V(0, 1.95 + R[1] + 0.07, 0)))
  // gold star badge on the front
  const sy = 2.33
  const sz = R[2] * Math.sqrt(1 - ((sy - 1.95) / R[1]) ** 2) + 0.012
  const star = new THREE.ExtrudeGeometry(starShape(0.07, 0.032), { depth: 0.015, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.006, bevelSegments: 2 })
  g.add(mesh(star, mat('gold'), V(0, sy, sz), [-Math.asin((sy - 1.95) / R[1]) * 0.9, 0, 0]))
  return { group: g, dispose: () => disposeGroup(g) }
}

function flowerCrown(): Piece {
  const g = new THREE.Group()
  const y = 2.24
  const rx = 0.62 * Math.sqrt(1 - ((y - 1.95) / 0.49) ** 2) + 0.1
  const rz = 0.6 * Math.sqrt(1 - ((y - 1.95) / 0.49) ** 2) + 0.1
  const ring: THREE.Vector3[] = []
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2
    ring.push(V(Math.sin(a) * rx, y + 0.02 * Math.cos(a), Math.cos(a) * rz))
  }
  g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ring, true), 96, 0.016, 6, true), mat('leaf')))
  const petal = new THREE.SphereGeometry(0.055, 12, 8)
  const centre = new THREE.SphereGeometry(0.032, 12, 8)
  const leaf = new THREE.SphereGeometry(0.05, 10, 6)
  const colours: (keyof typeof MC)[] = ['petalPink', 'petalWhite', 'petalPeach', 'petalLilac']
  const N = 11
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2
    const pos = V(Math.sin(a) * rx, y + 0.02 * Math.cos(a) + 0.01, Math.cos(a) * rz)
    const f = new THREE.Group()
    const pm = mat(colours[i % colours.length])
    for (let k = 0; k < 5; k++) {
      const b = (k / 5) * Math.PI * 2
      f.add(mesh(petal, pm, V(Math.cos(b) * 0.055, Math.sin(b) * 0.055, 0), [0, 0, b], [1.25, 0.8, 0.45]))
    }
    f.add(mesh(centre, mat('pollen'), V(0, 0, 0.012)))
    f.position.copy(pos)
    f.lookAt(pos.clone().add(V(Math.sin(a), 0.8, Math.cos(a))))
    f.scale.setScalar(i % 3 === 0 ? 1.2 : 0.95)
    g.add(f)
    // a leaf between flowers
    const a2 = a + Math.PI / N
    const lp = V(Math.sin(a2) * (rx + 0.01), y + 0.02 * Math.cos(a2), Math.cos(a2) * (rz + 0.01))
    const l = mesh(leaf, mat('leaf'), lp, undefined, [1.5, 0.55, 0.3])
    l.lookAt(lp.clone().add(V(Math.sin(a2), 0.2, Math.cos(a2))))
    l.rotateZ(0.7)
    g.add(l)
  }
  g.rotation.x = -0.1
  g.position.y = 0.04
  return { group: g, dispose: () => disposeGroup(g) }
}

function topHat(): Piece {
  const g = new THREE.Group()
  const silk = mat('silkBlack', { double: true })
  const brimPts: THREE.Vector2[] = []
  for (let i = 0; i <= 12; i++) {
    const r = 0.22 + (0.25 * i) / 12
    const curl = Math.max(0, (r - 0.36) / 0.11)
    brimPts.push(new THREE.Vector2(r, 0.012 + 0.06 * curl * curl))
  }
  g.add(mesh(new THREE.LatheGeometry(brimPts, 56), silk))
  g.add(mesh(new THREE.LatheGeometry(brimPts.map((p) => new THREE.Vector2(p.x, p.y - 0.022)), 56), silk))
  const crown = new THREE.CylinderGeometry(0.285, 0.262, 0.46, 48, 1, false)
  g.add(mesh(crown, mat('silkBlack'), V(0, 0.24, 0)))
  g.add(mesh(new THREE.CylinderGeometry(0.27, 0.268, 0.085, 48, 1, true), mat('velvetRed', { double: true }), V(0, 0.06, 0)))
  g.add(mesh(new THREE.TorusGeometry(0.27, 0.005, 6, 64), mat('gold'), V(0, 0.103, 0), [Math.PI / 2, 0, 0]))
  const buckle = roundedBox(0.075, 0.07, 0.02, 0.35)
  g.add(mesh(buckle, mat('gold'), V(0, 0.06, 0.27)))
  g.add(mesh(roundedBox(0.04, 0.035, 0.024, 0.35), mat('satinWine'), V(0, 0.06, 0.272)))
  g.position.set(0.04, 2.425, 0)
  g.rotation.set(-0.06, 0, -0.12)
  return { group: g, dispose: () => disposeGroup(g) }
}

function goldenHalo(): Piece {
  const g = new THREE.Group()
  const ring = mesh(new THREE.TorusGeometry(0.28, 0.028, 16, 72), mat('gold'), undefined, [Math.PI / 2, 0, 0])
  g.add(ring)
  const glowM = glass('#ffe08a', 0.22)
  ;(glowM as THREE.MeshBasicMaterial).blending = THREE.AdditiveBlending
  g.add(mesh(new THREE.TorusGeometry(0.28, 0.075, 12, 72), glowM, undefined, [Math.PI / 2, 0, 0]))
  const spark = new THREE.OctahedronGeometry(0.022, 0)
  const sparks = new THREE.Group()
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2
    sparks.add(mesh(spark, mat('diamond'), V(Math.cos(a) * 0.28, 0.035, Math.sin(a) * 0.28)))
  }
  g.add(sparks)
  g.position.set(0, 2.72, -0.02)
  g.rotation.x = -0.28
  return {
    group: g,
    tick: (t) => {
      g.position.y = 2.72 + Math.sin(t * 2.2) * 0.025
      sparks.rotation.y = t * 0.6
    },
    dispose: () => disposeGroup(g),
  }
}

function royalCrown(): Piece {
  const g = new THREE.Group()
  const gold = mat('gold', { double: true })
  const band = new THREE.LatheGeometry([new THREE.Vector2(0.37, 0), new THREE.Vector2(0.385, 0.06), new THREE.Vector2(0.4, 0.12)], 64)
  g.add(mesh(band, gold))
  g.add(mesh(new THREE.TorusGeometry(0.372, 0.014, 8, 64), mat('gold'), V(0, 0.002, 0), [Math.PI / 2, 0, 0]))
  g.add(mesh(new THREE.TorusGeometry(0.4, 0.012, 8, 64), mat('gold'), V(0, 0.12, 0), [Math.PI / 2, 0, 0]))
  // velvet cap inside
  g.add(mesh(new THREE.SphereGeometry(0.36, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), mat('velvetRed'), V(0, 0.07, 0), undefined, [1, 0.55, 1]))
  const spike = new THREE.ConeGeometry(0.06, 0.17, 4)
  const pearl = new THREE.SphereGeometry(0.024, 14, 10)
  const gem = new THREE.SphereGeometry(0.034, 16, 12)
  const N = 8
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2
    const front = i === 0
    const h = front ? 0.23 : 0.17
    const s = mesh(spike, gold, V(Math.sin(a) * 0.39, 0.12 + h / 2 - 0.01, Math.cos(a) * 0.39), [0, a + Math.PI / 4, 0], [1, h / 0.17, 0.45])
    g.add(s)
    g.add(mesh(pearl, mat('pearl'), V(Math.sin(a) * 0.39, 0.12 + h, Math.cos(a) * 0.39)))
    g.add(mesh(gem, mat(i % 2 ? 'sapphire' : 'ruby'), V(Math.sin(a) * 0.392, 0.06, Math.cos(a) * 0.392), undefined, [1, 1, 0.55]))
  }
  // gems face outward
  g.children.forEach((c) => {
    if ((c as THREE.Mesh).geometry === gem) {
      const p = c.position
      c.lookAt(V(p.x * 3, p.y, p.z * 3))
    }
  })
  // centre jewel + cross on the front spike
  g.add(mesh(new THREE.OctahedronGeometry(0.05, 0), mat('emerald'), V(0, 0.06, 0.405), [0, 0, Math.PI / 4], [1, 1.2, 0.6]))
  const cross = new THREE.Group()
  cross.add(mesh(new THREE.BoxGeometry(0.022, 0.08, 0.022), mat('gold')))
  cross.add(mesh(new THREE.BoxGeometry(0.06, 0.022, 0.022), mat('gold'), V(0, 0.012, 0)))
  cross.position.set(0, 0.12 + 0.23 + 0.06, 0.39)
  g.add(cross)
  g.position.set(0, 2.355, 0)
  g.rotation.set(-0.05, 0, -0.08)
  return { group: g, dispose: () => disposeGroup(g) }
}

// ---------------------------------------------------------------------------------------------- FACE

const EYE_X = 0.133
const EYE_Y = 1.892
const GLASS_Z = 0.705
function temples(g: THREE.Group, m: THREE.Material, outer: number) {
  for (const s of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3([V(s * outer, EYE_Y + 0.01, GLASS_Z - 0.01), V(s * (outer + 0.05), EYE_Y + 0.015, GLASS_Z - 0.05), V(s * 0.37, EYE_Y + 0.02, 0.5)])
    g.add(mesh(new THREE.TubeGeometry(curve, 16, 0.009, 6, false), m))
  }
}
function roundGlasses(): Piece {
  const g = new THREE.Group()
  const gold = mat('gold')
  const rim = new THREE.TorusGeometry(0.098, 0.012, 10, 48)
  const lens = new THREE.CircleGeometry(0.094, 40)
  for (const s of [-1, 1]) {
    g.add(mesh(rim, gold, V(s * EYE_X, EYE_Y, GLASS_Z - Math.abs(s) * 0.012), [0, s * 0.18, 0]))
    g.add(mesh(lens, glass('#dff1ff', 0.16), V(s * EYE_X, EYE_Y, GLASS_Z - 0.013), [0, s * 0.18, 0]))
  }
  const bridge = new THREE.TorusGeometry(0.04, 0.01, 8, 20, Math.PI)
  g.add(mesh(bridge, gold, V(0, EYE_Y + 0.012, GLASS_Z + 0.004)))
  temples(g, gold, EYE_X + 0.098)
  return { group: g, dispose: () => disposeGroup(g) }
}
function heartShades(): Piece {
  const g = new THREE.Group()
  const frameM = mat('heartPink')
  const outer = heartShape(0.25)
  const inner = heartShape(0.2)
  const frame = new THREE.ExtrudeGeometry(ringOf(outer, inner), { depth: 0.018, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.005, bevelSegments: 2, curveSegments: 18 })
  const lens = new THREE.ShapeGeometry(heartShape(0.205), 18)
  for (const s of [-1, 1]) {
    g.add(mesh(frame, frameM, V(s * (EYE_X + 0.012), EYE_Y - 0.005, GLASS_Z - 0.02), [0, s * 0.16, 0]))
    g.add(mesh(lens, glass('#b0124f', 0.55), V(s * (EYE_X + 0.012), EYE_Y - 0.005, GLASS_Z - 0.008), [0, s * 0.16, 0]))
  }
  g.add(mesh(new THREE.BoxGeometry(0.05, 0.016, 0.016), frameM, V(0, EYE_Y + 0.03, GLASS_Z)))
  temples(g, frameM, EYE_X + 0.13)
  return { group: g, dispose: () => disposeGroup(g) }
}
function aviators(): Piece {
  const g = new THREE.Group()
  const gold = mat('gold')
  const tear = (w: number, h: number) => {
    const s = new THREE.Shape()
    s.moveTo(-w * 0.5, h * 0.42)
    s.bezierCurveTo(-w * 0.1, h * 0.55, w * 0.45, h * 0.55, w * 0.55, h * 0.3)
    s.bezierCurveTo(w * 0.62, -h * 0.05, w * 0.3, -h * 0.55, -w * 0.05, -h * 0.5)
    s.bezierCurveTo(-w * 0.45, -h * 0.45, -w * 0.62, h * 0.05, -w * 0.5, h * 0.42)
    return s
  }
  const frame = new THREE.ExtrudeGeometry(ringOf(tear(0.24, 0.2), tear(0.215, 0.175)), { depth: 0.01, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.003, bevelSegments: 1, curveSegments: 20 })
  const lens = new THREE.ShapeGeometry(tear(0.22, 0.18), 20)
  for (const s of [-1, 1]) {
    const lp = V(s * (EYE_X + 0.01), EYE_Y - 0.012, GLASS_Z - 0.012)
    g.add(mesh(frame, gold, lp, [0, s * 0.17, 0], [s, 1, 1]))
    g.add(mesh(lens, glass('#6b3d12', 0.42), lp.clone().add(V(0, 0, 0.006)), [0, s * 0.17, 0], [s, 1, 1]))
  }
  g.add(mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.06, 6), gold, V(0, EYE_Y + 0.055, GLASS_Z + 0.004), [0, 0, Math.PI / 2]))
  g.add(mesh(new THREE.TorusGeometry(0.03, 0.006, 6, 16, Math.PI), gold, V(0, EYE_Y + 0.012, GLASS_Z + 0.004)))
  temples(g, gold, EYE_X + 0.13)
  return { group: g, dispose: () => disposeGroup(g) }
}
function goldMonocle(): Piece {
  const g = new THREE.Group()
  const x = EYE_X
  g.add(mesh(new THREE.TorusGeometry(0.1, 0.016, 12, 48), mat('gold'), V(x, EYE_Y, GLASS_Z), [0, 0.18, 0]))
  g.add(mesh(new THREE.TorusGeometry(0.108, 0.006, 8, 48), mat('roseGold'), V(x, EYE_Y, GLASS_Z + 0.006), [0, 0.18, 0]))
  g.add(mesh(new THREE.CircleGeometry(0.096, 40), glass('#e8f6ff', 0.2), V(x, EYE_Y, GLASS_Z - 0.004), [0, 0.18, 0]))
  // fine chain from the rim down to the neck
  const curve = new THREE.CatmullRomCurve3([V(x + 0.07, EYE_Y - 0.075, GLASS_Z - 0.005), V(x + 0.17, 1.72, 0.66), V(x + 0.26, 1.58, 0.63), V(x + 0.36, 1.52, 0.55)])
  const link = new THREE.TorusGeometry(0.011, 0.0035, 6, 12)
  const mats: THREE.Matrix4[] = []
  const N = 26
  for (let i = 0; i < N; i++) {
    const p = curve.getPointAt(i / (N - 1))
    const tg = curve.getTangentAt(i / (N - 1))
    const q = new THREE.Quaternion().setFromUnitVectors(V(1, 0, 0), tg)
    if (i % 2) q.multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), Math.PI / 2))
    mats.push(new THREE.Matrix4().compose(p, q, V(1, 1, 1)))
  }
  g.add(instanced(link, mat('gold'), mats))
  return { group: g, dispose: () => disposeGroup(g) }
}

// ---------------------------------------------------------------------------------------------- NECK

function knitScarf(): Piece {
  const g = new THREE.Group()
  const ring = neckRing(48, { rx: 0.69, rzF: 0.66, rzB: 0.61, yF: 1.53, yB: 1.64, sag: 0.02 })
  const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ring, true), 120, 0.078, 14, true)
  // knit stripes as vertex colours (cream / berry), multiplied with the cream matcap
  const cols = new Float32Array(tube.attributes.position.count * 3)
  const radial = 15
  for (let i = 0; i < tube.attributes.position.count; i++) {
    const seg = Math.floor(i / radial)
    const berry = Math.floor(seg / 6) % 2 === 0
    const c = berry ? hex('#e0566f') : hex('#ffffff')
    cols.set([c.r, c.g, c.b], i * 3)
  }
  tube.setAttribute('color', new THREE.BufferAttribute(cols, 3))
  const knit = mat('knitCream', { vertexColors: true })
  g.add(mesh(tube, knit))
  // two tails hanging over the belly (front right), hugging the body
  for (const [dx, len, rot] of [[0.2, 0.55, -0.08], [0.32, 0.45, 0.12]] as const) {
    const pts: THREE.Vector3[] = []
    for (let k = 0; k <= 8; k++) {
      const y = 1.5 - (len * k) / 8
      const zf = 0.6 + 0.08 * Math.sin(Math.min(1, (1.5 - y) / 0.4) * Math.PI * 0.5) // belly gets rounder below
      pts.push(V(dx + rot * k * 0.03, y, zf + 0.1))
    }
    const tail = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.06, 10, false)
    tail.scale(1, 1, 0.45)
    tail.translate(0, 0, pts[0].z * 0.55)
    const tc = new Float32Array(tail.attributes.position.count * 3)
    for (let i = 0; i < tail.attributes.position.count; i++) {
      const seg = Math.floor(i / 11)
      const c = Math.floor(seg / 5) % 2 === 0 ? hex('#e0566f') : hex('#ffffff')
      tc.set([c.r, c.g, c.b], i * 3)
    }
    tail.setAttribute('color', new THREE.BufferAttribute(tc, 3))
    g.add(mesh(tail, knit))
    // fringe
    const end = pts[pts.length - 1]
    for (let f = -2; f <= 2; f++) g.add(mesh(new THREE.CylinderGeometry(0.008, 0.006, 0.07, 5), mat('knitCream'), V(end.x + f * 0.022, end.y - 0.045, end.z + 0.02)))
  }
  return { group: g, dispose: () => disposeGroup(g) }
}
function velvetBowtie(): Piece {
  const g = new THREE.Group()
  const v = mat('velvetRed')
  const wing = new THREE.ConeGeometry(0.075, 0.15, 24, 1)
  g.add(mesh(wing, v, V(-0.075, 0, 0), [0, 0, -Math.PI / 2], [1, 1, 0.5]))
  g.add(mesh(wing, v, V(0.075, 0, 0), [0, 0, Math.PI / 2], [1, 1, 0.5]))
  g.add(mesh(roundedBox(0.055, 0.06, 0.05, 0.4), v, V(0, 0, 0.01)))
  g.add(mesh(new THREE.SphereGeometry(0.012, 10, 8), mat('gold'), V(0, 0, 0.038)))
  g.position.set(0, 1.535, 0.7)
  g.rotation.x = 0.2
  g.scale.setScalar(1.15)
  return { group: g, dispose: () => disposeGroup(g) }
}
function pearlNecklace(): Piece {
  const g = new THREE.Group()
  const pts = neckRing(46, { rx: 0.725, rzF: 0.685, rzB: 0.63, yF: 1.5, yB: 1.65, sag: 0.05 })
  const pearl = new THREE.SphereGeometry(0.03, 14, 10)
  g.add(instanced(pearl, mat('pearl'), pts.map((p) => new THREE.Matrix4().makeTranslation(p.x, p.y, p.z))))
  // teardrop pearl pendant on a little gold cap
  const f = pts[0]
  g.add(mesh(new THREE.SphereGeometry(0.018, 10, 8), mat('gold'), V(f.x, f.y - 0.04, f.z + 0.02)))
  g.add(mesh(new THREE.SphereGeometry(0.045, 18, 14), mat('pearl'), V(f.x, f.y - 0.095, f.z + 0.03), undefined, [0.9, 1.15, 0.9]))
  return { group: g, dispose: () => disposeGroup(g) }
}
function diamondChain(): Piece {
  const g = new THREE.Group()
  const curve = new THREE.CatmullRomCurve3(neckRing(48, { rx: 0.725, rzF: 0.685, rzB: 0.63, yF: 1.5, yB: 1.65, sag: 0.07 }), true)
  const link = new THREE.TorusGeometry(0.02, 0.006, 6, 14)
  const N = 84
  const mats: THREE.Matrix4[] = []
  for (let i = 0; i < N; i++) {
    const u = i / N
    const p = curve.getPointAt(u)
    const tg = curve.getTangentAt(u)
    const q = new THREE.Quaternion().setFromUnitVectors(V(1, 0, 0), tg)
    if (i % 2) q.multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), Math.PI / 2))
    mats.push(new THREE.Matrix4().compose(p, q, V(1.25, 1, 1)))
  }
  g.add(instanced(link, mat('gold'), mats))
  const f = curve.getPointAt(0)
  const pend = new THREE.Group()
  pend.add(mesh(new THREE.TorusGeometry(0.018, 0.006, 6, 14), mat('gold'), V(0, 0, 0)))
  // brilliant-cut diamond: crown + pavilion
  const crown = new THREE.CylinderGeometry(0.035, 0.06, 0.03, 8, 1)
  const pav = new THREE.ConeGeometry(0.06, 0.08, 8, 1)
  const dm = mat('diamond')
  pend.add(mesh(crown, dm, V(0, -0.045, 0)))
  pend.add(mesh(pav, dm, V(0, -0.1, 0), [Math.PI, 0, 0]))
  pend.add(mesh(new THREE.TorusGeometry(0.06, 0.006, 6, 24), mat('gold'), V(0, -0.06, 0), [Math.PI / 2, 0, 0]))
  pend.position.set(f.x, f.y - 0.018, f.z + 0.03)
  pend.rotation.x = 0.25
  g.add(pend)
  return { group: g, tick: (t) => (pend.rotation.y = Math.sin(t * 1.3) * 0.6), dispose: () => disposeGroup(g) }
}

// ---------------------------------------------------------------------------------------------- BACK

function tinyBackpack(): Piece {
  const g = new THREE.Group()
  const lea = mat('leather')
  const dark = mat('leatherDark')
  g.add(mesh(roundedBox(0.52, 0.58, 0.22, 0.32), lea, V(0, 1.02, -0.8)))
  g.add(mesh(roundedBox(0.38, 0.24, 0.08, 0.3), lea, V(0, 0.88, -0.93)))
  // flap over the top
  g.add(mesh(roundedBox(0.54, 0.26, 0.06, 0.3), dark, V(0, 1.2, -0.92), [0.22, 0, 0]))
  for (const s of [-1, 1]) {
    g.add(mesh(roundedBox(0.05, 0.16, 0.02, 0.4), dark, V(s * 0.14, 1.1, -0.96)))
    g.add(mesh(roundedBox(0.06, 0.05, 0.02, 0.35), mat('gold'), V(s * 0.14, 1.04, -0.975)))
    // straps rising to the shoulders, disappearing into the fur
    const curve = new THREE.CatmullRomCurve3([V(s * 0.2, 1.28, -0.74), V(s * 0.3, 1.5, -0.62), V(s * 0.36, 1.66, -0.5)])
    const strap = new THREE.TubeGeometry(curve, 16, 0.035, 8, false)
    strap.scale(1, 1, 1)
    g.add(mesh(strap, dark))
  }
  g.add(mesh(new THREE.TorusGeometry(0.05, 0.012, 8, 20, Math.PI), dark, V(0, 1.33, -0.8)))
  return { group: g, dispose: () => disposeGroup(g) }
}
function wingFeathers(kind: 'angel' | 'fairy'): Piece {
  const g = new THREE.Group()
  const wings: THREE.Group[] = []
  if (kind === 'angel') {
    const s = new THREE.Shape()
    s.moveTo(0, 0)
    s.bezierCurveTo(0.07, 0.03, 0.095, 0.25, 0.055, 0.5)
    s.bezierCurveTo(0.03, 0.57, -0.03, 0.57, -0.045, 0.5)
    s.bezierCurveTo(-0.07, 0.25, -0.05, 0.03, 0, 0)
    const feather = new THREE.ShapeGeometry(s, 10)
    const fp = feather.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < fp.count; i++) fp.setZ(i, -0.05 * Math.pow(fp.getY(i) / 0.5, 2)) // curl back
    feather.computeVertexNormals()
    for (const side of [-1, 1]) {
      const w = new THREE.Group()
      const mats: THREE.Matrix4[] = []
      // [angle from straight up toward the outside, length, base x, base y, depth]: primaries splay from the shoulder
      // up-and-out to down-and-out, longest near the top like a real wing; coverts layer over their roots.
      const rows: [number, number, number, number, number][] = []
      for (let i = 0; i < 11; i++) {
        const a = 0.3 + i * 0.18
        rows.push([a, 1.25 - Math.abs(a - 0.75) * 0.42, 0.04 + i * 0.03, -i * 0.012, 0])
      }
      for (let i = 0; i < 8; i++) {
        const a = 0.45 + i * 0.2
        rows.push([a, 0.66 - i * 0.02, 0.05 + i * 0.025, -i * 0.01 + 0.02, 0.022])
      }
      for (let i = 0; i < 6; i++) {
        const a = 0.55 + i * 0.24
        rows.push([a, 0.4, 0.04 + i * 0.02, 0.03, 0.044])
      }
      for (const [a, k, bx, by, d] of rows) {
        const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -a))
        mats.push(new THREE.Matrix4().compose(V(bx, by, d), q, V(k * 0.9, k, k)))
      }
      w.add(instanced(feather, mat('feather', { double: true }), mats))
      w.add(mesh(new THREE.TorusGeometry(0.2, 0.011, 6, 28, Math.PI * 0.7), mat('gold'), V(0.12, -0.06, 0.06), [0, 0, 0.25]))
      w.scale.set(side * 1.45, 1.45, 1.45)
      w.position.set(side * 0.2, 1.38, -0.7)
      w.rotation.set(0.1, side * -0.35, side * -0.05)
      g.add(w)
      wings.push(w)
    }
  } else {
    const upper = new THREE.Shape()
    upper.moveTo(0, 0)
    upper.bezierCurveTo(0.12, 0.05, 0.42, 0.42, 0.34, 0.55)
    upper.bezierCurveTo(0.26, 0.66, 0.06, 0.4, 0, 0)
    const lower = new THREE.Shape()
    lower.moveTo(0, 0)
    lower.bezierCurveTo(0.2, -0.04, 0.34, -0.22, 0.24, -0.32)
    lower.bezierCurveTo(0.14, -0.4, 0.04, -0.2, 0, 0)
    const ug = new THREE.ShapeGeometry(upper, 18)
    const lg = new THREE.ShapeGeometry(lower, 18)
    const veins = (sh: THREE.Shape) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(sh.getPoints(30).map((p) => V(p.x, p.y, 0.003))), 60, 0.005, 4, false)
    for (const side of [-1, 1]) {
      const w = new THREE.Group()
      w.add(mesh(ug, mat('fairy', { transparent: 0.78, double: true })))
      w.add(mesh(lg, mat('fairy', { transparent: 0.78, double: true })))
      w.add(mesh(veins(upper), mat('roseGold')))
      w.add(mesh(veins(lower), mat('roseGold')))
      w.scale.set(side * 1.55, 1.55, 1.55)
      w.position.set(side * 0.1, 1.3, -0.7)
      w.rotation.set(0.1, side * -0.35, 0)
      g.add(w)
      wings.push(w)
    }
  }
  const baseY = wings.map((w) => w.rotation.y)
  return {
    group: g,
    tick: (t) => {
      const f = kind === 'fairy' ? Math.sin(t * 7) * 0.22 : Math.sin(t * 1.8) * 0.12
      wings.forEach((w, i) => (w.rotation.y = baseY[i] + (i === 0 ? -f : f)))
    },
    dispose: () => disposeGroup(g),
  }
}
function royalCape(): Piece {
  const g = new THREE.Group()
  const rx = [[1.62, 0.66], [1.5, 0.71], [1.4, 0.753], [1.3, 0.779], [1.2, 0.797], [1.1, 0.8]]
  const pts: THREE.Vector2[] = []
  let r = 0
  for (let y = 1.64; y >= 0.42; y -= 0.04) {
    const row = rx.find(([yy]) => y >= yy - 0.05)
    const body = row ? row[1] : 0.8
    r = Math.max(r, body + 0.1)
    const flare = y < 1.1 ? (1.1 - y) * 0.09 : 0
    pts.push(new THREE.Vector2(r + flare, y))
  }
  pts.reverse()
  const phiLen = 2.05
  const cape = new THREE.LatheGeometry(pts, 48, Math.PI - phiLen / 2, phiLen)
  cape.scale(1, 1, 0.84)
  // gentle folds
  const cp = cape.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < cp.count; i++) {
    const x = cp.getX(i)
    const y = cp.getY(i)
    const z = cp.getZ(i)
    const phi = Math.atan2(x, z)
    const k = 1 + 0.025 * Math.sin(phi * 9) * Math.min(1, (1.55 - y) * 1.5)
    cp.setX(i, x * k)
    cp.setZ(i, z * k)
  }
  cape.computeVertexNormals()
  const pivot = new THREE.Group()
  pivot.position.set(0, 1.62, 0)
  const capeMesh = mesh(cape, mat('velvetRed', { double: true }), V(0, -1.62, 0))
  pivot.add(capeMesh)
  // ermine hem + gold trim + shoulder clasps
  const hemPts: THREE.Vector3[] = []
  const topPts: THREE.Vector3[] = []
  const bottom = pts[0]
  const top = pts[pts.length - 1]
  for (let i = 0; i <= 40; i++) {
    const phi = Math.PI - phiLen / 2 + (phiLen * i) / 40
    hemPts.push(V(Math.sin(phi) * bottom.x, bottom.y - 1.62, Math.cos(phi) * bottom.x * 0.84))
    topPts.push(V(Math.sin(phi) * top.x * 1.01, top.y - 1.62, Math.cos(phi) * top.x * 0.85))
  }
  pivot.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hemPts), 80, 0.045, 10, false), mat('ermine')))
  pivot.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hemPts.map((p) => V(p.x, p.y + 0.06, p.z * 1.01))), 80, 0.012, 6, false), mat('gold')))
  pivot.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(topPts), 80, 0.03, 8, false), mat('gold')))
  for (const p of [topPts[0], topPts[topPts.length - 1]]) {
    pivot.add(mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.02, 20), mat('gold'), p, [Math.PI / 2, 0, 0]))
    pivot.add(mesh(new THREE.SphereGeometry(0.025, 12, 10), mat('ruby'), V(p.x, p.y, p.z + 0.015)))
  }
  g.add(pivot)
  return { group: g, tick: (t) => (pivot.rotation.x = -0.02 - Math.sin(t * 1.4) * 0.025), dispose: () => disposeGroup(g) }
}

// ---------------------------------------------------------------------------------------------- GACHA-ONLY

function bunnyEars(): Piece {
  const g = new THREE.Group()
  const band = new THREE.TorusGeometry(0.46, 0.024, 8, 48, Math.PI)
  g.add(mesh(band, mat('satinRose'), V(0, 1.99, 0.04), [0, 0, 0]))
  const outer = new THREE.SphereGeometry(1, 24, 16)
  const inner = new THREE.SphereGeometry(1, 20, 12)
  const ears: THREE.Group[] = []
  for (const sd of [-1, 1]) {
    const e = new THREE.Group()
    e.add(mesh(outer, mat('knitCream'), V(0, 0.24, 0), undefined, [0.085, 0.27, 0.05]))
    e.add(mesh(inner, mat('petalPink'), V(0, 0.24, 0.035), undefined, [0.05, 0.2, 0.02]))
    e.position.set(sd * 0.2, 2.38, 0.03)
    e.rotation.set(-0.1, 0, sd * -0.22)
    g.add(e)
    ears.push(e)
  }
  ears[1].rotation.x = 0.35 // one floppy ear
  return {
    group: g,
    tick: (t) => {
      ears[0].rotation.z = 0.22 + Math.sin(t * 2.2) * 0.04
      ears[1].rotation.z = -0.22 - Math.sin(t * 2.2 + 1) * 0.05
    },
    dispose: () => disposeGroup(g),
  }
}

function starShades(): Piece {
  const g = new THREE.Group()
  const gold = mat('gold')
  const frame = new THREE.ExtrudeGeometry(ringOf(starShape(0.135, 0.07), starShape(0.105, 0.052)), { depth: 0.016, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.004, bevelSegments: 1 })
  const lens = new THREE.ShapeGeometry(starShape(0.108, 0.054))
  for (const sd of [-1, 1]) {
    g.add(mesh(frame, gold, V(sd * (EYE_X + 0.012), EYE_Y, GLASS_Z - 0.02), [0, sd * 0.16, sd * 0.1]))
    g.add(mesh(lens, glass('#7b2cff', 0.5), V(sd * (EYE_X + 0.012), EYE_Y, GLASS_Z - 0.008), [0, sd * 0.16, sd * 0.1]))
  }
  g.add(mesh(new THREE.BoxGeometry(0.05, 0.014, 0.014), gold, V(0, EYE_Y + 0.02, GLASS_Z)))
  temples(g, gold, EYE_X + 0.13)
  return { group: g, dispose: () => disposeGroup(g) }
}

function goldMedal(): Piece {
  const g = new THREE.Group()
  // ribbon: two strips from the neck sides down to the medal
  for (const sd of [-1, 1]) {
    const from = V(sd * 0.3, 1.6, 0.58)
    const to = V(sd * 0.03, 1.36, 0.73)
    const mid = from.clone().add(to).multiplyScalar(0.5)
    const len = from.distanceTo(to)
    const dx = to.x - from.x
    const dy = to.y - from.y
    const strip = mesh(new THREE.BoxGeometry(0.085, len, 0.01), mat(sd < 0 ? 'ribbonBlue' : 'rocketRed'), mid)
    // lie flat on the chest: turn in the body's plane toward the medal, then lean forward a little
    strip.rotation.set(-Math.atan2(to.z - from.z, Math.hypot(dx, dy)), 0, Math.atan2(-dx, dy) + Math.PI)
    g.add(strip)
  }
  const medal = new THREE.Group()
  medal.add(mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.022, 40), mat('gold'), undefined, [Math.PI / 2, 0, 0]))
  medal.add(mesh(new THREE.TorusGeometry(0.1, 0.01, 8, 40), mat('roseGold')))
  medal.add(mesh(new THREE.ExtrudeGeometry(starShape(0.06, 0.028), { depth: 0.01, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.003, bevelSegments: 1 }), mat('gold'), V(0, 0, 0.012)))
  medal.add(mesh(new THREE.SphereGeometry(0.016, 12, 10), mat('ruby'), V(0, 0, 0.03)))
  medal.position.set(0, 1.27, 0.75)
  medal.rotation.x = -0.12
  g.add(medal)
  return { group: g, tick: (t) => (medal.rotation.z = Math.sin(t * 1.6) * 0.12), dispose: () => disposeGroup(g) }
}

function rocketJetpack(): Piece {
  const g = new THREE.Group()
  g.add(mesh(roundedBox(0.34, 0.42, 0.14, 0.3), mat('silver'), V(0, 1.12, -0.76)))
  const flames: THREE.Mesh[] = []
  for (const sd of [-1, 1]) {
    const x = sd * 0.2
    g.add(mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.5, 24), mat('rocketRed'), V(x, 1.1, -0.86)))
    g.add(mesh(new THREE.ConeGeometry(0.085, 0.16, 24), mat('silver'), V(x, 1.43, -0.86)))
    g.add(mesh(new THREE.TorusGeometry(0.086, 0.012, 8, 24), mat('gold'), V(x, 0.98, -0.86), [Math.PI / 2, 0, 0]))
    g.add(mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.08, 20, 1, true), mat('silver', { double: true }), V(x, 0.81, -0.86)))
    const f = mesh(new THREE.ConeGeometry(0.06, 0.22, 16, 1, true), mat('flame', { transparent: 0.85, double: true }), V(x, 0.66, -0.86), [Math.PI, 0, 0])
    flames.push(f)
    g.add(f)
  }
  for (const sd of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3([V(sd * 0.14, 1.32, -0.7), V(sd * 0.28, 1.52, -0.6), V(sd * 0.36, 1.66, -0.48)])
    g.add(mesh(new THREE.TubeGeometry(curve, 16, 0.03, 8, false), mat('leatherDark')))
  }
  return {
    group: g,
    tick: (t) => flames.forEach((f, i) => { const k = 0.8 + 0.25 * Math.sin(t * 30 + i * 2) + 0.1 * Math.sin(t * 47); f.scale.set(1, k, 1); f.position.y = 0.77 - 0.11 * k }),
    dispose: () => disposeGroup(g),
  }
}

function galaxyCrown(): Piece {
  const g = new THREE.Group()
  g.add(mesh(new THREE.TorusGeometry(0.385, 0.022, 10, 64), mat('gold'), V(0, 0.01, 0), [Math.PI / 2, 0, 0]))
  g.add(mesh(new THREE.TorusGeometry(0.39, 0.01, 8, 64), mat('roseGold'), V(0, 0.05, 0), [Math.PI / 2, 0, 0]))
  const shard = new THREE.OctahedronGeometry(0.06, 0)
  const crystal = mat('crystal', { transparent: 0.9 })
  const N = 9
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2
    const big = i === 0
    const h = big ? 3.6 : i % 2 ? 2.2 : 2.8
    g.add(mesh(shard, crystal, V(Math.sin(a) * 0.37, 0.06 + 0.06 * h * 0.5, Math.cos(a) * 0.37), [0, a, Math.sin(a) * 0.12], [0.8, h, 0.8]))
  }
  g.add(mesh(new THREE.OctahedronGeometry(0.045, 0), mat('sapphire'), V(0, 0.05, 0.41), undefined, [1, 1.3, 0.6]))
  // orbiting stardust
  const orbit = new THREE.Group()
  const star = new THREE.ExtrudeGeometry(starShape(0.03, 0.013), { depth: 0.006, bevelEnabled: false })
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2
    orbit.add(mesh(star, mat('gold'), V(Math.cos(a) * 0.5, 0.18 + (i % 2) * 0.08, Math.sin(a) * 0.5)))
  }
  g.add(orbit)
  g.position.set(0, 2.36, 0)
  g.rotation.set(-0.05, 0, -0.06)
  return {
    group: g,
    tick: (t) => { orbit.rotation.y = t * 0.8; orbit.children.forEach((c, i) => (c.rotation.y = -t * 2 + i)) },
    dispose: () => disposeGroup(g),
  }
}

function dragonWings(): Piece {
  const g = new THREE.Group()
  // membrane: a wide fan with a scalloped trailing edge
  const s = new THREE.Shape()
  s.moveTo(0, 0)
  s.lineTo(0.18, 0.52)
  s.quadraticCurveTo(0.42, 0.62, 0.78, 0.46)
  s.quadraticCurveTo(0.66, 0.3, 0.7, 0.12)
  s.quadraticCurveTo(0.52, 0.12, 0.5, -0.06)
  s.quadraticCurveTo(0.34, 0.0, 0.28, -0.2)
  s.quadraticCurveTo(0.14, -0.08, 0, 0)
  const membrane = new THREE.ShapeGeometry(s, 14)
  const mp = membrane.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < mp.count; i++) mp.setZ(i, -0.08 * Math.pow(mp.getX(i) / 0.78, 1.6))
  membrane.computeVertexNormals()
  const bones = [[V(0, 0, 0), V(0.18, 0.52, -0.01), V(0.78, 0.46, -0.08)], [V(0.18, 0.52, -0.01), V(0.7, 0.12, -0.06)], [V(0.18, 0.52, -0.01), V(0.5, -0.06, -0.04)], [V(0.12, 0.3, 0), V(0.28, -0.2, -0.02)]]
  const wings: THREE.Group[] = []
  for (const sd of [-1, 1]) {
    const w = new THREE.Group()
    w.add(mesh(membrane, mat('dragon', { transparent: 0.92, double: true })))
    for (const b of bones) w.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(b), 12, 0.014, 6, false), mat('dragonBone')))
    w.add(mesh(new THREE.ConeGeometry(0.025, 0.08, 8), mat('gold'), V(0.2, 0.58, -0.01), [0, 0, -0.4]))
    w.scale.set(sd * 1.3, 1.3, 1.3)
    w.position.set(sd * 0.16, 1.32, -0.68)
    w.rotation.set(0.1, sd * -0.35, 0)
    g.add(w)
    wings.push(w)
  }
  const base = wings.map((w) => w.rotation.y)
  return {
    group: g,
    tick: (t) => { const f = Math.sin(t * 1.6) * 0.18; wings.forEach((w, i) => (w.rotation.y = base[i] + (i === 0 ? -f : f))) },
    dispose: () => disposeGroup(g),
  }
}

// ---------------------------------------------------------------------------------------------- registry

const BUILDERS: Record<string, () => Piece> = {
  'ribbon-bow': ribbonBow,
  'star-beanie': starBeanie,
  'flower-crown': flowerCrown,
  'top-hat': topHat,
  'golden-halo': goldenHalo,
  'gold-crown': royalCrown,
  'round-glasses': roundGlasses,
  'heart-shades': heartShades,
  aviators,
  'gold-monocle': goldMonocle,
  'knit-scarf': knitScarf,
  'velvet-bowtie': velvetBowtie,
  'pearl-necklace': pearlNecklace,
  'diamond-chain': diamondChain,
  'tiny-backpack': tinyBackpack,
  'fairy-wings': () => wingFeathers('fairy'),
  'royal-cape': royalCape,
  'angel-wings': () => wingFeathers('angel'),
  'bunny-ears': bunnyEars,
  'star-shades': starShades,
  'gold-medal': goldMedal,
  'rocket-jetpack': rocketJetpack,
  'galaxy-crown': galaxyCrown,
  'dragon-wings': dragonWings,
}
export const OUTFIT_IDS = Object.keys(BUILDERS)

/** Builds one wardrobe piece, or null for an unknown id (e.g. an item added on the server later). */
export function buildPiece(id: string): Piece | null {
  const b = BUILDERS[id]
  if (!b) return null
  const p = b()
  p.group.traverse((o) => ((o as THREE.Mesh).frustumCulled = false))
  return p
}

function disposeGroup(g: THREE.Group) {
  // materials are shared and cached; only geometries belong to the piece
  g.traverse((o) => (o as THREE.Mesh).geometry?.dispose?.())
}
