import * as THREE from 'three'
import { mat, roundedBox, starShape } from '@/components/kibo/outfit-3d'

// The three gacha packs as small 3D models (same matcap materials as Kibo's wardrobe).
// Each has a `lid` that the opening animation lifts away; `open(k)` poses it for k in 0..1.

export type PackId = 'pouch' | 'chest' | 'vault'
export type PackModel = { group: THREE.Group; open: (k: number) => void; dispose: () => void }

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
function m(geo: THREE.BufferGeometry, material: THREE.Material, p?: THREE.Vector3, r?: [number, number, number], s?: [number, number, number]) {
  const o = new THREE.Mesh(geo, material)
  if (p) o.position.copy(p)
  if (r) o.rotation.set(...r)
  if (s) o.scale.set(...s)
  return o
}
const dispose = (g: THREE.Group) => () => g.traverse((o) => (o as THREE.Mesh).geometry?.dispose?.())

/** Cookie Pouch: a plush sack tied with a satin ribbon, a cookie badge on the front. */
function pouch(): PackModel {
  const g = new THREE.Group()
  const prof: THREE.Vector2[] = []
  for (let i = 0; i <= 20; i++) {
    const t = i / 20
    const y = -0.55 + t * 1.0
    const r = t < 0.8 ? 0.58 * Math.sin(Math.PI * Math.min(1, (t + 0.08) / 0.92)) + 0.04 : 0.17 - (t - 0.8) * 0.2
    prof.push(new THREE.Vector2(Math.max(0.03, r), y))
  }
  const sack = new THREE.LatheGeometry(prof, 48)
  const sp = sack.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < sp.count; i++) {
    const x = sp.getX(i)
    const z = sp.getZ(i)
    const k = 1 + 0.035 * Math.sin(Math.atan2(x, z) * 7) // soft folds
    sp.setX(i, x * k)
    sp.setZ(i, z * k)
  }
  sack.computeVertexNormals()
  g.add(m(sack, mat('knitCream')))
  // cookie badge
  const cookie = new THREE.Group()
  cookie.add(m(new THREE.CylinderGeometry(0.16, 0.16, 0.04, 32), mat('leather'), undefined, [Math.PI / 2, 0, 0]))
  for (const [x, y] of [[-0.06, 0.05], [0.05, 0.07], [0.0, -0.03], [-0.07, -0.07], [0.08, -0.05]]) cookie.add(m(new THREE.SphereGeometry(0.022, 8, 6), mat('leatherDark'), V(x, y, 0.024)))
  cookie.position.set(0, -0.08, 0.6)
  g.add(cookie)
  // the knot + bow at the neck is the "lid"
  const lid = new THREE.Group()
  lid.add(m(new THREE.TorusGeometry(0.17, 0.035, 10, 32), mat('satinRose'), V(0, 0, 0), [Math.PI / 2, 0, 0]))
  for (const sd of [-1, 1]) lid.add(m(new THREE.TorusGeometry(0.08, 0.026, 10, 24), mat('satinRose'), V(sd * 0.12, 0.04, 0.13), [0, sd * 0.4, sd * 0.4], [1.2, 0.8, 0.5]))
  lid.add(m(new THREE.SphereGeometry(0.11, 20, 14), mat('knitCream'), V(0, 0.12, 0), undefined, [1, 0.8, 1]))
  lid.position.set(0, 0.34, 0)
  g.add(lid)
  return {
    group: g,
    open: (k) => {
      lid.position.y = 0.34 + k * 0.9
      lid.rotation.z = k * 1.2
      lid.scale.setScalar(1 - k * 0.6)
    },
    dispose: dispose(g),
  }
}

