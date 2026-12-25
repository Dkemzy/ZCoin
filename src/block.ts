import { sha256 } from "./crypto.js";
import type { Transaction } from "./transaction.js";

export interface Block {
  height: number;
  timestamp: number;
  previousHash: string;
  nonce: number;
  difficulty: number;
  transactions: Transaction[];
  hash: string;
}

export function blockHeader(block: Omit<Block, "hash">): string {
  return JSON.stringify({
    height: block.height,
    timestamp: block.timestamp,
    previousHash: block.previousHash,
    nonce: block.nonce,
    difficulty: block.difficulty,
    transactions: block.transactions
  });
}

export function calculateBlockHash(block: Omit<Block, "hash">): string {
  return sha256(blockHeader(block));
}

export function mineBlock(block: Omit<Block, "hash">): Block {
  let nonce = 0;
  let hash = "";
  const target = "0".repeat(block.difficulty);
  do {
    hash = calculateBlockHash({ ...block, nonce });
    if (hash.startsWith(target)) break;
    nonce++;
  } while (true);
  return { ...block, nonce, hash };
}
