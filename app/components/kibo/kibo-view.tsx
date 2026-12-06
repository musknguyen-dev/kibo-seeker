import { FrameCap } from '@/components/frame-cap'
import { NavContextReset } from '@/components/nav-context-reset'
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber/native'
import * as Haptics from 'expo-haptics'
import { Image } from 'expo-image'
import { Component, PropsWithChildren, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { AccessibilityActionEvent, Animated, AppState, Easing, PanResponder, StyleProp, View, ViewStyle } from 'react-native'
import * as THREE from 'three'
import { Icon } from '@/components/ui/icon'
import { FACES, FaceKey } from './faces'
import type { Outfit } from './outfit-3d'
import { OutfitLayer } from './outfit-layer'
import { useOutfit } from '@/lib/outfit'
import { useAppLock } from '@/lib/app-lock'
import { ARM, BODY, FRAG, LEG, VERT } from './geometry-data'

export type KiboMood = 'happy' | 'joy' | 'celebrate' | 'love' | 'alert' | 'sad' | 'sleepy' | 'wow'
/** What the user did to Kibo (reported to the screen so it can answer in the speech bubble). */
export type KiboAction = 'giggle' | 'tickle' | 'spin' | 'dizzy' | 'pet' | 'loved' | 'wake'
type ReactKind = KiboAction | 'look' | 'stretch' | 'bop'
type Fx = { pending: ReactKind | null; petting: boolean; px: number }
// How long each reaction plays (seconds)
const DUR: Record<ReactKind, number> = { giggle: 1.1, tickle: 1.0, spin: 1.2, dizzy: 2.4, pet: 0, loved: 1.2, wake: 1.4, look: 2.6, stretch: 2.0, bop: 0.8 }
const IDLE: ReactKind[] = ['look', 'stretch', 'bop']
const BLINKS: Partial<Record<KiboMood, FaceKey>> = {
  happy: 'face-happy-blink',
  alert: 'face-alert-blink',
  sad: 'face-sad-blink',
  wow: 'face-wow-blink',
}
const PIV_R = new THREE.Vector3(0.66, 1.5, 0.06)
// hip joint (right leg), at the centre of the thigh's top sphere so rotating never opens a gap
const LEG_PIV = new THREE.Vector3(0.27, 0.62, 0.03)
const LEG_LEN = 0.6
export type Pedestal = 'night' | 'light' | 'gold'
const PEDESTAL: Record<Pedestal, { fill: string; fillOpacity: number; ring: string }> = {
  night: { fill: '#a894ff', fillOpacity: 0.22, ring: '#cdbfff' },
  light: { fill: '#ffffff', fillOpacity: 0.7, ring: '#ffffff' },
  gold: { fill: '#ffe39a', fillOpacity: 0.35, ring: '#ffd36b' },
}

function decode(b64: string) {
  const bin = globalThis.atob(b64)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out.buffer
}
function toGeometry(src: typeof BODY, shells: number) {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(decode(src.position)), 3))
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(decode(src.normal)), 3))
  g.setAttribute('aAO', new THREE.BufferAttribute(new Float32Array(decode(src.ao)), 1))
  const zeros = new Float32Array(src.count)
  g.setAttribute('aL', new THREE.BufferAttribute(zeros, 1))
  g.setAttribute('aR', new THREE.BufferAttribute(zeros, 1))
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(decode(src.index)), 1))
  const arr = new Float32Array(shells)
  for (let i = 0; i < shells; i++) arr[i] = i / (shells - 1)
  g.setAttribute('aShell', new THREE.InstancedBufferAttribute(arr, 1))
  return g
}

