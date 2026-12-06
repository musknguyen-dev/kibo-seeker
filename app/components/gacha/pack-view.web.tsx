// WEB PREVIEW build of pack-view.tsx (browser R3F instead of the native one).
import { Canvas, useFrame, useLoader } from '@react-three/fiber'
import { Suspense, useEffect, useMemo, useRef } from 'react'
import { StyleProp, View, ViewStyle } from 'react-native'
import * as THREE from 'three'
import { Asset } from 'expo-asset'
import { FOIL, FOIL_MASK } from '@/assets/gacha'
import { FrameCap } from '@/components/frame-cap'
import { glowMaterial, haloTexture, raysTexture } from './pack-fx'
import { buildPack, PackId } from './packs-3d'

export type PackPhase = 'idle' | 'shake' | 'open'

/**
 * A gacha pack in 3D. idle: floats and turns. shake: wobbles harder and harder while the server rolls.
 * open: the foil pack is torn open (strip rips off, the pouch splits with shards, a glowing card rises) in a soft
 * halo with light rays in the prize's rarity colour, then `onOpened` fires.
 * (Web preview: pack-view.web.tsx is the same file with the browser renderer.)
 */
export function PackView({ pack, phase, glow = '#ffd36b', onOpened, style, paused }: { pack: PackId; phase: PackPhase; glow?: string; onOpened?: () => void; style?: StyleProp<ViewStyle>; paused?: boolean }) {
  return (
    <View style={style}>
    <Canvas frameloop={paused ? 'never' : 'demand'} style={{ flex: 1 } as any} camera={{ fov: 30, position: [0, 0.35, 4.3] }} gl={{ antialias: true, preserveDrawingBuffer: true }} onCreated={({ gl, camera }) => { gl.outputColorSpace = THREE.SRGBColorSpace; camera.lookAt(0, 0, 0) }}>
      <FrameCap fps={phase === 'idle' ? 30 : 60} />
      <Suspense fallback={null}>
        <PackModel pack={pack} phase={phase} glow={glow} onOpened={onOpened} />
      </Suspense>
    </Canvas>
    </View>
  )
}

function PackModel({ pack, phase, glow, onOpened }: { pack: PackId; phase: PackPhase; glow: string; onOpened?: () => void }) {
  const [front, back, mask] = useLoader(THREE.TextureLoader, [FOIL[pack].front, FOIL[pack].back, FOIL_MASK].map((m) => Asset.fromModule(m as any).uri)) as THREE.Texture[]
  const model = useMemo(() => {
    for (const t of [front, back]) { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true }
    mask.colorSpace = THREE.NoColorSpace
    return buildPack(pack, { front, back, mask })
  }, [pack, front, back, mask])
  useEffect(() => () => model.dispose(), [model])
  const root = useRef<THREE.Group>(null!)
  const halo = useRef<THREE.Mesh>(null!)
  const rays = useRef<THREE.Mesh>(null!)
  const st = useRef({ phase, t0: -1, fired: false })
  // the light behind the pack: a soft halo in the prize's rarity colour and thin tapered rays
  const haloMat = useMemo(() => glowMaterial(haloTexture(), glow), [glow])
  const raysMat = useMemo(() => glowMaterial(raysTexture(), glow), [glow])
  useEffect(() => () => { haloMat.dispose(); raysMat.dispose() }, [haloMat, raysMat])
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
      r.rotation.set(0.08, 0.32 + Math.sin(t * 0.5) * 0.3, 0)
      model.open(0)
      // a faint breathing glow keeps the pack looking precious while it waits
      haloMat.opacity = 0.16 + Math.sin(t * 1.6) * 0.05
      halo.current.scale.setScalar(1.6)
      raysMat.opacity = 0
    } else if (phase === 'shake') {
      const amp = Math.min(1, ts / 0.8)
      r.rotation.z = Math.sin(ts * 38) * 0.13 * amp
      r.rotation.y += (0.2 - r.rotation.y) * 0.1
      r.position.y = Math.abs(Math.sin(ts * 19)) * 0.05 * amp
      const sq = 1 + Math.sin(ts * 38) * 0.03 * amp
      r.scale.set(1 / sq, sq, 1 / sq)
      model.open(Math.max(0, Math.sin(ts * 19)) * 0.04 * amp) // the lid rattles
      haloMat.opacity = 0.18 + amp * 0.2 + Math.sin(ts * 19) * 0.05
      halo.current.scale.setScalar(1.6 + amp * 0.3)
      raysMat.opacity = amp * 0.12
      rays.current.rotation.z = t * 0.25
    } else {
      // the tear plays over ~1.2 s; the pack turns to face you first
      const k = Math.min(1, ts / 1.2)
      const e = k
      r.rotation.z *= 0.8
      r.rotation.y *= 0.82
      r.rotation.x *= 0.82
      r.position.y *= 0.85
      r.scale.lerp(new THREE.Vector3(1, 1, 1), 0.2)
      model.open(e)
      const out = ts > 1.6 ? Math.max(0, 1 - (ts - 1.6) * 1.2) : 1
      haloMat.opacity = Math.min(0.9, 0.35 + k * 0.9) * out
      halo.current.scale.setScalar(1.9 + e * 1.4)
      raysMat.opacity = Math.min(0.75, 0.15 + k * 0.9) * out
      rays.current.rotation.z = t * 0.25
      rays.current.scale.setScalar(0.9 + e * 0.7)
      if (ts > 1.3 && !s.fired) {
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
      <mesh ref={shadow} position={[0, -0.82, 0]} rotation={[-Math.PI / 2, 0, 0]} material={shadowMat}>
        <planeGeometry args={[1.7, 1.0]} />
      </mesh>
      <mesh ref={rays} position={[0, 0.15, -0.7]} material={raysMat}>
        <planeGeometry args={[4.2, 4.2]} />
      </mesh>
      <mesh ref={halo} position={[0, 0.1, -0.6]} material={haloMat}>
        <planeGeometry args={[1.6, 1.6]} />
      </mesh>
    </>
  )
}
