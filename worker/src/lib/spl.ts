// Minimal SPL Token helpers (raw instructions) for paying rewards from the Kibo authority on DEVNET.
// Kept dependency-free on purpose: only the three instructions we need, encoded by hand and unit-tested.
import { publicKey, publicKeyBytes, transactionBuilder, type PublicKey, type Umi } from '@metaplex-foundation/umi';
import { getBase58Decoder } from '@solana/kit';
import { transferData } from '../routes/faucet';

export const TOKEN_PROGRAM = publicKey('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA');
export const ATA_PROGRAM = publicKey('ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL');
export const SYSTEM_PROGRAM = publicKey('11111111111111111111111111111111');

export function findAta(umi: Umi, owner: PublicKey, mint: PublicKey): PublicKey {
  return umi.eddsa.findPda(ATA_PROGRAM, [publicKeyBytes(owner), publicKeyBytes(TOKEN_PROGRAM), publicKeyBytes(mint)])[0];
}

/** MintTo: tag 7 + u64 amount (little endian). */
export function mintToData(amount: bigint): Uint8Array {
  const d = new Uint8Array(9);
  d[0] = 7;
  new DataView(d.buffer).setBigUint64(1, amount, true);
  return d;
}

/** Sends `amount` (raw units) of `mint` to `owner`, creating their token account if needed. Authority pays. */
export async function mintRewardTokens(umi: Umi, owner: string, mint: string, amount: bigint): Promise<string> {
  const ownerPk = publicKey(owner);
  const mintPk = publicKey(mint);
  const ata = findAta(umi, ownerPk, mintPk);
  const payer = umi.identity;
  const sig = await transactionBuilder()
    .add({
      instruction: {
        programId: ATA_PROGRAM,
        keys: [
          { pubkey: payer.publicKey, isSigner: true, isWritable: true },
          { pubkey: ata, isSigner: false, isWritable: true },
          { pubkey: ownerPk, isSigner: false, isWritable: false },
          { pubkey: mintPk, isSigner: false, isWritable: false },
          { pubkey: SYSTEM_PROGRAM, isSigner: false, isWritable: false },
          { pubkey: TOKEN_PROGRAM, isSigner: false, isWritable: false },
        ],
        data: Uint8Array.of(1), // CreateIdempotent
      },
      signers: [payer],
      bytesCreatedOnChain: 165,
    })
    .add({
      instruction: {
        programId: TOKEN_PROGRAM,
        keys: [
          { pubkey: mintPk, isSigner: false, isWritable: true },
          { pubkey: ata, isSigner: false, isWritable: true },
          { pubkey: payer.publicKey, isSigner: true, isWritable: false },
        ],
        data: mintToData(amount),
      },
      signers: [payer],
      bytesCreatedOnChain: 0,
    })
    .send(umi, { commitment: 'confirmed' });
  return getBase58Decoder().decode(sig);
}

/** Plain SOL transfer from the authority. */
export async function sendSol(umi: Umi, to: string, lamports: bigint): Promise<string> {
  const sig = await transactionBuilder()
    .add({
      instruction: {
        programId: SYSTEM_PROGRAM,
        keys: [
          { pubkey: umi.identity.publicKey, isSigner: true, isWritable: true },
          { pubkey: publicKey(to), isSigner: false, isWritable: true },
        ],
        data: transferData(lamports),
      },
      signers: [umi.identity],
      bytesCreatedOnChain: 0,
    })
    .send(umi, { commitment: 'confirmed' });
  return getBase58Decoder().decode(sig);
}