function KiboModel({ mood, shells, drag, fx, pedestal, intro, onIntroDone, outfit, turnRef }: { mood: KiboMood; shells: number; drag: { current: number }; fx: { current: Fx }; pedestal?: Pedestal; intro?: boolean; onIntroDone?: () => void; outfit?: Outfit; turnRef: { current: number } }) {
  const ticks = useRef(new Map<string, (t: number) => void>())
  const faces = useLoader(THREE.TextureLoader, Object.values(FACES) as any) as THREE.Texture[]
  const faceByKey = useMemo(() => {
    const m: Record<string, THREE.Texture> = {}
    Object.keys(FACES).forEach((k, i) => {
      const t = faces[i]
      t.colorSpace = THREE.SRGBColorSpace
      t.flipY = true
      t.needsUpdate = true
      m[k] = t
    })
    return m
  }, [faces])

  const { bodyGeo, armGeo, legGeo, mat, armMat, legMat } = useMemo(() => {
    const uniforms = {
      uColor: { value: new THREE.Color('#e3d0b3') },
      uTip: { value: new THREE.Color('#fff9ef') },
      uLen: { value: 0.062 },
      uTime: { value: 0 },
      uDensity: { value: 135 },
      uFace: { value: faceByKey['face-happy'] },
      uAngL: { value: 0 },
      uAngR: { value: 0 },
      uPivL: { value: new THREE.Vector3(-PIV_R.x, PIV_R.y, PIV_R.z) },
      uPivR: { value: PIV_R.clone() },
    }
    const m = new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide })
    const am = m.clone()
    am.uniforms = uniforms
    am.defines = { ARM: 1 }
    const lm = m.clone()
    lm.uniforms = uniforms
    lm.defines = { LEG: 1 }
    return { bodyGeo: toGeometry(BODY, shells), armGeo: toGeometry(ARM, shells), legGeo: toGeometry(LEG, shells), mat: m, armMat: am, legMat: lm }
  }, [faceByKey, shells])

  const root = useRef<THREE.Group>(null!)
  const body = useRef<THREE.Group>(null!)
  const armL = useRef<THREE.Group>(null!)
  const armR = useRef<THREE.Group>(null!)
  const legLRef = useRef<THREE.Group>(null!)
  const legRRef = useRef<THREE.Group>(null!)
  const state = useRef({
    jump: 0, jumpV: 0, squash: 0, rot: 0.2, nextBlink: 2, introT0: -1, introDone: false, phi: 0, walkPrev: 0,
    rk: null as ReactKind | null, rt0: 0, lastAct: 0, nextIdle: 16, petW: 0, pxS: 0,
  })

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    ticks.current.forEach((f) => f(t))
    const s = state.current
    const f = fx.current
    mat.uniforms.uTime.value = t
    // --- reactions (taps / petting / idle); the splash intro ignores them
    if (intro) f.pending = null
    if (f.pending) {
      const k = f.pending
      f.pending = null
      s.rk = k
      s.rt0 = t
      s.lastAct = t
      if (s.jump < 0.001) {
        const v: Partial<Record<ReactKind, number>> = { giggle: 0.085, tickle: 0.05, spin: 0.14, loved: 0.06, wake: 0.07 }
        if (v[k]) {
          s.jumpV = v[k]!
          s.squash = 1
        }
      }
    }
    if (f.petting) s.lastAct = t
    if (!intro && !s.rk && !f.petting && mood !== 'sleepy' && t - s.lastAct > 14 && t > s.nextIdle) {
      s.rk = IDLE[Math.floor(Math.random() * IDLE.length)]
      s.rt0 = t
      s.nextIdle = t + 9 + Math.random() * 8
      if (s.rk === 'bop' && s.jump < 0.001) {
        s.jumpV = 0.045
        s.squash = 0.6
      }
    }
    const ra = s.rk ? t - s.rt0 : 0
    if (s.rk && ra > DUR[s.rk]) s.rk = null
    s.petW += ((f.petting ? 1 : 0) - s.petW) * 0.12 // eases petting in/out
    s.pxS += (f.px - s.pxS) * 0.15
    const ease = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x))
    let rRoll = 0
    let rPitch = 0
    let rYaw = 0
    let rFace: string | null = null
    let rArms: [number, number] | null = null
    let rStretch = 0
    switch (s.rk) {
      case 'giggle': {
        const d = 1 - ra / DUR.giggle
        rRoll = Math.sin(ra * 14) * 0.09 * d
        rFace = 'face-joy'
        if (ra < 0.75) rArms = [-1.3, 1.3]
        break
      }
      case 'tickle': {
        const d = 1 - ra / DUR.tickle
        rRoll = Math.sin(ra * 34) * 0.07 * d
        rPitch = -0.06 * d
        rArms = [-0.7 + Math.sin(ra * 30) * 0.5, 0.7 - Math.sin(ra * 30 + 1) * 0.5]
        rFace = Math.floor(ra / 0.14) % 2 ? 'face-happy-blink' : 'face-joy'
        break
      }
      case 'spin':
        rYaw = ease(ra / 0.8) * Math.PI * 2
        rArms = [-1.95, 1.95]
        rFace = 'face-celebrate'
        break
      case 'dizzy': {
        const d = 1 - ra / DUR.dizzy
        rRoll = Math.sin(ra * 7) * 0.13 * d
        rPitch = Math.cos(ra * 7) * 0.09 * d
        rArms = [-0.12 + Math.sin(ra * 7) * 0.1, 0.12 + Math.sin(ra * 7) * 0.1]
        rFace = 'face-wow'
        break
      }
      case 'loved':
        rFace = 'face-love'
        rArms = [-0.75, 0.75]
        break
      case 'wake':
        rFace = ra < 0.5 ? 'face-wow' : 'face-joy'
        if (ra > 0.5) rArms = [-1.2, 1.2]
        break
      case 'look':
        rYaw = Math.sin((ra / DUR.look) * Math.PI * 2) * 0.6
        break
      case 'stretch':
        rStretch = Math.sin((ra / DUR.stretch) * Math.PI)
        rArms = [-2.1 * rStretch, 2.1 * rStretch]
        if (rStretch > 0.6) rFace = 'face-happy-blink'
        break
    }
    if (s.petW > 0.01) {
      // petting: lean toward the finger, slow sway, soft hug
      const w = s.petW
      rRoll += (Math.sin(t * 2.4) * 0.06 - s.pxS * 0.1) * w
      rYaw += s.pxS * 0.35 * w
      if (f.petting) {
        rFace = 'face-love'
        rArms = [-0.75 + Math.sin(t * 2.4) * 0.1, 0.75 + Math.sin(t * 2.4) * 0.1]
      }
    }
    s.jumpV -= 0.007
    s.jump += s.jumpV
    if (s.jump < 0) {
      if (s.jumpV < -0.02) s.squash = 0.7
      s.jump = 0
      s.jumpV = 0
    }
    s.squash *= 0.87
    s.rot += (0.2 + drag.current + turnRef.current + 0.18 * Math.sin(t * 0.3) - s.rot) * 0.08
    root.current.rotation.y = s.rot + rYaw
    const br = Math.sin(t * 2.1) * 0.016 + rStretch * 0.035 + s.petW * Math.sin(t * 4.8) * 0.012
    let up = 0
    let sx = 0
    if (mood === 'celebrate') up = Math.abs(Math.sin(t * 4)) * 0.15
    if (mood === 'alert') sx = Math.sin(t * 32) * 0.016 * (Math.sin(t * 1.6) > 0.35 ? 1 : 0)
    body.current.position.set(sx, s.jump + up, 0)
    body.current.scale.set(1 - br * 0.5 + s.squash * 0.07, 1 + br - s.squash * 0.11, 1 - br * 0.5 + s.squash * 0.07)
    const sway = Math.sin(t * 2.1) * 0.04
    let l = -sway
    let r = sway
    let waving = false
    if (mood === 'celebrate') {
      l = -1.95 + Math.sin(t * 8) * 0.2
      r = 1.95 + Math.sin(t * 8 + 1) * 0.2
    } else if (mood === 'alert') {
      l = -0.35
      r = 0.35
    } else if (mood === 'happy' || mood === 'love') {
      const w = Math.max(0, Math.sin(t * 0.8))
      waving = w > 0.3
      r = w * (1.9 + Math.sin(t * 9) * 0.25)
    }
    // Intro (splash), in three beats:
    //  1. Peek: Kibo stands just past the left edge and only LEANS in, so you see the head and upper body, never the legs.
    //  2. Walk: straightens up and walks out on its jointed legs. The leg cycle is driven by the distance travelled
    //     (60% stance / 40% swing), so the stance foot stays glued to the floor at any speed; the body rides highest
    //     over the stance leg, rolls onto it, the hips twist, arms swing opposite. It walks diagonally from back-left
    //     to the centre, so it grows as it comes closer.
    //  3. Arrive: feet come together, a small hop turning to the camera, then a wave.
    let introFace: string | null = null
    let armXL = 0
    let armXR = 0
    let legL = 0
    let legR = 0
    let liftL = 0
    let liftR = 0
    let plantHop = 0
    let legsDirect = false
    if (intro) {
      if (s.introT0 < 0) {
        s.introT0 = t
        s.phi = 0
        s.walkPrev = 0
      }
      const it = t - s.introT0
      const ease = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x))
      const lerp = (a: number, b: number, k: number) => a + (b - a) * k
      const SX = -2.55 // start: feet just off the left edge
      const SZ = -1.6 // further back, so it walks toward us in a 3/4 view (face visible) and grows as it comes
      const PATH = Math.hypot(SX, SZ)
      const WALK_YAW = Math.atan2(-SX, -SZ) // facing along the path
      const PEEK_TILT = -0.55
      const W0 = 1.35 // walk starts straight from the peek pose
      const W1 = 3.5 // walk ends
      const A = 0.42 // leg swing amplitude (rad)
      const STRIDE = 2 * LEG_LEN * Math.sin(A) // foot travel during one stance
      let x = SX
      let z = SZ
      let tilt = 0
      let yaw = 0.6
      let roll = 0
      let lean = 0
      let hop = 0
      let squash = 0
      // 1. peek: lean in from the edge (only the top half comes into view), look around, blink, shy wave
      if (it < 0.7) {
        tilt = PEEK_TILT * ease(it / 0.7)
        introFace = 'face-wow'
      } else if (it < 1.35) {
        const k = it - 0.7
        tilt = PEEK_TILT + Math.sin(k * 4.2) * 0.05
        yaw = 0.6 + Math.sin(k * 3) * 0.12 // looks around
        introFace = k > 0.3 && k < 0.42 ? 'face-wow-blink' : 'face-wow'
        r = 0.55 + Math.sin(k * 9) * 0.28
      }
      // 2. walk
      if (it >= W0 && it < W1) {
        const u = (it - W0) / (W1 - W0)
        // trapezoid speed: quick pick-up (it is already leaning forward from the peek), steady, gentle stop
        const R0 = 0.07
        const R1 = 0.16
        const area = 1 - R0 / 2 - R1 / 2
        const travel = (u < R0 ? (u * u) / (2 * R0) : u > 1 - R1 ? area - ((1 - u) * (1 - u)) / (2 * R1) : u - R0 / 2) / area
        const dist = Math.min(1, Math.max(0, travel)) * PATH
        const dD = Math.max(0, dist - s.walkPrev)
        s.walkPrev = dist
        s.phi = (s.phi + dD / (STRIDE / 0.6)) % 1 // one leg cycle per (stride / stance fraction) of travel
        x = SX * (1 - dist / PATH)
        z = SZ * (1 - dist / PATH)
        // Straighten up as it walks out, driven by distance: the head keeps moving forward the whole time
        // (it never pulls back behind the edge), so the peek flows straight into the walk with no pause.
        // keep the peek lean for the first steps (head moves at full speed), straighten once the body is in view
        const out = Math.min(1, Math.max(0, (dist - 0.65) / 1.5))
        tilt = PEEK_TILT * (1 - out) * (1 - out * 0.15)
        yaw = lerp(0.6, WALK_YAW, ease(out * 1.4))
        // amplitude: feet start together and come back together at the end
        const m = Math.min(1, u / 0.07, (1 - u) / 0.1)
        const leg = (p: number) => {
          if (p < 0.6) {
            // stance: foot planted, leg sweeps from front to back so the foot's offset moves linearly
            const sn = Math.sin(A) * (1 - (2 * p) / 0.6)
            return { a: Math.asin(sn), lift: 0 }
          }
          const k = (p - 0.6) / 0.4 // swing: lift and reach forward
          return { a: -A + 2 * A * ease(k), lift: Math.sin(Math.PI * k) * 0.1 }
        }
        const pl = leg(s.phi)
        const pr = leg((s.phi + 0.5) % 1)
        legL = -pl.a * m // rotation.x negative = forward
        legR = -pr.a * m
        liftL = pl.lift * m
        liftR = pr.lift * m
        legsDirect = true
        // body: highest over a vertical stance leg, lowest at double support
        const stance = s.phi < 0.6 ? pl.a : pr.a
        hop = 0.045 * (1 - Math.pow(Math.sin(Math.abs(stance)) / Math.sin(A), 2)) * m
        plantHop = hop
        roll = 0.075 * Math.cos(2 * Math.PI * (s.phi - 0.3)) * m // weight onto the stance foot
        yaw += Math.sin(2 * Math.PI * s.phi) * 0.05 * m // hips twist
        lean = 0.06 * m * out
        squash = Math.pow(Math.max(0, Math.cos(2 * Math.PI * s.phi * 2)), 8) * 0.25 * m // soft heel strike
        armXL = -pr.a * 0.85 * m // left arm with the right leg
        armXR = -pl.a * 0.85 * m
        l = -0.2
        r = 0.2
        introFace = u > 0.4 && u < 0.45 ? 'face-happy-blink' : 'face-joy'
      } else if (it >= W1 && it < W1 + 0.45) {
        // 3. arrive: hop round to face the camera (legs tuck a little in the air)
        const k = (it - W1) / 0.45
        x = 0
        z = 0
        yaw = lerp(WALK_YAW, 0, ease(k))
        const air = Math.sin(Math.PI * Math.min(1, k * 1.15))
        hop = air * 0.13
        legL = legR = -0.2 * air
        squash = k > 0.87 ? (1 - k) * 3 : k < 0.12 ? (0.12 - k) * 3 : 0
        l = -0.6 * air
        r = 0.6 * air
        introFace = 'face-joy'
      } else if (it >= W1 + 0.45) {
        const w = it - W1 - 0.45
        x = 0
        z = 0
        yaw = 0
        l = -0.12
        r = 1.95 + Math.sin(w * 10) * 0.3
        introFace = 'face-joy'
        if (w > 1.35 && !s.introDone) {
          s.introDone = true
          if (onIntroDone) setTimeout(onIntroDone, 0)
        }
      }
      root.current.position.x = x
      root.current.position.z = z
      root.current.rotation.z = tilt
      root.current.rotation.y = yaw + drag.current * 0.3
      s.rot = root.current.rotation.y
      body.current.rotation.z = roll
      body.current.rotation.x = lean
      body.current.position.y += hop
      body.current.scale.x *= 1 + squash * 0.1
      body.current.scale.z *= 1 + squash * 0.1
      body.current.scale.y *= 1 - squash * 0.14
    } else {
      root.current.position.x = 0
      root.current.position.z = 0
      root.current.rotation.z = 0
      body.current.rotation.z = rRoll
      body.current.rotation.x = rPitch
    }
    const joy = !intro && rFace !== null
    if (!intro && rArms) {
      l = rArms[0]
      r = rArms[1]
    }
    armL.current.rotation.z += (l - armL.current.rotation.z) * 0.18
    armR.current.rotation.z += (r - armR.current.rotation.z) * 0.18
    // arms swing forward/back while walking (opposite to the legs)
    armL.current.rotation.x += (armXL - armL.current.rotation.x) * 0.3
    armR.current.rotation.x += (armXR - armR.current.rotation.x) * 0.3
    {
      const planted = plantHop // only the walk bob is cancelled at the feet; real jumps lift the feet too
      const place = (g: THREE.Group, ang: number, lift: number) => {
        g.rotation.x = legsDirect ? ang : g.rotation.x + (ang - g.rotation.x) * 0.35
        g.position.y = LEG_PIV.y + lift - planted - LEG_LEN * (1 - Math.cos(g.rotation.x))
      }
      place(legLRef.current, legL, liftL)
      place(legRRef.current, legR, liftR)
    }
    // face
    const bt = t - s.nextBlink
    const blink = bt > 0 && bt < 0.13
    if (bt > 0.13) s.nextBlink = t + 2 + Math.random() * 3
    let key: string = introFace ?? (intro ? null : rFace) ??`face-${mood}`
    if (!introFace && !joy && blink && BLINKS[mood]) key = BLINKS[mood]!
    if (!introFace && !joy && waving && mood === 'happy' && !blink) key = 'face-joy'
    const tex = faceByKey[key] ?? faceByKey['face-happy']
    if (mat.uniforms.uFace.value !== tex) mat.uniforms.uFace.value = tex
  })

  return (
    <group ref={root}>
      <group ref={body}>
        <OutfitLayer outfit={outfit} ticks={ticks} />
        <instancedMesh args={[bodyGeo, mat, shells]} frustumCulled={false} />
        <group ref={armL} position={[-PIV_R.x, PIV_R.y, PIV_R.z]}>
          <instancedMesh args={[armGeo, armMat, shells]} frustumCulled={false} scale={[-1, 1, 1]} />
        </group>
        <group ref={armR} position={[PIV_R.x, PIV_R.y, PIV_R.z]}>
          <instancedMesh args={[armGeo, armMat, shells]} frustumCulled={false} />
        </group>
        <group ref={legLRef} position={[-LEG_PIV.x, LEG_PIV.y, LEG_PIV.z]}>
          <instancedMesh args={[legGeo, legMat, shells]} frustumCulled={false} scale={[-1, 1, 1]} />
        </group>
        <group ref={legRRef} position={[LEG_PIV.x, LEG_PIV.y, LEG_PIV.z]}>
          <instancedMesh args={[legGeo, legMat, shells]} frustumCulled={false} />
        </group>
      </group>
      {/* Pedestal lives in the 3D scene, under Kibo's feet, so it always lines up whatever the canvas size. */}
      {pedestal ? (
        <group position={[0, 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <mesh>
            <circleGeometry args={[1.18, 64]} />
            <meshBasicMaterial color={PEDESTAL[pedestal].fill} transparent opacity={PEDESTAL[pedestal].fillOpacity} depthWrite={false} />
          </mesh>
          <mesh position={[0, 0, 0.001]}>
            <ringGeometry args={[1.12, 1.2, 64]} />
            <meshBasicMaterial color={PEDESTAL[pedestal].ring} transparent opacity={0.85} depthWrite={false} />
          </mesh>
          <mesh position={[0, 0, -0.001]}>
            <ringGeometry args={[1.2, 1.45, 64]} />
            <meshBasicMaterial color={PEDESTAL[pedestal].ring} transparent opacity={0.18} depthWrite={false} />
          </mesh>
        </group>
      ) : null}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.006, 0]}>
        <circleGeometry args={[0.9, 40]} />
        <meshBasicMaterial color="#46285a" transparent opacity={0.18} depthWrite={false} />
      </mesh>
    </group>
  )
}

