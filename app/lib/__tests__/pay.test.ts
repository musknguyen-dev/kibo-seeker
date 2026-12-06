import { describe, expect, it } from 'vitest'
import { buildPayUrl, parseQr } from '../solana/pay'

const A = '3yX3Dxws4nxfCEtP6kdhRXn39VdEi58fiKaEz9MrV7Cu'
const USDC = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'

describe('Solana Pay QR parsing', () => {
  it('bare address', () => {
    expect(parseQr(A)).toEqual({ kind: 'address', address: A })
  })
  it('full transfer request', () => {
    const r = parseQr(`solana:${A}?amount=0.25&spl-token=${USDC}&label=Coffee%20shop&message=Thanks`)
    expect(r).toEqual({ kind: 'pay', request: { recipient: A, amount: '0.25', splToken: USDC, label: 'Coffee shop', message: 'Thanks' } })
  })
  it('rejects bad amounts, bad tokens and http links', () => {
    expect(parseQr(`solana:${A}?amount=-1`).kind).toBe('unsupported')
    expect(parseQr(`solana:${A}?amount=1e9`).kind).toBe('unsupported')
    expect(parseQr(`solana:${A}?spl-token=nope`).kind).toBe('unsupported')
    expect(parseQr('solana:https%3A%2F%2Fexample.com%2Fpay').kind).toBe('unsupported')
    expect(parseQr('0x000000000000000000000000000000000000dEaD').kind).toBe('unsupported')
    expect(parseQr('hello').kind).toBe('unsupported')
  })
  it('round-trips what Receive builds', () => {
    const url = buildPayUrl({ recipient: A, amount: '1.5', splToken: USDC, label: 'Kibo' })
    expect(parseQr(url)).toEqual({ kind: 'pay', request: { recipient: A, amount: '1.5', splToken: USDC, label: 'Kibo' } })
  })
})
