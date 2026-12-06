import { Redirect } from 'expo-router'
import { useSeekerWallet } from '@/components/seeker-wallet-provider'
import { useSecurity } from '@/lib/security'
import { useSession } from '@/lib/session'

// Entry router: no wallet → Welcome; wallet but no Kibo session → sign in; otherwise → tabs.
export default function Index() {
  const { account, restoring } = useSeekerWallet()
  const token = useSession((s) => s.token)
  const user = useSession((s) => s.user)
  const hasPin = useSecurity((s) => s.hasPin)
  if (restoring) return null
  if (!account) return <Redirect href="/welcome" />
  if (!token || user?.address !== account.address) return <Redirect href="/connecting" />
  if (!hasPin) return <Redirect href={{ pathname: '/secure', params: { next: 'tabs' } }} />
  return <Redirect href="/(tabs)" />
}
