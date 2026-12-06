// Design tokens, mirrored from design/style.css (deep, calm palette).
// Colours that depend on light/dark live in LIGHT/DARK; `C` is a live object that applyTheme() swaps in place,
// so every `C.x` read at render time follows the theme (components re-render via the 'themeChanged' i18n event).
const BASE = {
  white: '#ffffff',
  violet1: '#8d7ae8',
  gold1: '#f9d77c',
  gold2: '#e9a432',
  goldInk: '#5a3300',
  mint1: '#73d6ad',
  mint2: '#239c76',
  coral1: '#f1a08d',
  coral2: '#d95f50',
  up: '#1b9468',
  down: '#d4553f',
  night1: '#1b1634',
  night2: '#211a42',
  night3: '#16122b',
  nightText: '#f3effa',
  nightMuted: 'rgba(236,230,250,0.62)',
}
const LIGHT = {
  ink: '#221c38', // main text
  muted: '#6a6482', // secondary text
  violet2: '#5844c8',
  violet3: '#3a2b94', // violet text / accents on light surfaces
  gold3: '#a96d12',
  mint3: '#156e54',
  coral3: '#a63f35',
  rise: '#1b9468', // value went up (green)
  fall: '#d4453a', // value went down (red)
  line: 'rgba(34,28,56,0.07)', // hairlines
  glassTop: 'rgba(255,255,255,0.72)',
  glassBottom: 'rgba(255,255,255,0.38)',
  glassEdge: 'rgba(255,255,255,0.85)',
  surface: '#ffffff', // solid cards, inputs, selected segment
  surfaceAlt: '#f4f1fa', // a step down from surface
  tint: 'rgba(34,28,56,0.06)', // subtle fills: segmented tracks, empty bars, chips
  tintStrong: 'rgba(34,28,56,0.14)', // toggle off, empty dots, borders
  chip: 'rgba(255,255,255,0.75)', // translucent pill on a backdrop
  sheet: '#f6f3fb', // bottom sheets / modal cards
  scrim: 'rgba(20,14,40,0.45)', // behind modals
  shadow: 'rgba(58,43,148,0.35)',
}
type Palette = typeof LIGHT
const DARK: Palette = {
  ink: '#f1edfb',
  muted: 'rgba(226,219,246,0.66)',
  violet2: '#8b78ee',
  violet3: '#c9bcff',
  gold3: '#f3c463',
  mint3: '#7fe0b6',
  coral3: '#ff9d8c',
  rise: '#5fd9a0',
  fall: '#ff7468',
  line: 'rgba(255,255,255,0.09)',
  glassTop: 'rgba(58,48,108,0.78)',
  glassBottom: 'rgba(36,29,72,0.62)',
  glassEdge: 'rgba(255,255,255,0.12)',
  surface: '#2b2452',
  surfaceAlt: '#221c43',
  tint: 'rgba(255,255,255,0.07)',
  tintStrong: 'rgba(255,255,255,0.16)',
  chip: 'rgba(255,255,255,0.1)',
  sheet: '#1e1940',
  scrim: 'rgba(0,0,0,0.6)',
  shadow: 'rgba(0,0,0,0.55)',
}
export const C: typeof BASE & Palette = { ...BASE, ...LIGHT }

export const F = {
  display: 'Fredoka_600SemiBold',
  displayBold: 'Fredoka_700Bold',
  body: 'Nunito_700Bold',
  bodyHeavy: 'Nunito_800ExtraBold',
  bodyBlack: 'Nunito_900Black',
  bodyRegular: 'Nunito_600SemiBold',
} as const

export type Tone = 'violet' | 'gold' | 'mint' | 'coral' | 'glass' | 'glassDark'

