import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { PropsWithChildren } from 'react'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { SeekerWalletProvider } from '@/components/seeker-wallet-provider'
import { AppConfig } from '@/constants/app-config'
import { usePrefs } from '@/lib/prefs'

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 2, staleTime: 15_000 } },
})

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
