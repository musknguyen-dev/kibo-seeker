import type { SeekerSignInPayload } from '@solana-mobile/seeker-connect-react-native'
import { fromUint8Array } from 'js-base64'
import type { SeekerWalletContextValue } from '@/components/seeker-wallet-provider'
import { api } from '@/lib/api'
import { useSession, SessionUser } from '@/lib/session'
import i18n from '@/i18n'

/**
 * Sign In With Solana against the Kibo Worker:
 * server issues a single-use nonce → wallet signs the SIWS message → server verifies signature, domain and nonce.
 * Signing a SIWS message is free and cannot move funds.
 */
export async function signInWithKibo(wallet: SeekerWalletContextValue, address: string) {
  const input = await api<SeekerSignInPayload & { domain: string; nonce: string }>('/auth/nonce', { body: { address }, auth: false })
  const out = await wallet.signIn(input)
  if (out.address !== address) throw new Error(i18n.t('auth.wrongAccount'))
  const res = await api<{ token: string; user: { wallet?: string; address?: string; sgtMint?: string | null } }>('/auth/verify', {
    auth: false,
    body: {
      input,
      output: {
        account: { address: out.address, publicKey: fromUint8Array(out.publicKey) },
        signedMessage: fromUint8Array(out.signedMessage),
        signature: fromUint8Array(out.signature),
      },
    },
  })
  // The server names the field `wallet`; the app keys the session by `address`. Normalise here so the
  // session always matches the connected wallet (a mismatch sends the user back to sign in).
  const user: SessionUser = { address: res.user?.wallet ?? res.user?.address ?? address, sgtMint: res.user?.sgtMint ?? null }
  await useSession.getState().set(res.token, user)
  return user
}
