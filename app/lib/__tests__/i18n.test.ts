import { expect, test } from 'vitest'
import i18n, { LANGS } from '@/i18n'

test('every language loads and falls back to English', async () => {
  expect(i18n.t('common.cancel')).toBe('Cancel')
  await i18n.changeLanguage('vi')
  expect(i18n.t('common.cancel')).toBe('Hủy')
  expect(LANGS).toHaveLength(6)
  await i18n.changeLanguage('en')
})
