// WEB PREVIEW ONLY (Metro picks this file for `expo start --web`; the Android app uses seeker-wallet-provider.tsx).
// The browser has no Mobile Wallet Adapter, so the preview uses a throwaway DEVNET demo wallet whose key is
// generated in the browser and kept in localStorage. It exists so the UI can be reviewed end to end on devnet.
// Never use it with real funds; the Android app never holds keys.
import type { DappIdentity, SeekerSignInPayload, SeekerSignInResult } from '@solana-mobile/seeker-connect-react-native'
import { createSignInMessage } from '@solana/wallet-standard-util'
import {
  Address,
  createKeyPairFromPrivateKeyBytes,
  getAddressFromPublicKey,
  getBase64EncodedWireTransaction,
  getTransactionDecoder,
  getTransactionEncoder,
  partiallySignTransaction,
  signBytes,
} from '@solana/kit'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Client, createDefaultClient, SolanaCluster } from '@wallet-ui/react-native-kit'
import { createContext, PropsWithChildren, useContext, useMemo } from 'react'

export interface SeekerWalletAccount {
  address: Address
  label: string
}
export interface SeekerWalletContextValue {
  account?: SeekerWalletAccount
  restoring: boolean
  chain: string
  cluster: SolanaCluster
  client: Client
  walletName?: string
  connect: () => Promise<SeekerWalletAccount>
  disconnect: () => Promise<void>
  identity: DappIdentity
  signAndSend: (wireTransaction: Uint8Array) => Promise<string>
  signOnly: (wireTransaction: Uint8Array) => Promise<Uint8Array>
  signIn: (payload?: SeekerSignInPayload) => Promise<SeekerSignInResult>
  signMessages: (message: Uint8Array) => Promise<Uint8Array>
}

const SeekerWalletContext = createContext<SeekerWalletContextValue>({} as SeekerWalletContextValue)
export function useSeekerWallet() {
  return useContext(SeekerWalletContext)
}

const SECRET_KEY = 'kibo.webpreview.secret.v1'
const CONNECTED_KEY = 'kibo.webpreview.connected.v1'

async function demoKeys() {
  let hex = localStorage.getItem(SECRET_KEY)
  if (!hex) {
    const b = crypto.getRandomValues(new Uint8Array(32))
    hex = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('')
    localStorage.setItem(SECRET_KEY, hex)
  }
  const bytes = new Uint8Array(hex.match(/.{2}/g)!.map((h) => parseInt(h, 16)))
  const keyPair = await createKeyPairFromPrivateKeyBytes(bytes)
  const address = await getAddressFromPublicKey(keyPair.publicKey)
  const publicKey = new Uint8Array(await crypto.subtle.exportKey('raw', keyPair.publicKey))
  return { keyPair, address, publicKey }
}

export function SeekerWalletProvider({ children, cluster, identity }: PropsWithChildren<{ cluster: SolanaCluster; identity: DappIdentity }>) {
  const chain = cluster.id
  const qc = useQueryClient()
  const queryKey = useMemo(() => ['webpreview-wallet', chain], [chain])
  const { data: account, isLoading: restoring } = useQuery({
    queryKey,
    queryFn: async () => {
      if (localStorage.getItem(CONNECTED_KEY) !== '1') return null
      const { address } = await demoKeys()
      return { address, label: 'Web preview wallet' } as SeekerWalletAccount
    },
  })
  const client = useMemo(() => createDefaultClient(cluster), [cluster])

  const value = useMemo<SeekerWalletContextValue>(() => {
    async function signWire(wire: Uint8Array) {
      const { keyPair } = await demoKeys()
      const tx = getTransactionDecoder().decode(wire)
      return partiallySignTransaction([keyPair], tx)
    }
    return {
      account: account ?? undefined,
      restoring,
      chain,
      cluster,
      client,
      walletName: 'Web preview (devnet demo key)',
      identity,
      async connect() {
        localStorage.setItem(CONNECTED_KEY, '1')
        const { address } = await demoKeys()
        const acc = { address, label: 'Web preview wallet' }
        qc.setQueryData(queryKey, acc)
        return acc
      },
      async disconnect() {
        localStorage.removeItem(CONNECTED_KEY)
        qc.setQueryData(queryKey, null)
      },
      async signAndSend(wire) {
        if (!chain.includes('devnet')) throw new Error('The web preview wallet only works on devnet.')
        const signed = await signWire(wire)
        const sig = await client.rpc.sendTransaction(getBase64EncodedWireTransaction(signed), { encoding: 'base64', preflightCommitment: 'confirmed' }).send()
        return sig as string
      },
      async signOnly(wire) {
        const signed = await signWire(wire)
        return new Uint8Array(getTransactionEncoder().encode(signed))
      },
      async signIn(payload) {
        const { keyPair, address, publicKey } = await demoKeys()
        const input = { ...payload, address, domain: payload?.domain ?? new URL(identity.uri).host } as any
        const message = createSignInMessage(input)
        const signature = await signBytes(keyPair.privateKey, message)
        return { address, publicKey, signedMessage: message, signature: new Uint8Array(signature) }
      },
      async signMessages(message) {
        const { keyPair } = await demoKeys()
        return new Uint8Array(await signBytes(keyPair.privateKey, message))
      },
    }
  }, [account, restoring, chain, cluster, client, identity, qc, queryKey])

  return <SeekerWalletContext.Provider value={value}>{children}</SeekerWalletContext.Provider>
}

