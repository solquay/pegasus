/**
 * Key handling and the sealed box.
 *
 * Keys are ordinary Solana keypairs (Ed25519). A notice is sealed to the X25519
 * form of the board public key, so the same keypair both signs the transaction
 * and opens the box. Nothing here talks to the network.
 */
import sodium from "libsodium-wrappers";
import { Keypair } from "@solana/web3.js";
import bs58 from "bs58";

export type RawKeypair = {
  publicKey: string;
  secretKey: string;
};

/** Make a fresh keypair, both keys base58. */
export function keygen(): RawKeypair {
  const kp = Keypair.generate();
  return {
    publicKey: kp.publicKey.toBase58(),
    secretKey: bs58.encode(kp.secretKey),
  };
}

/** Rebuild a signing keypair from the stored form. */
export function toKeypair(raw: RawKeypair): Keypair {
  return Keypair.fromSecretKey(bs58.decode(raw.secretKey));
}

/** The X25519 pair behind an Ed25519 keypair. */
export async function toBoxKeys(raw: RawKeypair): Promise<{
  publicKey: Uint8Array;
  secretKey: Uint8Array;
}> {
  await sodium.ready;
  const edPub = bs58.decode(raw.publicKey);
  // libsodium wants the full 64-byte Ed25519 secret key here.
  const edSec = bs58.decode(raw.secretKey);
  return {
    publicKey: sodium.crypto_sign_ed25519_pk_to_curve25519(edPub),
    secretKey: sodium.crypto_sign_ed25519_sk_to_curve25519(edSec),
  };
}

/** Seal a string to a recipient. Only they can open it. */
export async function seal(plaintext: string, recipient: RawKeypair): Promise<string> {
  const box = await toBoxKeys(recipient);
  await sodium.ready;
  const sealed = sodium.crypto_box_seal(
    new Uint8Array(Buffer.from(plaintext, "utf8")),
    box.publicKey,
  );
  return bs58.encode(sealed);
}

/** Open a sealed box with the matching keypair. Throws if it is not ours. */
export async function open(box: string, holder: RawKeypair): Promise<string> {
  const keys = await toBoxKeys(holder);
  await sodium.ready;
  const plain = sodium.crypto_box_seal_open(bs58.decode(box), keys.publicKey, keys.secretKey);
  return Buffer.from(plain).toString("utf8");
}

/** Base58 encode, used for the memo payload and back. */
export function encode(bytes: Uint8Array): string {
  return bs58.encode(bytes);
}

export function decode(text: string): Uint8Array {
  return bs58.decode(text);
}

/**
 * Split a payload into pieces that fit a memo instruction.
 *
 * One memo can carry about 566 bytes before the transaction gets too big.
 * A payload normally fits in one piece; the helper exists so callers do not care.
 */
export function chunk(payload: string, size = 500): string[] {
  const out: string[] = [];
  for (let i = 0; i < payload.length; i += size) out.push(payload.slice(i, i + size));
  return out;
}