/** Crystal Chest: navy velvet chest with gold bands, a sapphire lock and crystal studs. */
function chest(): PackModel {
  const g = new THREE.Group()
  g.add(m(roundedBox(1.1, 0.62, 0.72, 0.18), mat('velvetNavy'), V(0, -0.2, 0)))
  for (const x of [-0.36, 0.36]) g.add(m(roundedBox(0.09, 0.64, 0.75, 0.2), mat('gold'), V(x, -0.2, 0)))
  g.add(m(roundedBox(1.13, 0.07, 0.75, 0.25), mat('gold'), V(0, 0.08, 0)))
  // lid hinged at the back edge: a half cylinder
  const hinge = new THREE.Group()
  hinge.position.set(0, 0.1, -0.36)
  const lid = new THREE.Group()
  lid.add(m(new THREE.CylinderGeometry(0.36, 0.36, 1.1, 32, 1, false, 0, Math.PI), mat('velvetNavy'), V(0, 0, 0.36), [0, 0, Math.PI / 2]))
  for (const x of [-0.36, 0.36]) lid.add(m(new THREE.CylinderGeometry(0.375, 0.375, 0.09, 32, 1, true, 0, Math.PI), mat('gold', { double: true }), V(x, 0, 0.36), [0, 0, Math.PI / 2]))
  lid.add(m(new THREE.OctahedronGeometry(0.09, 0), mat('sapphire'), V(0, 0.02, 0.74), [0, 0, Math.PI / 4], [1, 1.2, 0.6]))
  for (const [x, a] of [[-0.18, 0.6], [0.18, 0.6], [0, 1.1]]) lid.add(m(new THREE.OctahedronGeometry(0.04, 0), mat('crystal'), V(x, Math.sin(a) * 0.37, 0.36 + Math.cos(a) * 0.37)))
  hinge.add(lid)
  g.add(hinge)
  g.add(m(roundedBox(0.16, 0.18, 0.05, 0.3), mat('gold'), V(0, 0.0, 0.37)))
  return { group: g, open: (k) => (hinge.rotation.x = -k * 1.9), dispose: dispose(g) }
}

/** Royal Vault: a golden gacha orb with a crystal dome, ruby band and gem studs. */
function vault(): PackModel {
  const g = new THREE.Group()
  g.add(m(new THREE.SphereGeometry(0.55, 48, 24, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), mat('gold', { double: true })))
  g.add(m(new THREE.TorusGeometry(0.555, 0.045, 12, 64), mat('ruby'), V(0, 0, 0), [Math.PI / 2, 0, 0]))
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2
    g.add(m(new THREE.SphereGeometry(0.035, 12, 10), mat(i % 2 ? 'emerald' : 'diamond'), V(Math.sin(a) * 0.52, -0.2, Math.cos(a) * 0.52)))
  }
  g.add(m(new THREE.CylinderGeometry(0.3, 0.38, 0.12, 40), mat('gold'), V(0, -0.58, 0)))
  const lid = new THREE.Group()
  lid.add(m(new THREE.SphereGeometry(0.55, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), mat('crystal', { transparent: 0.55, double: true })))
  lid.add(m(new THREE.ExtrudeGeometry(starShape(0.12, 0.055), { depth: 0.03, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.008, bevelSegments: 1 }), mat('gold'), V(0, 0.6, -0.015)))
  lid.add(m(new THREE.TorusGeometry(0.555, 0.02, 8, 64), mat('gold'), V(0, 0.01, 0), [Math.PI / 2, 0, 0]))
  g.add(lid)
  // a glowing core you can see through the dome
  g.add(m(new THREE.IcosahedronGeometry(0.2, 1), mat('flame'), V(0, 0.12, 0)))
  return {
    group: g,
    open: (k) => {
      lid.position.y = k * 0.8
      lid.rotation.y = k * 2.4
      lid.rotation.z = k * 0.5
    },
    dispose: dispose(g),
  }
}

export function buildPack(id: PackId): PackModel {
  const p = id === 'pouch' ? pouch() : id === 'chest' ? chest() : vault()
  p.group.traverse((o) => ((o as THREE.Mesh).frustumCulled = false))
  return p
}
