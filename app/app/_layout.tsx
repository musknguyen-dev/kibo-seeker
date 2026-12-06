import i18n, { deviceLang } from '@/i18n'
import { Fredoka_600SemiBold, Fredoka_700Bold } from '@expo-google-fonts/fredoka'
import { Nunito_600SemiBold, Nunito_700Bold, Nunito_800ExtraBold, Nunito_900Black } from '@expo-google-fonts/nunito'
import { useFonts } from 'expo-font'
import { Stack } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import { useEffect, useState } from 'react'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import 'react-native-reanimated'
import { AppProviders } from '@/components/app-providers'
import { LockGate } from '@/components/lock-gate'
import { ActivityWatcher } from '@/components/activity-watcher'
import { AlertWatcher } from '@/components/alert-watcher'
import '@/lib/alerts' // registers the background price-alert task at startup
import { DialogHost } from '@/components/dialog-host'
import { ToastHost } from '@/components/toast-host'
import { IntroSplash } from '@/components/intro-splash'
import { useSecurity } from '@/lib/security'
import { useSession } from '@/lib/session'
import { usePrefs } from '@/lib/prefs'
import { useThemeSync } from '@/lib/theme-mode'
import { clearImageCacheOnUpdate } from '@/lib/image-cache'

SplashScreen.preventAutoHideAsync().catch(() => {})

export default function RootLayout() {
  const [fontsLoaded] = useFonts({ Fredoka_600SemiBold, Fredoka_700Bold, Nunito_600SemiBold, Nunito_700Bold, Nunito_800ExtraBold, Nunito_900Black })
  const sessionReady = useSession((s) => s.ready)
  const securityReady = useSecurity((s) => s.ready)
  const [prefsReady, setPrefsReady] = useState(() => usePrefs.persist.hasHydrated())
  useEffect(() => (prefsReady ? undefined : usePrefs.persist.onFinishHydration(() => setPrefsReady(true))), [prefsReady])
  const ready = sessionReady && securityReady && prefsReady
  const dark = useThemeSync()
  const lang = usePrefs((s) => s.lang)
  useEffect(() => {
    const code = lang === 'system' ? deviceLang() : lang
    if (i18n.language !== code) i18n.changeLanguage(code)
  }, [lang])
  const [intro, setIntro] = useState(true)
  useEffect(() => {
    useSession.getState().load()
    useSecurity.getState().load()
    clearImageCacheOnUpdate()
  }, [])
  useEffect(() => {
    if (fontsLoaded && ready) SplashScreen.hideAsync().catch(() => {})
  }, [fontsLoaded, ready])
  if (!fontsLoaded || !ready) return null

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <AppProviders>
        <LockGate>
          <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
            <Stack.Screen name="index" />
            <Stack.Screen name="welcome" options={{ animation: 'fade' }} />
            <Stack.Screen name="create-wallet" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="connecting" options={{ animation: 'fade', gestureEnabled: false }} />
            <Stack.Screen name="secure" options={{ animation: 'fade' }} />
            <Stack.Screen name="hatch" options={{ animation: 'fade', gestureEnabled: false }} />
            <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
            <Stack.Screen name="level-up" options={{ presentation: 'transparentModal', animation: 'fade' }} />
          </Stack>
        </LockGate>
        <DialogHost />
        <ActivityWatcher />
        <AlertWatcher />
        <ToastHost />
        {intro ? <IntroSplash onDone={() => setIntro(false)} /> : null}
        <StatusBar style={dark ? 'light' : 'dark'} />
      </AppProviders>
    </GestureHandlerRootView>
  )
}