// Keeps the whole character in frame for any canvas shape (same rule as the design prototype).
// `top` is extra height above the head (hats, halos) so tall pieces never get cut off.
function CameraFit({ top = 0, bust = false }: { top?: number; bust?: boolean }) {
  const { camera, size } = useThree()
  const aspect = size.width / Math.max(1, size.height)
  const cam = camera as THREE.PerspectiveCamera
  const t = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2))
  if (bust) {
    // upper body only (head, arms, chest): the bottom of the frame cuts at the belly
    const d = Math.max((1.12 + top / 2) / t, 1.45 / (t * aspect))
    cam.position.set(0, 1.85 + top / 2 + d * 0.02, d)
    cam.lookAt(0, 1.72 + top / 2, 0)
    cam.updateProjectionMatrix()
    return null
  }
  const dist = Math.max((1.9 + top / 2) / t, 1.78 / (t * aspect))
  cam.position.set(0, 1.4 + top / 2 + dist * 0.025, dist)
  cam.lookAt(0, 1.28 + top / 2, 0)
  cam.updateProjectionMatrix()
  return null
}

class GLBoundary extends Component<PropsWithChildren<{ fallback: React.ReactNode }>, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

type Heart = { id: number; x: number; y: number; dx: number; v: Animated.Value }
const HEART_MAX = 8

