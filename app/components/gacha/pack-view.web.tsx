// WEB PREVIEW build of pack-view.tsx (browser R3F instead of the native one).
import { Canvas, useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { StyleProp, View, ViewStyle } from 'react-native'
import * as THREE from 'three'
import { buildPack, PackId } from './packs-3d'

export type PackPhase = 'idle' | 'shake' | 'open'

/**
 * A gacha pack in 3D. idle: floats and turns. shake: wobbles harder and harder while the server rolls.
 * open: the lid flies off, a beam of light in the prize's rarity colour shoots up, then `onOpened` fires.
 * (Web preview: pack-view.web.tsx is the same file with the browser renderer.)
 */
export function PackView({ pack, phase, glow = '#ffd36b', onOpened, style }: { pack: PackId; phase: PackPhase; glow?: string; onOpened?: () => void; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={style}>
    <Canvas style={{ flex: 1 } as any} camera={{ fov: 30, position: [0, 0.35, 4.3] }} gl={{ antialias: true, preserveDrawingBuffer: true }} onCreated={({ gl, camera }) => { gl.outputColorSpace = THREE.SRGBColorSpace; camera.lookAt(0, 0, 0) }}>
      <PackModel pack={pack} phase={phase} glow={glow} onOpened={onOpened} />
    </Canvas>
    </View>
  )
}

function PackModel({ pack, phase, glow, onOpened }: { pack: PackId; phase: PackPhase; glow: string; onOpened?: () => void }) {
  const model = useMemo(() => buildPack(pack), [pack])
  useEffect(() => () => model.dispose(), [model])
  const root = useRef<THREE.Group>(null!)
  const beam = useRef<THREE.Mesh>(null!)
  const rays = useRef<THREE.Mesh>(null!)
  const st = useRef({ phase, t0: -1, fired: false })
  const beamMat = useMemo(() => new THREE.MeshBasicMaterial({ color: glow, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }), [glow])
  const raysMat = useMemo(() => new THREE.MeshBasicMaterial({ color: glow, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }), [glow])
  const shadowMat = useMemo(() => {
    const S = 64
    const data = new Uint8Array(S * S * 4)
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++) {
        const d = Math.hypot(x - S / 2 + 0.5, y - S / 2 + 0.5) / (S / 2)
        const a = Math.max(0, 1 - d) ** 2.2 // soft falloff, no hard edge
        const i = (y * S + x) * 4
        data[i] = 40; data[i + 1] = 22; data[i + 2] = 70; data[i + 3] = Math.round(a * 255)
      }
    const tex = new THREE.DataTexture(data, S, S, THREE.RGBAFormat)
    tex.needsUpdate = true
    tex.magFilter = THREE.LinearFilter
    tex.minFilter = THREE.LinearFilter
    const mm = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.55 })
    mm.toneMapped = false
    return mm
  }, [])
  const shadow = useRef<THREE.Mesh>(null!)
  const raysGeo = useMemo(() => {
    // a star of long thin triangles: the classic gacha "light rays"
    const g = new THREE.BufferGeometry()
    const pos: number[] = []
    const N = 12
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2
      const b = a + 0.12
      pos.push(0, 0, 0, Math.cos(a) * 2.2, Math.sin(a) * 2.2, 0, Math.cos(b) * 2.2, Math.sin(b) * 2.2, 0)
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    return g
  }, [])

  if (st.current.phase !== phase) st.current = { phase, t0: -1, fired: false }

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    const s = st.current
    if (s.t0 < 0) s.t0 = t
    const ts = t - s.t0
    const r = root.current
    const lift = Math.max(0, r.position.y)
    shadow.current.scale.setScalar(1 - lift * 1.6)
    shadowMat.opacity = 0.55 - lift * 2.2
    if (phase === 'idle') {
      r.position.y = Math.sin(t * 1.6) * 0.06
      r.rotation.set(0.12, 0.45 + Math.sin(t * 0.5) * 0.35, 0)
      model.open(0)
      beamMat.opacity = 0
      raysMat.opacity = 0
    } else if (phase === 'shake') {
      const amp = Math.min(1, ts / 0.8)
      r.rotation.z = Math.sin(ts * 38) * 0.13 * amp
      r.rotation.y += (0.2 - r.rotation.y) * 0.1
      r.position.y = Math.abs(Math.sin(ts * 19)) * 0.05 * amp
      const sq = 1 + Math.sin(ts * 38) * 0.03 * amp
      r.scale.set(1 / sq, sq, 1 / sq)
      model.open(Math.max(0, Math.sin(ts * 19)) * 0.04 * amp) // the lid rattles
    } else {
      const k = Math.min(1, ts / 0.7)
      const e = 1 - Math.pow(1 - k, 3)
      r.rotation.z *= 0.8
      r.scale.lerp(new THREE.Vector3(1, 1, 1), 0.2)
      model.open(e)
      beam.current.scale.set(1, 0.2 + e * 1.4, 1)
      beamMat.opacity = Math.min(0.42, k * 0.8) * (ts > 1.4 ? Math.max(0, 1 - (ts - 1.4)) : 1)
      raysMat.opacity = Math.min(0.28, k * 0.5) * (ts > 1.4 ? Math.max(0, 1 - (ts - 1.4)) : 1)
      rays.current.rotation.z = t * 0.6
      rays.current.scale.setScalar(0.4 + e * 0.8)
      if (ts > 0.95 && !s.fired) {
        s.fired = true
        onOpened && setTimeout(onOpened, 0)
      }
    }
  })

  return (
    <>
      <group ref={root}>
        <primitive object={model.group} />
      </group>
      <mesh ref={shadow} position={[0, -0.66, 0]} rotation={[-Math.PI / 2, 0, 0]} material={shadowMat}>
        <planeGeometry args={[1.7, 1.0]} />
      </mesh>
      <mesh ref={beam} position={[0, 0.9, 0]} material={beamMat}>
        <cylinderGeometry args={[0.55, 0.18, 1.6, 32, 1, true]} />
      </mesh>
      <mesh ref={rays} position={[0, 0.2, -0.6]} geometry={raysGeo} material={raysMat} />
    </>
  )
}
