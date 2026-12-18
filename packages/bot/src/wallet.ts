/**
 * The user's wallet.
 *
 * A twelve-word phrase, standard BIP-39, derived the way Solana wallets derive
 * (m/44'/501'/0'/0'). That means the phrase works if they ever import it into
 * Phantom or Solflare, so the wallet is really theirs.
 *
 * The phrase is shown once at creation. It is kept in the file so the pack can
 * carry it, but the prompt does not offer to show it again.
 */
import { Keypair, LAMPORTS_PER_SOL, PublicKey, type Connection } from "@solana/web3.js";
import { generateMnemonic, mnemonicToSeedSync, validateMnemonic } from "@scure/bip39";
import { wordlist } from "@scure/bip39/wordlists/english";
import { derivePath } from "ed25519-hd-key";
import bs58 from "bs58";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const DIR = join(homedir(), ".pegasus");
const PATH = "m/44'/501'/0'/0'";

export type StoredWallet = {
  address: string;
  secretKey: string;
  phrase: string;
  network: string;
  created: string;
};

export function walletPath(network: string): string {
  return join(DIR, `wallet-${network}.json`);
}

/** Keypair for a phrase, the same way Phantom does it. */
function fromPhrase(phrase: string): Keypair {
  const seed = mnemonicToSeedSync(phrase);
  const { key } = derivePath(PATH, Buffer.from(seed).toString("hex"));
  return Keypair.fromSeed(new Uint8Array(key));
}

function store(network: string, phrase: string): StoredWallet {
  const kp = fromPhrase(phrase);
  const wallet: StoredWallet = {
    address: kp.publicKey.toBase58(),
    secretKey: bs58.encode(kp.secretKey),
    phrase,
    network,
    created: new Date().toISOString(),
  };
  writeFileSync(walletPath(network), JSON.stringify(wallet, null, 2), { mode: 0o600 });
  return wallet;
}

/** Load the wallet for a network, or make one. */
export function loadWallet(network: string): {
  keypair: Keypair;
  wallet: StoredWallet;
  created: boolean;
} {
  mkdirSync(DIR, { recursive: true });
  const path = walletPath(network);

  if (existsSync(path)) {
    const raw = JSON.parse(readFileSync(path, "utf8")) as Partial<StoredWallet>;
    const keypair = raw.phrase && validateMnemonic(raw.phrase, wordlist)
      ? fromPhrase(raw.phrase)
      : Keypair.fromSecretKey(bs58.decode(raw.secretKey ?? ""));

    // Older files had no address or phrase. Fill them in once.
    const wallet: StoredWallet = {
      address: raw.address ?? keypair.publicKey.toBase58(),
      secretKey: raw.secretKey ?? bs58.encode(keypair.secretKey),
      phrase: raw.phrase ?? "",
      network,
      created: raw.created ?? new Date().toISOString(),
    };
    if (!raw.address) writeFileSync(path, JSON.stringify(wallet, null, 2), { mode: 0o600 });
    return { keypair, wallet, created: false };
  }

  const wallet = store(network, generateMnemonic(wordlist, 128));
  return { keypair: fromPhrase(wallet.phrase), wallet, created: true };
}

/** Current balance in SOL, to four places. */
export async function balance(connection: Connection, address: string): Promise<number> {
  const lamports = await connection.getBalance(new PublicKey(address), "confirmed");
  return Math.round((lamports / LAMPORTS_PER_SOL) * 10_000) / 10_000;
}

export const WALLET_DIR = DIR;
