import { useEffect, useMemo } from 'react'
import { buildPiece, Outfit, OutfitSlot } from './outfit-3d'

const SLOTS: OutfitSlot[] = ['back', 'neck', 'face', 'head']
export type OutfitTicks = { current: Map<string, (t: number) => void> }

/**
 * Renders the worn pieces inside Kibo's body group (no hooks from R3F here, so the same file works with the
 * native and the web Canvas). Animated pieces register a tick that KiboModel calls every frame.
 */
export function OutfitLayer({ outfit, ticks }: { outfit?: Outfit; ticks: OutfitTicks }) {
  if (!outfit) return null
  return <>{SLOTS.map((s) => (outfit[s] ? <PieceNode key={`${s}:${outfit[s]}`} id={outfit[s]!} slot={s} ticks={ticks} /> : null))}</>
}

function PieceNode({ id, slot, ticks }: { id: string; slot: OutfitSlot; ticks: OutfitTicks }) {
  const piece = useMemo(() => buildPiece(id), [id])
  useEffect(() => {
    if (piece?.tick) ticks.current.set(slot, piece.tick)
    return () => {
      ticks.current.delete(slot)
      piece?.dispose()
    }
  }, [piece, slot, ticks])
  return piece ? <primitive object={piece.group} /> : null
}
