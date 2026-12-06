import { Image } from 'expo-image'
import type { StyleProp, ImageStyle } from 'react-native'
import { GAME_ICONS, GameIconName } from './game-icons'

export type { GameIconName }

/**
 * Painted game-style icon (gflow art, transparent PNG). Use for content icons (tabs, features, settings);
 * keep the stroke <Icon> only for small UI glyphs (chevrons, close, check, copy, search).
 * `dim` greys it out for inactive tabs.
 */
export function GameIcon({ name, size = 28, dim = false, style }: { name: GameIconName; size?: number; dim?: boolean; style?: StyleProp<ImageStyle> }) {
  return (
    <Image
      source={GAME_ICONS[name]}
      style={[{ width: size, height: size, opacity: dim ? 0.55 : 1 }, dim && { filter: 'grayscale(0.6)' } as any, style]}
      contentFit="contain"
      cachePolicy="memory"
      accessible={false}
    />
  )
}
