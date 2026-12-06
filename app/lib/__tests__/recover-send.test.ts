import { describe, expect, it } from 'vitest'
import { pickByBlockhash, wireBlockhash } from '../solana/recover-send'

// A real devnet KIBO transfer captured from the MWA Fake Wallet (public test data).
const WIRE = Uint8Array.from(Buffer.from('AcdgSP0Tqsz5CIotMuVKBJAHSa0jDMH5biK8ZGaepxdMOzLecQFusBXi6w0sCUWDvlJjjGp+9rMFY6dOutNqQQeAAQAGCSUYs1WjCzrWk89DDQAcEngKuxHFxab/8GkHVkI1PRskqYbzxNruXg/Y1K3vyRLNxAzseBnNXVmYHL6P/cnxO8jLaJfo4lLSd0NMrNxrqx4RSglk1CxKHxeuFLm1dWhmXwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAGVXylEYUwj4786fek7X+x8rwE3nmHIY2hlcSCYHta8QsMd0V+Av78F2++JS5S1bFWxL3D2TivyDxiGwzJKE9+oyXJY9OJInxuz0QKRSODYMLWhOZ2v8QhASOe9jb6fhZAwZGb+UhFzL/7K26csOb57yM5bvF9xJrLEObOkAAAAAG3fbh12Whk9nL4UbO63msHLSF7V9bN5E6jPWFfv8AqaIb4WQMkgd7jmANHVEkmIDxLkONuFCWB10gwyCa4U10BAcABQIrFwAABwAJA4gTAAAAAAAABgYAAgUEAwgBAQgEAQQCAAoMAIeTAwAAAAAGAA==', 'base64'))

describe('recover-send', () => {
  it('reads the blockhash a wire transaction was built with', () => {
    const bh = wireBlockhash(WIRE)
    expect(bh).toMatch(/^[1-9A-HJ-NP-Za-km-z]{32,44}$/)
  })
  it('returns null for garbage bytes', () => {
    expect(wireBlockhash(new Uint8Array([1, 2, 3]))).toBeNull()
  })
  it('picks the landed signature with the same blockhash and no error', () => {
    const rows = [
      { signature: 'a', blockhash: 'X', err: null },
      { signature: 'b', blockhash: 'Y', err: { InstructionError: [0, 'x'] } },
      { signature: 'c', blockhash: 'Y', err: null },
    ]
    expect(pickByBlockhash(rows, 'Y')).toBe('c')
    expect(pickByBlockhash(rows, 'Z')).toBeNull()
  })
})
