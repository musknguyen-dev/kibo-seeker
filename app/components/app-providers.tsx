import { focusManager, QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AppState, Platform } from 'react-native'
import { PropsWithChildren } from 'react'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { SeekerWalletProvider } from '@/components/seeker-wallet-provider'
import { AppConfig } from '@/constants/app-config'
import { usePrefs } from '@/lib/prefs'

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 2, staleTime: 15_000 } },
})

// React Query only knows the app is in the background if we tell it: then every refetchInterval pauses
// (no network or CPU while the phone is in a pocket) and data refreshes once on return.
if (Platform.OS !== 'web') {
  focusManager.setEventListener((setFocused) => {
    const sub = AppState.addEventListener('change', (s) => setFocused(s === 'active'))
    return () => sub.remove()
  })
}

export function AppProviders({ children }: PropsWithChildren) {
  const netIndex = usePrefs((s) => s.netIndex)
  const cluster = AppConfig.networks[netIndex] ?? AppConfig.networks[0]
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <SeekerWalletProvider key={cluster.id} cluster={cluster} identity={AppConfig.identity}>
          {children}
        </SeekerWalletProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  )
}
export { queryClient }
