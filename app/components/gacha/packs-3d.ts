import * as THREE from 'three'
import { mat, matWithMap } from '@/components/kibo/outfit-3d'
import { glareMatcap } from './pack-fx'

// The gacha packs: glossy chrome-foil blind packs (one colour per tier), like a booster pack you tear open.
// The printed faces are baked by design/bake/foil-labels.py; the shine comes from a foil matcap.
// open(k) plays the tear for k in 0..1: the top strip rips off, the pouch splits and flies apart with foil
// shards, and a glowing card rises out of it.

export type PackId = 'pouch' | 'chest' | 'vault'
export type PackModel = { group: THREE.Group; open: (k: number) => void; dispose: () => void }
export type PackTextures = { front: THREE.Texture; back: THREE.Texture; mask: THREE.Texture }

const W = 0.92
const H = 1.44
const SEAL = 60 / 800 // crimped band at each end, as a fraction of the height (matches foil-labels.py)
const TEAR = 72 / 800 // the dashed tear line under the top seal
const PUFF = 0.16

const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
const SHARD_TINT: Record<PackId, 'gold' | 'sapphire' | 'ruby'> = { pouch: 'gold', chest: 'sapphire', vault: 'ruby' }

/** A pillow-shaped face of the pouch between v0..v1 of the label (0 = bottom edge, 1 = top edge). */
function face(v0: number, v1: number, back: boolean) {
  const h = (v1 - v0) * H
  const g = new THREE.PlaneGeometry(W, h, 32, Math.max(4, Math.round((v1 - v0) * 52)))
  const pos = g.attributes.position as THREE.BufferAttribute
  const uv = g.attributes.uv as THREE.BufferAttribute
  const yTop = H / 2 - SEAL * H
  const yBot = -H / 2 + SEAL * H
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i) + (v0 + v1 - 1) * (H / 2) // place the slice at its height on the whole pack
    const across = Math.pow(Math.max(0, 1 - (x / (W / 2)) ** 2), 0.75)
    const along = smooth(yBot, yBot + 0.2, y) * (1 - smooth(yTop - 0.2, yTop, y))
    const crinkle = 1 + 0.06 * Math.sin(x * 7 + y * 3.2) + 0.045 * Math.sin(x * 4 - y * 9 + 1.3) // long soft creases, like a real foil pouch
    pos.setXYZ(i, x, y, PUFF * across * along * crinkle)
    uv.setY(i, v0 + uv.getY(i) * (v1 - v0))
  }
  if (back) g.rotateY(Math.PI)
  g.computeVertexNormals()
  return g
}

/** A small foil shard (an irregular triangle) for the burst. */
function shardGeo(seed: number) {
  const r = (n: number) => 0.5 + 0.5 * Math.sin(seed * 12.9898 + n * 78.233)
  const s = 0.05 + r(1) * 0.07
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute([-s, -s * 0.6, 0, s * (0.6 + r(2) * 0.5), -s * 0.4, 0, (r(3) - 0.5) * s, s * (0.8 + r(4)), 0], 3))
  g.computeVertexNormals()
  return g
}

function glowTexture() {
  const S = 64
  const data = new Uint8Array(S * S * 4)
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const d = Math.hypot(x - S / 2 + 0.5, y - S / 2 + 0.5) / (S / 2)
      const a = Math.max(0, 1 - d) ** 1.8
      const i = (y * S + x) * 4
      data[i] = 255; data[i + 1] = 236; data[i + 2] = 170; data[i + 3] = Math.round(a * 255)
    }
  const t = new THREE.DataTexture(data, S, S, THREE.RGBAFormat)
  t.needsUpdate = true
  t.magFilter = THREE.LinearFilter
  t.minFilter = THREE.LinearFilter
  return t
}

function roundedRect(w: number, h: number, r: number) {
  const s = new THREE.Shape()
  s.moveTo(-w / 2 + r, -h / 2)
  s.lineTo(w / 2 - r, -h / 2); s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r)
  s.lineTo(w / 2, h / 2 - r); s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2)
  s.lineTo(-w / 2 + r, h / 2); s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r)
  s.lineTo(-w / 2, -h / 2 + r); s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2)
  return s
}

