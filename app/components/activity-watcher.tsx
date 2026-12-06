import * as WebBrowser from 'expo-web-browser'
import { useEffect, useRef } from 'react'
import { useSeekerWallet } from '@/components/seeker-wallet-provider'
import { AppConfig } from '@/constants/app-config'
import i18n from '@/i18n'
import { amount, short } from '@/lib/format'
import { useActivity } from '@/lib/hooks'
import { symbolOf } from '@/lib/solana/tokens'
import { notify } from '@/lib/notifications'

/**
 * Watches the wallet's recent activity and shows a toast when money arrives (incoming transfers only;
 * things you sent or swapped yourself already get their own toast). The first load only records what's there.
 */
export function ActivityWatcher() {
  const { account, chain } = useSeekerWallet()
  const activity = useActivity()
  const seen = useRef<Set<string> | null>(null)
  const owner = useRef<string | null>(null)

  useEffect(() => {
    const list = activity.data
    if (!list || !account) return
    if (owner.current !== account.address + chain) {
      owner.current = account.address + chain
      seen.current = null
    }
    if (!seen.current) {
      seen.current = new Set(list.map((a) => a.signature))
      return
    }
    for (const a of list) {
      if (seen.current.has(a.signature)) continue
      seen.current.add(a.signature)
      if (a.kind !== 'receive') continue
      const tok = a.tokens.find((t) => t.delta > 0)
      const what = tok
        ? `${amount(tok.delta)} ${symbolOf(tok.mint, chain)}`
        : `${amount(a.sol)} SOL`
      notify({
        type: 'receive',
        title: { k: 'incoming.received', p: { what } },
        body: a.counterparty ? { k: 'incoming.from', p: { who: short(a.counterparty) } } : undefined,
        sig: a.signature,
        chain,
        toast: 'success',
        icon: 'receive',
        action: { label: i18n.t('common.view'), onPress: () => WebBrowser.openBrowserAsync(AppConfig.explorer(a.signature, chain)) },
      })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activity.data, account?.address, chain])

  return null
}
