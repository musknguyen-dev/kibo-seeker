import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import { getLocales } from 'expo-localization'
import core from './parts/core'
import main from './parts/main'
import pay from './parts/pay'
import trade from './parts/trade'
import onboard from './parts/onboard'
import pet from './parts/pet'
import notifs from './parts/notifs'
import chart from './parts/chart'
import outfit from './parts/outfit'
import kibohome from './parts/kibohome'
import gacha from './parts/gacha'
import alerts from './parts/alerts'

// Kibo speaks 6 languages. Strings live in i18n/parts/<area>.ts, each exporting { en, vi, es, zh, ja, ko }.
// English is the fallback for any missing key.
export const LANGS = [
  { code: 'en', name: 'English' },
  { code: 'vi', name: 'Tiếng Việt' },
  { code: 'es', name: 'Español' },
  { code: 'zh', name: '简体中文' },
  { code: 'ja', name: '日本語' },
  { code: 'ko', name: '한국어' },
] as const
export type LangCode = (typeof LANGS)[number]['code']
type Dict = { [k: string]: string | Dict }
type Part = Partial<Record<LangCode, Dict>> & { en: Dict }

// Add new area files here.
const PARTS: Part[] = [core, main, pay, trade, onboard, pet, notifs, chart, outfit, kibohome, gacha, alerts]

function merge(a: Dict, b: Dict): Dict {
  const out: Dict = { ...a }
  for (const [k, v] of Object.entries(b)) out[k] = typeof v === 'object' && typeof out[k] === 'object' ? merge(out[k] as Dict, v) : v
  return out
}
const resources = Object.fromEntries(
  LANGS.map(({ code }) => [code, { translation: PARTS.reduce<Dict>((acc, p) => (p[code] ? merge(acc, p[code]!) : acc), {}) }]),
)

/** The phone's language if Kibo supports it, else English. */
export function deviceLang(): LangCode {
  try {
    const code = (getLocales()[0]?.languageCode ?? 'en').toLowerCase()
    return (LANGS.find((l) => l.code === code)?.code ?? 'en') as LangCode
  } catch {
    return 'en'
  }
}

i18n.use(initReactI18next).init({
  resources,
  lng: deviceLang(),
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
  returnNull: false,
  // 'themeChanged' is emitted by lib/theme-mode.ts so every useTranslation() user re-renders on a theme switch too.
  react: { bindI18n: 'languageChanged themeChanged' },
})

export default i18n