export function buildPack(id: PackId, tex: PackTextures): PackModel {
  const g = new THREE.Group()
  const frontMat = matWithMap('foil', tex.front, { alphaTest: 0.5 })
  const backMat = matWithMap('foil', tex.back, { alphaTest: 0.5 })
  // glossy studio reflections layered on top (additive), so highlights go brighter than the print
  const glareMat = new THREE.MeshMatcapMaterial({ matcap: glareMatcap(), alphaMap: tex.mask, alphaTest: 0.5, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
  glareMat.toneMapped = false
  const withGlare = (mesh: THREE.Mesh) => {
    mesh.add(new THREE.Mesh(mesh.geometry, glareMat))
    return mesh
  }

  // body (below the tear line): a front and a back half that fly apart when torn
  const bodyF = withGlare(new THREE.Mesh(face(0, 1 - TEAR, false), frontMat))
  const bodyB = withGlare(new THREE.Mesh(face(0, 1 - TEAR, true), backMat))
  g.add(bodyF, bodyB)

  // the strip above the tear line rips off first; it pivots on its right end
  const lidPivot = new THREE.Group()
  const lid = new THREE.Group()
  lid.position.set(-W / 2, -(H / 2 - TEAR * H), 0)
  lid.add(withGlare(new THREE.Mesh(face(1 - TEAR, 1, false), frontMat)), withGlare(new THREE.Mesh(face(1 - TEAR, 1, true), backMat)))
  lidPivot.add(lid)
  g.add(lidPivot)

  // the card inside, and its glow
  const card = new THREE.Group()
  const cardMat = new THREE.MeshBasicMaterial({ color: '#2a2140', transparent: true, opacity: 0 }) // the card's dark lacquered back, as in the reveal
  cardMat.toneMapped = false
  card.add(new THREE.Mesh(new THREE.ShapeGeometry(roundedRect(0.62, 0.88, 0.06)), cardMat))
  // a gold frame behind the card face
  const frameMat = mat('gold', { transparent: 0.999 }) as THREE.MeshMatcapMaterial
  const frame = new THREE.Mesh(new THREE.ShapeGeometry(roundedRect(0.68, 0.94, 0.08)), frameMat)
  frame.position.z = -0.01
  card.add(frame)
  const glowMat = new THREE.MeshBasicMaterial({ map: glowTexture(), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })
  glowMat.toneMapped = false
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4), glowMat)
  glow.position.z = -0.05
  card.add(glow)
  g.add(card)

  // foil shards for the burst
  const shards: { m: THREE.Mesh; dir: THREE.Vector3; spin: THREE.Vector3 }[] = []
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + Math.sin(i * 3.1) * 0.3
    const m = new THREE.Mesh(shardGeo(i + 1), mat(i % 3 === 0 ? 'gold' : i % 3 === 1 ? 'foil' : SHARD_TINT[id], { double: true }))
    shards.push({ m, dir: new THREE.Vector3(Math.cos(a), Math.sin(a) * 0.9 + 0.15, 0.3 + Math.sin(i) * 0.3), spin: new THREE.Vector3(3 + (i % 4), 2 + (i % 3), 4 - (i % 5)) })
    g.add(m)
  }

  const open = (k: number) => {
    // 1) the top strip rips away
    const a = smooth(0, 0.32, k)
    lidPivot.rotation.z = a * 0.95
    lidPivot.position.set(W / 2 + a * 0.9, H / 2 - TEAR * H + a * 0.55, a * 0.2)
    lid.visible = k < 0.6
    // 2) the pouch splits: the front falls forward-left, the back flies right
    const b = smooth(0.24, 1, k)
    bodyF.position.set(-b * 0.75, -b * 0.55, b * 0.5)
    bodyF.rotation.set(b * 0.9, b * 0.5, b * 0.6)
    bodyB.position.set(b * 0.8, -b * 0.45, -b * 0.4)
    bodyB.rotation.set(-b * 0.6, -b * 0.4, -b * 0.7)
    const fade = 1 - smooth(0.7, 1, k)
    bodyF.scale.setScalar(0.5 + 0.5 * fade)
    bodyB.scale.setScalar(0.5 + 0.5 * fade)
    // 3) the card rises out, glowing
    const c = smooth(0.22, 0.85, k)
    card.visible = c > 0
    card.position.set(0, -0.1 + c * 0.32, 0.25 * c)
    card.scale.setScalar(0.45 + 0.42 * c)
    cardMat.opacity = Math.min(1, c * 1.6)
    glowMat.opacity = Math.min(0.75, c * 1.2)
    // 4) shards burst out from the tear
    const s = smooth(0.2, 1, k)
    for (const sh of shards) {
      sh.m.visible = s > 0 && s < 1
      sh.m.position.set(sh.dir.x * s * 1.5, 0.3 + sh.dir.y * s * 1.3, sh.dir.z * s)
      sh.m.rotation.set(sh.spin.x * s, sh.spin.y * s, sh.spin.z * s)
      sh.m.scale.setScalar(1.2 - s * 0.6)
    }
  }
  open(0)
  g.traverse((o) => ((o as THREE.Mesh).frustumCulled = false))
  return {
    group: g,
    open,
    dispose: () => {
      g.traverse((o) => (o as THREE.Mesh).geometry?.dispose?.())
      frontMat.dispose(); backMat.dispose(); glareMat.dispose(); cardMat.dispose(); glowMat.map?.dispose(); glowMat.dispose()
    },
  }
}
