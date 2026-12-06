import {
  DappIdentity,
  SeekerConnect,
  SeekerSignInPayload,
  SeekerSignInResult,
  StoredAuthorization,
} from '@solana-mobile/seeker-connect-react-native'
import { Address, getBase58Decoder } from '@solana/kit'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Client, createDefaultClient, SolanaCluster } from '@wallet-ui/react-native-kit'
import { createContext, PropsWithChildren, useContext, useMemo } from 'react'
import { findLandedSignature } from '@/lib/solana/recover-send'

// Wallet access goes ONLY through Seeker Connect / Mobile Wallet Adapter. Kibo never sees keys.
export interface SeekerWalletAccount {
  address: Address
  label: string
}

export interface SeekerWalletContextValue {
  account?: SeekerWalletAccount
  /** true while a saved wallet authorization is being restored at launch */
  restoring: boolean
  chain: string
  cluster: SolanaCluster
  client: Client
  walletName?: string
  connect: () => Promise<SeekerWalletAccount>
  disconnect: () => Promise<void>
  identity: DappIdentity
  /** Wallet signs AND submits a fully built transaction (wire bytes). Returns the base58 signature. */
  signAndSend: (wireTransaction: Uint8Array) => Promise<string>
  /** Wallet signs without submitting (used when a third party lands it, e.g. Jupiter /execute). */
  signOnly: (wireTransaction: Uint8Array) => Promise<Uint8Array>
  signIn: (payload?: SeekerSignInPayload) => Promise<SeekerSignInResult>
  signMessages: (message: Uint8Array) => Promise<Uint8Array>
}

const SeekerWalletContext = createContext<SeekerWalletContextValue>({} as SeekerWalletContextValue)

export function useSeekerWallet() {
  return useContext(SeekerWalletContext)
}

export function SeekerWalletProvider({
  children,
  cluster,
  identity,
}: PropsWithChildren<{ cluster: SolanaCluster; identity: DappIdentity }>) {
  const chain = cluster.id
  const queryClient = useQueryClient()
  const queryKey = useMemo(() => ['seeker-authorization', chain], [chain])
  const { data: authorization, isLoading: restoring } = useQuery({
    queryKey,
    queryFn: async () => {
      await SeekerConnect.configure({ chain, identity })
      const restored = await SeekerConnect.restore()
      return restored?.chain === chain ? restored : null
    },
  })
  const client = useMemo(() => createDefaultClient(cluster), [cluster])

  const value = useMemo<SeekerWalletContextValue>(() => {
    const account = toAccount(authorization)

    async function seeker() {
      await SeekerConnect.configure({ chain, identity })
      return SeekerConnect
    }

    async function setAuthorization(next: StoredAuthorization | null) {
      await queryClient.cancelQueries({ queryKey })
      queryClient.setQueryData(queryKey, next)
    }

    function connected() {
      if (!account) throw new Error('Connect a wallet first')
      return account
    }

    return {
      account,
      restoring,
      chain,
      cluster,
      client,
      walletName: authorization?.walletUriBase,
      async connect() {
        const next = await (await seeker()).connect()
        await setAuthorization(next)
        return toAccount(next)!
      },
      async disconnect() {
        try {
          await (await seeker()).disconnect()
        } finally {
          await setAuthorization(null)
        }
      },
      identity,
      async signAndSend(wire) {
        connected()
        const { address } = connected()
        try {
          const [signature] = await (await seeker()).signAndSendTransactions([wire], { commitment: 'confirmed' })
          return getBase58Decoder().decode(signature)
        } catch (e) {
          // A wallet may report failure although the transaction landed. Never resend; just look for it on chain.
          if (/declin|reject|cancel/i.test(String((e as Error)?.message ?? e))) throw e
          const landed = await findLandedSignature(client.rpc, address, wire)
          if (landed) return landed
          throw e
        }
      },
      async signOnly(wire) {
        connected()
        const [signed] = await (await seeker()).signTransactions([wire])
        return signed
      },
      async signIn(payload) {
        const c = await seeker()
        const result = await c.signIn(payload)
        await setAuthorization(await c.restore())
        return result
      },
      async signMessages(message) {
        const { address } = connected()
        const [signed] = await (await seeker()).signMessages([address], [message])
        return signed
      },
    }
  }, [authorization, restoring, chain, client, cluster, identity, queryClient, queryKey])

  return <SeekerWalletContext.Provider value={value}>{children}</SeekerWalletContext.Provider>
}

function toAccount(authorization: StoredAuthorization | null | undefined): SeekerWalletAccount | undefined {
  const account = authorization?.accounts[0]
  return account ? { address: account.address as Address, label: account.label ?? account.address } : undefined
}
