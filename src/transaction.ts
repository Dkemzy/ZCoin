import { sha256, signMessage, verifyMessage } from "./crypto.js";

export interface Transaction {
  from: string | null;
  to: string;
  amount: string;
  nonce: number;
  timestamp: number;
  publicKey?: string;
  signature?: string;
}

export function transactionPayload(tx: Transaction): string {
  return JSON.stringify({
    from: tx.from, to: tx.to, amount: tx.amount,
    nonce: tx.nonce, timestamp: tx.timestamp
  });
}

export function transactionId(tx: Transaction): string {
  return sha256(transactionPayload(tx) + (tx.signature ?? ""));
}

export function createTransaction(
  to: string, amount: bigint, nonce: number, privateKey: string,
  publicKey: string
): Transaction {
  const tx: Transaction = {
    from: sha256(publicKey).slice(0, 40),
    to, amount: amount.toString(), nonce, timestamp: Date.now(),
    publicKey
  };
  tx.signature = signMessage(transactionPayload(tx), privateKey);
  return tx;
}

export function verifyTransactionSignature(tx: Transaction): boolean {
  if (!tx.from || !tx.publicKey || !tx.signature) return false;
  if (sha256(tx.publicKey).slice(0, 40) !== tx.from) return false;
  return verifyMessage(transactionPayload(tx), tx.signature, tx.publicKey);
}
