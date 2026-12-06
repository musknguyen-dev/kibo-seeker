import { useThree } from '@react-three/fiber/native'
import { useEffect } from 'react'

/**
 * Battery / heat saver for R3F scenes. Use it inside a <Canvas frameloop="demand">: it asks for a new frame
 * at most `fps` times a second instead of the display's 60–120 Hz. A plush idle animation looks the same at
 * 30 fps and costs half the GPU work (the fur is drawn as ~30 shells, so every frame is expensive).
 * Raise `fps` only for short, fast moments (a pack being torn open).
 * (Web preview build: frame-cap.web.tsx, same code with the browser renderer.)
 */
export function FrameCap({ fps = 30 }: { fps?: number }) {
  const invalidate = useThree((s) => s.invalidate)
  useEffect(() => {
    const gap = 1000 / fps - 1
    let last = 0
    let id = 0
    const tick = (t: number) => {
      id = requestAnimationFrame(tick)
      if (t - last >= gap) {
        last = t
        invalidate()
      }
    }
    id = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(id)
  }, [fps, invalidate])
  return null
}