/** Hearts that float up from the finger while petting (native-driver animations, at most 8 alive). */
function useHearts() {
  const [hearts, setHearts] = useState<Heart[]>([])
  const id = useRef(0)
  function spawn(x: number, y: number) {
    const h: Heart = { id: ++id.current, x: x + (Math.random() - 0.5) * 30, y: y - 10, dx: (Math.random() - 0.5) * 40, v: new Animated.Value(0) }
    setHearts((a) => [...a.slice(-(HEART_MAX - 1)), h])
    Animated.timing(h.v, { toValue: 1, duration: 1100, easing: Easing.out(Easing.quad), useNativeDriver: true }).start(() =>
      setHearts((a) => a.filter((o) => o.id !== h.id)),
    )
  }
  const layer =
    hearts.length > 0 ? (
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }}>
        {hearts.map((h) => (
          <Animated.View
            key={h.id}
            style={{
              position: 'absolute',
              left: h.x - 13,
              top: h.y - 13,
              opacity: h.v.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 1, 0] }),
              transform: [
                { translateY: h.v.interpolate({ inputRange: [0, 1], outputRange: [0, -90] }) },
                { translateX: h.v.interpolate({ inputRange: [0, 1], outputRange: [0, h.dx] }) },
                { scale: h.v.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0.5, 1.1, 0.9] }) },
              ],
            }}
          >
            <Icon name="heart" size={26} color="#ff6f9f" fill="#ff8fb5" stroke={1.6} />
          </Animated.View>
        ))}
      </View>
    ) : null
  return { spawn, layer }
}

