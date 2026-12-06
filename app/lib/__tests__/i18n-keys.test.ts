import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import i18n, { LANGS } from '@/i18n'

// Every literal t('a.b') / i18n.t('a.b') key used in the app must exist in English,
// and every language must have the same keys as English.
const ROOT = join(__dirname, '..', '..')
function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f)
    if (statSync(p).isDirectory()) return f === '__tests__' ? [] : files(p)
    return /\.tsx?$/.test(f) ? [p] : []
  })
}
function flat(o: object, pre = ''): string[] {
  return Object.entries(o).flatMap(([k, v]) => (typeof v === 'object' ? flat(v, `${pre}${k}.`) : [`${pre}${k}`]))
}
const bundle = (l: string) => i18n.getResourceBundle(l, 'translation') as object

test('every key used in code exists in English', () => {
  const en = new Set(flat(bundle('en')).map((k) => k.replace(/_(one|other)$/, '')))
  const missing: string[] = []
  for (const f of ['app', 'components', 'lib'].flatMap((d) => files(join(ROOT, d)))) {
    const src = readFileSync(f, 'utf8')
    for (const m of src.matchAll(/\bt\(\s*'([a-zA-Z0-9_.]+)'/g)) if (m[1].includes('.') && !en.has(m[1])) missing.push(`${f.slice(ROOT.length)}: ${m[1]}`)
  }
  expect(missing).toEqual([])
})

test('all languages have the same keys as English', () => {
  const en = flat(bundle('en')).sort()
  for (const { code } of LANGS) expect({ code, keys: flat(bundle(code)).sort() }).toEqual({ code, keys: en })
})
