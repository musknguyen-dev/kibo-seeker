import { ReactNode } from 'react'
import { Modal, Pressable, ScrollView, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import { Row, Txt } from '@/components/ui/kit'
import { C, F } from '@/constants/theme'
import { LANGS, deviceLang } from '@/i18n'
import { LangPref, ThemePref, usePrefs } from '@/lib/prefs'

/** Bottom sheet with a list of radio options (shared by the language and appearance pickers). */
export function OptionSheet<T extends string>({ visible, title, body, options, value, onPick, onClose }: {
  visible: boolean
  title: string
  body?: string
  options: { value: T; label: string; sub?: string; left?: ReactNode }[]
  value: T
  onPick: (v: T) => void
  onClose: () => void
}) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: C.scrim, justifyContent: 'flex-end' }}>
        <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel={title} />
        <SafeAreaView edges={['bottom']} style={{ backgroundColor: C.sheet, borderTopLeftRadius: 30, borderTopRightRadius: 30, padding: 18, gap: 10, maxHeight: '85%' }}>
          <View style={{ width: 44, height: 5, borderRadius: 3, backgroundColor: C.tintStrong, alignSelf: 'center' }} />
          <Txt style={{ fontFamily: F.displayBold, fontSize: 20 }}>{title}</Txt>
          {body ? <Txt v="small" color={C.muted}>{body}</Txt> : null}
          <ScrollView contentContainerStyle={{ gap: 8, paddingBottom: 4 }} showsVerticalScrollIndicator={false}>
            {options.map((o) => {
              const on = o.value === value
              return (
                <Pressable key={o.value} onPress={() => onPick(o.value)} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={o.label}>
                  <Row gap={12} style={{ padding: 14, borderRadius: 20, backgroundColor: C.surface, borderWidth: on ? 2 : 1, borderColor: on ? C.violet2 : C.line }}>
                    {o.left}
                    <View style={{ flex: 1 }}>
                      <Txt>{o.label}</Txt>
                      {o.sub ? <Txt v="small" color={C.muted}>{o.sub}</Txt> : null}
                    </View>
                    <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: on ? C.violet2 : C.tintStrong, alignItems: 'center', justifyContent: 'center' }}>
                      {on ? <View style={{ width: 11, height: 11, borderRadius: 6, backgroundColor: C.violet2 }} /> : null}
                    </View>
                  </Row>
                </Pressable>
              )
            })}
          </ScrollView>
        </SafeAreaView>
      </View>
    </Modal>
  )
}

/** Name of the language Kibo is showing (for the Profile row). */
export function useLangLabel() {
  const pref = usePrefs((s) => s.lang)
  const { t } = useTranslation()
  if (pref === 'system') return `${t('settings.system')} · ${LANGS.find((l) => l.code === deviceLang())?.name}`
  return LANGS.find((l) => l.code === pref)?.name ?? 'English'
}

export function LanguageSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { t } = useTranslation()
  const lang = usePrefs((s) => s.lang)
  const set = usePrefs((s) => s.set)
  const sys = LANGS.find((l) => l.code === deviceLang())?.name
  const options: { value: LangPref; label: string; sub?: string }[] = [
    { value: 'system', label: t('settings.systemLang'), sub: sys },
    ...LANGS.map((l) => ({ value: l.code as LangPref, label: l.name })),
  ]
  return (
    <OptionSheet
      visible={visible}
      title={t('settings.language')}
      body={t('settings.languageBody')}
      options={options}
      value={lang}
      onPick={(v) => {
        set({ lang: v })
        onClose()
      }}
      onClose={onClose}
    />
  )
}

const SWATCH: Record<ThemePref, [string, string]> = { system: ['#ece7f4', '#1b1634'], light: ['#ece7f4', '#ece7f4'], dark: ['#1b1634', '#1b1634'] }
function Swatch({ v }: { v: ThemePref }) {
  const [a, b] = SWATCH[v]
  return (
    <View style={{ width: 36, height: 36, borderRadius: 12, overflow: 'hidden', flexDirection: 'row', borderWidth: 1, borderColor: C.tintStrong }}>
      <View style={{ flex: 1, backgroundColor: a }} />
      <View style={{ flex: 1, backgroundColor: b }} />
    </View>
  )
}

export function AppearanceSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { t } = useTranslation()
  const theme = usePrefs((s) => s.theme)
  const set = usePrefs((s) => s.set)
  const options = (['system', 'light', 'dark'] as const).map((v) => ({ value: v, label: t(`settings.${v}`), sub: t(`settings.${v}Sub`), left: <Swatch v={v} /> }))
  return (
    <OptionSheet
      visible={visible}
      title={t('settings.appearance')}
      body={t('settings.appearanceBody')}
      options={options}
      value={theme}
      onPick={(v) => {
        set({ theme: v })
        onClose()
      }}
      onClose={onClose}
    />
  )
}