/**
 * Interactive 3D Kibo. Tap the head to make it giggle, the belly to tickle it, tap fast to make it spin
 * (or dizzy if you keep going), hold to pet it, drag sideways to turn it. Falls back to the painted face
 * if the device can't create a GL context. Rendering stops while `paused` or the app is in the background.
 */
export function KiboView({ mood = 'happy', style, mini = false, pedestal, intro, onIntroDone, onAction, paused, a11yLabel, outfit, turn, framing }: {
  mood?: KiboMood
  style?: StyleProp<ViewStyle>
  mini?: boolean
  pedestal?: Pedestal
  intro?: boolean
  onIntroDone?: () => void
  onAction?: (a: KiboAction) => void
  paused?: boolean
  a11yLabel?: string
  /** Pieces to wear; defaults to what the user has equipped. */
  outfit?: Outfit
  /** Extra turn in radians (e.g. Math.PI shows the back); eases there smoothly. */
  turn?: number
  /** 'bust' frames only the upper body (Kibo's home). */
  framing?: 'full' | 'bust'
}) {
  const turnRef = useRef(turn ?? 0)
  turnRef.current = turn ?? 0
  const equipped = useOutfit((st) => st.equipped)
  const appLocked = useAppLock((st) => st.locked) // the lock screen covers the app: no need to draw
  const wear = outfit ?? equipped
  const drag = useRef(0)
  // 30 fps while someone is playing with Kibo, 20 fps once nobody has touched it for a while (heat / battery)
  const [idle, setIdle] = useState(false)
  const idleTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const wake = useRef(() => {})
  wake.current = () => {
    setIdle(false)
    if (idleTimer.current) clearTimeout(idleTimer.current)
    idleTimer.current = setTimeout(() => setIdle(true), 15000)
  }
  useEffect(() => {
    wake.current()
    return () => { if (idleTimer.current) clearTimeout(idleTimer.current) }
  }, [])
  const fx = useRef<Fx>({ pending: null, petting: false, px: 0 })
  const start = useRef(0)
  const size = useRef({ w: 1, h: 1 })
  const touch = useRef({ x: 0, y: 0 })
  const taps = useRef<number[]>([])
  const lastDizzy = useRef(0)
  const lastTap = useRef(0)
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const petTick = useRef<ReturnType<typeof setInterval> | null>(null)
  const live = useRef({ mood, intro, onAction })
  live.current = { mood, intro, onAction }
  const hearts = useHearts()
  const spawnRef = useRef(hearts.spawn)
  spawnRef.current = hearts.spawn
  const [bg, setBg] = useState(AppState.currentState != null && AppState.currentState !== 'active')
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => setBg(st !== 'active'))
    return () => sub.remove()
  }, [])

  const act = (k: KiboAction) => {
    fx.current.pending = k
    live.current.onAction?.(k)
  }
  const stopHold = () => {
    if (holdTimer.current) clearTimeout(holdTimer.current)
    holdTimer.current = null
  }
  const endPet = (react: boolean) => {
    if (petTick.current) clearInterval(petTick.current)
    petTick.current = null
    if (!fx.current.petting) return
    fx.current.petting = false
    fx.current.px = 0
    if (react) act('loved')
  }
  const startPet = () => {
    holdTimer.current = null
    if (live.current.intro) return
    fx.current.petting = true
    live.current.onAction?.('pet')
    Haptics.selectionAsync().catch(() => {})
    spawnRef.current(touch.current.x, touch.current.y)
    petTick.current = setInterval(() => {
      Haptics.selectionAsync().catch(() => {})
      spawnRef.current(touch.current.x, touch.current.y)
    }, 380)
  }
  const tap = (y: number) => {
    if (live.current.intro) return
    const now = Date.now()
    const idle = now - lastTap.current
    lastTap.current = now
    taps.current = taps.current.filter((x) => now - x < 3000)
    taps.current.push(now)
    const recent = taps.current.filter((x) => now - x < 900).length
    if (taps.current.length >= 7 && now - lastDizzy.current > 4000) {
      lastDizzy.current = now
      taps.current = []
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {})
      return act('dizzy')
    }
    if (recent === 3) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {})
      return act('spin')
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {})
    if (live.current.mood === 'sleepy' && idle > 5000) return act('wake')
    act(y / size.current.h < 0.55 ? 'giggle' : 'tickle')
  }

  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 4,
        // keep the finger while petting so the screen's ScrollView doesn't steal it
        onPanResponderTerminationRequest: () => !fx.current.petting,
        onPanResponderGrant: (e) => {
          wake.current()
          start.current = drag.current
          touch.current = { x: e.nativeEvent.locationX, y: e.nativeEvent.locationY }
          stopHold()
          holdTimer.current = setTimeout(startPet, 420)
        },
        onPanResponderMove: (_, g) => {
          if (fx.current.petting) {
            fx.current.px = Math.max(-1, Math.min(1, ((touch.current.x + g.dx) / size.current.w) * 2 - 1))
            return
          }
          if (Math.abs(g.dx) > 6 || Math.abs(g.dy) > 6) stopHold()
          drag.current = start.current + g.dx * 0.012
        },
        onPanResponderRelease: (_, g) => {
          stopHold()
          if (fx.current.petting) endPet(true)
          else if (Math.abs(g.dx) < 6 && Math.abs(g.dy) < 6) tap(touch.current.y)
          drag.current = 0
        },
        onPanResponderTerminate: () => {
          stopHold()
          endPet(false)
          drag.current = 0
        },
      }),
    // handlers only read refs, so they are created once
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )
  useEffect(
    () => () => {
      stopHold()
      if (petTick.current) clearInterval(petTick.current)
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )
  const onA11y = (e: AccessibilityActionEvent) => {
    if (e.nativeEvent.actionName === 'activate') act('giggle')
    else if (e.nativeEvent.actionName === 'longpress') {
      live.current.onAction?.('pet')
      fx.current.pending = 'loved'
    }
  }
  const fallback = (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
      <Image source={FACES[`face-${mood}` as FaceKey] ?? FACES['face-happy']} style={{ width: 160, height: 125, borderRadius: 80 }} />
    </View>
  )
  return (
    <View
      style={style}
      {...pan.panHandlers}
      onLayout={(e) => {
        size.current = { w: Math.max(1, e.nativeEvent.layout.width), h: Math.max(1, e.nativeEvent.layout.height) }
      }}
      accessible={!!a11yLabel}
      accessibilityLabel={a11yLabel}
      accessibilityRole={a11yLabel ? 'button' : undefined}
      accessibilityActions={a11yLabel ? [{ name: 'activate' }, { name: 'longpress' }] : undefined}
      onAccessibilityAction={a11yLabel ? onA11y : undefined}
    >
      <GLBoundary fallback={fallback}>
        <NavContextReset>
        <Canvas
          camera={{ fov: 26, position: [0, 1.5, 8.6] }}
          gl={{ antialias: true }}
          frameloop={paused || bg || appLocked ? 'never' : 'demand'}
          onCreated={({ gl, camera }) => {
            gl.outputColorSpace = THREE.SRGBColorSpace
            // expo-gl can return no shader/program info log (e.g. right after the app resumes), and three's
            // shader check then calls .trim() on undefined inside the render loop, which crashes the app.
            gl.debug.checkShaderErrors = false
            // no dpr cap here: expo-gl's drawing buffer is fixed to the view size, so a lower dpr draws the scene
            // into the bottom-left corner only
            camera.lookAt(0, 1.28, 0)
          }}
          style={{ flex: 1 }}
        >
          {/* 30 fps is plenty for a plush idle and halves the GPU work (heat / battery) */}
          <FrameCap fps={idle ? 20 : 30} />
          <CameraFit bust={framing === 'bust'} top={wear.head === 'top-hat' || wear.head === 'golden-halo' ? 0.42 : wear.head ? 0.18 : 0} />
          <Suspense fallback={null}>
            <KiboModel mood={mood} shells={mini ? 18 : 30} drag={drag} fx={fx} pedestal={pedestal} intro={intro} onIntroDone={onIntroDone} outfit={wear} turnRef={turnRef} />
          </Suspense>
        </Canvas>
        </NavContextReset>
      </GLBoundary>
      {hearts.layer}
    </View>
  )
}
