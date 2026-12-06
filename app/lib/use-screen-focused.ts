import { useFocusEffect } from 'expo-router'
import { useCallback, useState } from 'react'

/**
 * true while this screen is the one on top. Tabs and stacked screens stay mounted underneath, so anything
 * that animates every frame (the 3D Kibo) should pause when this is false: hidden screens otherwise keep
 * drawing and heating the phone.
 */
export function useScreenFocused() {
  const [focused, setFocused] = useState(true)
  useFocusEffect(useCallback(() => {
    setFocused(true)
    return () => setFocused(false)
  }, []))
  return focused
}