export const TONES: Record<Tone, { a: string; b: string; edge: string; text: string; glow: string }> = {
  violet: { a: '#8f7de6', b: '#5541c2', edge: '#352688', text: '#ffffff', glow: 'rgba(70,50,170,0.45)' },
  gold: { a: '#f7d983', b: '#e3a03a', edge: '#9f6812', text: '#5a3300', glow: 'rgba(200,130,30,0.45)' },
  mint: { a: '#6fcfa6', b: '#21946f', edge: '#13654c', text: '#ffffff', glow: 'rgba(30,140,100,0.45)' },
  coral: { a: '#ee9f8c', b: '#cf5949', edge: '#93372e', text: '#ffffff', glow: 'rgba(190,80,60,0.45)' },
  glass: { a: '#ffffff', b: '#eee9f8', edge: '#cfc5e8', text: '#221c38', glow: 'rgba(90,60,170,0.25)' }, // swapped in dark mode
  // Solid colours: a translucent face would let the darker edge layer show through and look grey.
  glassDark: { a: '#4b4080', b: '#352b62', edge: '#1c1538', text: '#ffffff', glow: 'rgba(0,0,0,0.45)' },
}

// Screen backgrounds: soft blobs over a base colour (same recipes as the design).
type BackdropRecipe = { base: string; blobs: [string, string, string, string] }
const LIGHT_BACKDROPS = {
  sky: { base: '#ebe5f3', blobs: ['#ead3e4', '#cfdcf0', '#efdcc8', '#d8cdee'] },
  candy: { base: '#ece7f4', blobs: ['#ecd0e3', '#cfdff0', '#d3ece2', '#e3d8f3'] },
  dusk: { base: '#efe7f2', blobs: ['#f3e2bd', '#ecc9d8', '#d2c6ef', '#f0dcc8'] },
  danger: { base: '#f4ebe8', blobs: ['#efc6bb', '#efd9b8', '#f1d4cc', '#eedfd2'] },
} satisfies Record<string, BackdropRecipe>
// Dark mode versions of the light backdrops: same hue families, night base.
const DARK_LIGHTS: typeof LIGHT_BACKDROPS = {
  sky: { base: '#151129', blobs: ['#4a2f6e', '#24467a', '#5a4026', '#352a72'] },
  candy: { base: '#15112a', blobs: ['#55305f', '#22486f', '#1f5a4a', '#3d2f78'] },
  dusk: { base: '#17112a', blobs: ['#5e4a22', '#5a2c48', '#33297a', '#5a3a2a'] },
  danger: { base: '#1c1122', blobs: ['#6b2c26', '#5e4220', '#5c2a2c', '#4a2f3a'] },
}
export const BACKDROPS: Record<keyof typeof LIGHT_BACKDROPS | 'night' | 'royal' | 'deep', BackdropRecipe> = {
  ...LIGHT_BACKDROPS,
  night: { base: '#15112a', blobs: ['#40319a', '#7e3a6e', '#24578f', '#2c2160'] },
  royal: { base: '#2f2272', blobs: ['#e8c46e', '#6650c9', '#4b38a8', '#8a6fe0'] },
  deep: { base: '#1b1634', blobs: ['#5a48a8', '#7a3f6c', '#2a4f86', '#3a2c78'] },
}
export type Backdrop = keyof typeof BACKDROPS
export const DARK_BACKDROPS: Backdrop[] = ['night', 'royal', 'deep']

const GLASS_LIGHT = { ...TONES.glass }
const GLASS_DARK = { a: '#463c7c', b: '#332a62', edge: '#1b1538', text: '#f1edfb', glow: 'rgba(0,0,0,0.4)' }

/** True while the dark palette is active. */
export let themeIsDark = false
/** Swap every theme-dependent token in place. Callers must trigger a re-render (see lib/theme-mode.ts). */
export function applyTheme(dark: boolean) {
  themeIsDark = dark
  Object.assign(C, dark ? DARK : LIGHT)
  Object.assign(TONES.glass, dark ? GLASS_DARK : GLASS_LIGHT)
  const src = dark ? DARK_LIGHTS : LIGHT_BACKDROPS
  for (const k of Object.keys(src) as (keyof typeof LIGHT_BACKDROPS)[]) BACKDROPS[k] = src[k]
}
