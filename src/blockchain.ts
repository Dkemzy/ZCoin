import { Block, calculateBlockHash, mineBlock } from "./block.js";
import { blockReward, INITIAL_DIFFICULTY, MAX_SUPPLY } from "./consensus.js";
import { sha256 } from "./crypto.js";
import {
  Transaction, transactionId, verifyTransactionSignature
} from "./transaction.js";

export class Blockchain {
  readonly chain: Block[] = [];
  readonly pending: Transaction[] = [];
  readonly balances = new Map<string, bigint>();
  readonly nonces = new Map<string, number>();
  totalMinted = 0n;

  constructor() {
    const genesis = mineBlock({
      height: 0, timestamp: 0, previousHash: "0".repeat(64),
      nonce: 0, difficulty: INITIAL_DIFFICULTY, transactions: []
    });
    this.chain.push(genesis);
  }

  get height(): number { return this.chain.length - 1; }
  get tip(): Block { return this.chain[this.chain.length - 1]!; }

  balanceOf(address: string): bigint {
    return this.balances.get(address) ?? 0n;
  }

  nextNonce(address: string): number {
    return this.nonces.get(address) ?? 0;
  }

  addTransaction(tx: Transaction): string {
    if (!tx.from) throw new Error("Only the protocol can create coinbase transactions.");
    const amount = BigInt(tx.amount);
    if (amount <= 0n) throw new Error("Transaction amount must be positive.");
    if (!/^[0-9a-f]{40}$/.test(tx.to)) throw new Error("Recipient address is invalid.");
    if (!verifyTransactionSignature(tx)) throw new Error("Invalid transaction signature.");
    if (tx.nonce !== this.nextNonce(tx.from) +
      this.pending.filter(p => p.from === tx.from).length) {
      throw new Error("Invalid transaction nonce.");
    }
    const alreadyPending = this.pending
      .filter(p => p.from === tx.from)
      .reduce((sum, p) => sum + BigInt(p.amount), 0n);
    if (this.balanceOf(tx.from) < alreadyPending + amount) {
      throw new Error("Insufficient available balance.");
    }
    const id = transactionId(tx);
    if (this.pending.some(p => transactionId(p) === id)) throw new Error("Duplicate transaction.");
    this.pending.push(tx);
    return id;
  }

  minePending(minerAddress: string): Block {
    if (!/^[0-9a-f]{40}$/.test(minerAddress)) throw new Error("Miner address is invalid.");
    const height = this.height + 1;
    const reward = blockReward(height);
    const remaining = MAX_SUPPLY - this.totalMinted;
    const actualReward = reward > remaining ? remaining : reward;
    const coinbase: Transaction = {
      from: null, to: minerAddress, amount: actualReward.toString(),
      nonce: height, timestamp: Date.now()
    };
    const transactions = [...this.pending, coinbase];
    this.validateBlockTransactions(transactions, true);
    const block = mineBlock({
      height, timestamp: Date.now(), previousHash: this.tip.hash,
      nonce: 0, difficulty: INITIAL_DIFFICULTY, transactions
    });
    this.applyTransactions(transactions);
    this.pending.length = 0;
    this.chain.push(block);
    return block;
  }

  validateChain(): boolean {
    if (this.chain.length === 0) return false;
    for (let i = 1; i < this.chain.length; i++) {
      const current = this.chain[i]!;
      const previous = this.chain[i - 1]!;
      const { hash, ...body } = current;
      if (current.previousHash !== previous.hash) return false;
      if (calculateBlockHash(body) !== hash) return false;
      if (!hash.startsWith("0".repeat(current.difficulty))) return false;
      if (current.height !== i) return false;
    }
    return true;
  }

  private validateBlockTransactions(txs: Transaction[], includeCoinbase: boolean): void {
    const projected = new Map(this.balances);
    const projectedNonces = new Map(this.nonces);
    let coinbaseCount = 0;
    let coinbaseAmount = 0n;

    for (const tx of txs) {
      const amount = BigInt(tx.amount);
      if (amount < 0n) throw new Error("Negative transaction amount.");
      if (tx.from === null) {
        coinbaseCount++;
        coinbaseAmount += amount;
        continue;
      }
      if (amount <= 0n || !verifyTransactionSignature(tx)) throw new Error("Invalid transaction.");
      const expected = projectedNonces.get(tx.from) ?? 0;
      if (tx.nonce !== expected) throw new Error("Invalid transaction nonce in block.");
      const balance = projected.get(tx.from) ?? 0n;
      if (balance < amount) throw new Error("Block contains overspending.");
      projected.set(tx.from, balance - amount);
      projected.set(tx.to, (projected.get(tx.to) ?? 0n) + amount);
      projectedNonces.set(tx.from, expected + 1);
    }
    if (includeCoinbase) {
      if (coinbaseCount !== 1) throw new Error("Block must contain exactly one coinbase transaction.");
      const expectedReward = blockReward(this.height + 1);
      const remaining = MAX_SUPPLY - this.totalMinted;
      const allowed = expectedReward > remaining ? remaining : expectedReward;
      if (coinbaseAmount !== allowed) throw new Error("Incorrect block reward.");
    }
  }

  private applyTransactions(txs: Transaction[]): void {
    for (const tx of txs) {
      const amount = BigInt(tx.amount);
      if (tx.from === null) {
        this.balances.set(tx.to, this.balanceOf(tx.to) + amount);
        this.totalMinted += amount;
      } else {
        this.balances.set(tx.from, this.balanceOf(tx.from) - amount);
        this.balances.set(tx.to, this.balanceOf(tx.to) + amount);
        this.nonces.set(tx.from, this.nextNonce(tx.from) + 1);
      }
    }
  }
}

export function addressFromPublicKey(publicKey: string): string {
  return sha256(publicKey).slice(0, 40);
}
