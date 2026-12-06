import Svg, { Circle, Path, Rect } from 'react-native-svg'
import { C } from '@/constants/theme'
import { useDark } from '@/lib/theme-mode'

// Stroke icons, ported 1:1 from design/app.js so the app matches the approved design.
const P: Record<string, string[]> = {
  home: ['M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z'],
  compass: ['M15.6 8.4l-2.1 5.1-5.1 2.1 2.1-5.1z'],
  history: ['M12 7v5l3 2'],
  user: ['M4 21a8 8 0 0 1 16 0'],
  swap: ['M7 4v14M7 18l-3-3M7 18l3-3M17 20V6M17 6l-3 3M17 6l3 3'],
  target: [],
  shirt: ['M8 3l-5 3 2 5 3-1v11h8V10l3 1 2-5-5-3a4 4 0 0 1-8 0z'],
  bell: ['M6 16V11a6 6 0 0 1 12 0v5l2 2H4z', 'M10 21h4'],
  image: ['M4 5h16v14H4z', 'M4 16l5-5 4 4 3-3 4 4', 'M8.5 8.5h.01'],
  scan: ['M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M4 12h16'],
  shield: ['M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z', 'M9 12l2 2 4-4'],
  lock: ['M8 11V8a4 4 0 0 1 8 0v3'],
  check: ['M5 12l5 5 9-10'],
  flame: ['M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-4 2-7 2 1 3 3 3 5 1-2 1-6 1-9z'],
  wallet: ['M16 14h2M3 10h18'],
  plus: ['M12 5v14M5 12h14'],
  sparkle: ['M12 3l2.2 6.3L20 12l-5.8 2.7L12 21l-2.2-6.3L4 12l5.8-2.7z'],
  up: ['M12 19V5M5 12l7-7 7 7'],
  down: ['M12 5v14M5 12l7 7 7-7'],
  chev: ['M9 6l6 6-6 6'],
  chevd: ['M6 9l6 6 6-6'],
  back: ['M15 6l-6 6 6 6'],
  close: ['M6 6l12 12M18 6L6 18'],
  refund: ['M4 12a8 8 0 1 0 3-6.2M4 4v4h4', 'M12 8v4l3 2'],
  trophy: ['M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 20h8M10 17h4'],
  heart: ['M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z'],
  food: ['M5 11h14a7 7 0 0 1-14 0zM8 7c0-1 1-2 2-2M12 7c0-1.5 1-3 2.5-3M16 7c0-1 .8-2 1.8-2'],
  gift: ['M3 13h18M12 9v12M12 9c-2-4-6-4-6-1s6 1 6 1 6 2 6-1-4-3-6 1'],
  search: ['M20 20l-4-4'],
  star: ['M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z'],
  filter: ['M4 6h16M7 12h10M10 18h4'],
  gear: ['M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1L7 17M17 7l2.1-2.1'],
  copy: ['M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3'],
  globe: ['M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18'],
  eye: ['M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z'],
  qr: ['M14 14h3v3h-3zM20 14v.01M14 20h.01M17 17h4v4'],
  book: ['M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z', 'M4 19V5M9 8h6'],
  link: ['M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1', 'M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1'],
  finger: ['M7 11a5 5 0 0 1 10 0v2M12 11v5a6 6 0 0 1-1.5 4M9 13v2a8 8 0 0 1-1 4M15 14v1a9 9 0 0 1-.7 3.5M5 15a12 12 0 0 0 .6-3'],
  zap: ['M13 2L4 14h7l-1 8 9-12h-7z'],
  dollar: ['M12 2v20M17 6.5C16 5 14.2 4.5 12 4.5c-3 0-4.5 1.5-4.5 3.3 0 4.2 9.5 2.2 9.5 6.6 0 2-1.8 3.6-5 3.6-2.4 0-4.3-.8-5.2-2.4'],
  moon: ['M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z'],
  volume: ['M4 9h4l5-4v14l-5-4H4z', 'M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12'],
  help: ['M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5v.7M12 17h.01'],
  chat: ['M4 5h16v11H9l-5 4z'],
  doc: ['M6 3h8l5 5v13H6z', 'M14 3v5h5M9 13h6M9 17h6'],
  info: ['M12 11v6M12 7.5h.01'],
  logout: ['M15 4h4v16h-4M10 8l-4 4 4 4M6 12h11'],
  send: ['M4 12l16-8-6 16-3-7z', 'M11 13l9-9'],
  receive: ['M12 4v12M6 10l6 6 6-6M5 20h14'],
  external: ['M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5'],
  refresh: ['M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5'],
  share: ['M12 3v12M7 8l5-5 5 5M5 14v6h14v-6'],
}
// Extra shapes that are circles/rects in the source icons.
const CIRCLES: Record<string, [number, number, number][]> = {
  compass: [[12, 12, 9]],
  history: [[12, 12, 9]],
  user: [[12, 8, 4]],
  target: [[12, 12, 9], [12, 12, 5], [12, 12, 1.5]],
  search: [[11, 11, 7]],
  gear: [[12, 12, 3]],
  globe: [[12, 12, 9]],
  eye: [[12, 12, 3]],
  help: [[12, 12, 9]],
  info: [[12, 12, 9]],
}
const RECTS: Record<string, [number, number, number, number, number][]> = {
  lock: [[5, 11, 14, 10, 2]],
  wallet: [[3, 6, 18, 14, 3]],
  gift: [[3, 9, 18, 12, 2]],
  copy: [[8, 8, 12, 12, 2]],
  qr: [[3, 3, 7, 7, 1], [14, 3, 7, 7, 1], [3, 14, 7, 7, 1]],
}

export type IconName = keyof typeof P
export function Icon({ name, size = 22, color, stroke = 2.2, fill = 'none' }: { name: IconName; size?: number; color?: string; stroke?: number; fill?: string }) {
  useDark()
  color = color ?? C.ink
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round">
      {(CIRCLES[name] ?? []).map(([cx, cy, r], i) => <Circle key={`c${i}`} cx={cx} cy={cy} r={r} />)}
      {(RECTS[name] ?? []).map(([x, y, w, h, rx], i) => <Rect key={`r${i}`} x={x} y={y} width={w} height={h} rx={rx} />)}
      {P[name].map((d, i) => <Path key={i} d={d} fill={fill} />)}
    </Svg>
  )
}
