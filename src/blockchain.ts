import { Block, calculateBlockHash, mineBlock } from "./block.js";
import { blockReward, INITIAL_DIFFICULTY, MAX_SUPPLY } from "./consensus.js";
import { sha256 } from "./crypto.js";
import {
  Transaction, transactionId, verifyTransactionSignature
} from "./transaction.js";

const ADDRESS_PATTERN = /^[0-9a-f]{40}$/;
const AMOUNT_PATTERN = /^(0|[1-9][0-9]*)$/;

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

  static fromBlocks(blocks: Block[]): Blockchain {
    if (!Array.isArray(blocks) || blocks.length === 0) {
      throw new Error("Stored chain must contain a genesis block.");
    }
    const instance = new Blockchain();
    instance.chain.splice(0, instance.chain.length, ...blocks);
    for (const block of blocks.slice(1)) {
      if (!Array.isArray(block.transactions)) {
        throw new Error("Stored block has an invalid transaction list.");
      }
      instance.applyTransactions(block.transactions);
    }
    if (!instance.validateChain()) {
      throw new Error("Stored chain failed consensus validation.");
    }
    return instance;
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
    if (!ADDRESS_PATTERN.test(tx.to)) throw new Error("Recipient address is invalid.");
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
    if (!ADDRESS_PATTERN.test(minerAddress)) throw new Error("Miner address is invalid.");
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

  /**
   * Rebuilds consensus state from the block history instead of trusting the
   * node's cached balances, nonces, or minted-supply counter.
   */
  validateChain(): boolean {
    if (this.chain.length === 0) return false;

    const expectedGenesis = mineBlock({
      height: 0, timestamp: 0, previousHash: "0".repeat(64),
      nonce: 0, difficulty: INITIAL_DIFFICULTY, transactions: []
    });
    const genesis = this.chain[0]!;
    if (JSON.stringify(genesis) !== JSON.stringify(expectedGenesis)) return false;

    const replayBalances = new Map<string, bigint>();
    const replayNonces = new Map<string, number>();
    const seenTransactions = new Set<string>();
    let replayMinted = 0n;

    for (let i = 1; i < this.chain.length; i++) {
      const block = this.chain[i]!;
      const previous = this.chain[i - 1]!;
      if (!Number.isSafeInteger(block.height) || block.height !== i) return false;
      if (!Number.isSafeInteger(block.timestamp) || block.timestamp < previous.timestamp) return false;
      if (!Number.isSafeInteger(block.nonce) || block.nonce < 0) return false;
      if (block.difficulty !== INITIAL_DIFFICULTY) return false;
      if (block.previousHash !== previous.hash) return false;
      if (!Array.isArray(block.transactions) || block.transactions.length === 0) return false;

      const { hash, ...body } = block;
      if (!/^[0-9a-f]{64}$/.test(hash) || calculateBlockHash(body) !== hash) return false;
      if (!hash.startsWith("0".repeat(block.difficulty))) return false;

      let coinbaseCount = 0;
      let coinbaseAmount = 0n;
      for (let txIndex = 0; txIndex < block.transactions.length; txIndex++) {
        const tx = block.transactions[txIndex]!;
        if (!tx || !ADDRESS_PATTERN.test(tx.to)) return false;
        if (!AMOUNT_PATTERN.test(tx.amount)) return false;
        if (!Number.isSafeInteger(tx.nonce) || tx.nonce < 0) return false;
        if (!Number.isSafeInteger(tx.timestamp) || tx.timestamp < 0) return false;
        const amount = BigInt(tx.amount);

        if (tx.from === null) {
          coinbaseCount++;
          if (txIndex !== block.transactions.length - 1) return false;
          if (tx.publicKey !== undefined || tx.signature !== undefined) return false;
          if (tx.nonce !== block.height) return false;
          coinbaseAmount += amount;
          continue;
        }

        if (!tx.from || !ADDRESS_PATTERN.test(tx.from) || amount <= 0n) return false;
        if (tx.publicKey === undefined || tx.signature === undefined) return false;
        if (!verifyTransactionSignature(tx)) return false;
        const id = transactionId(tx);
        if (seenTransactions.has(id)) return false;
        seenTransactions.add(id);

        const expectedNonce = replayNonces.get(tx.from) ?? 0;
        if (tx.nonce !== expectedNonce) return false;
        const senderBalance = replayBalances.get(tx.from) ?? 0n;
        if (senderBalance < amount) return false;
        replayBalances.set(tx.from, senderBalance - amount);
        replayBalances.set(tx.to, (replayBalances.get(tx.to) ?? 0n) + amount);
        replayNonces.set(tx.from, expectedNonce + 1);
      }

      if (coinbaseCount !== 1) return false;
      const scheduledReward = blockReward(block.height);
      const remainingSupply = MAX_SUPPLY - replayMinted;
      const allowedReward = scheduledReward > remainingSupply ? remainingSupply : scheduledReward;
      if (coinbaseAmount !== allowedReward) return false;

      const coinbase = block.transactions[block.transactions.length - 1]!;
      replayBalances.set(coinbase.to, (replayBalances.get(coinbase.to) ?? 0n) + coinbaseAmount);
      replayMinted += coinbaseAmount;
      if (replayMinted > MAX_SUPPLY) return false;
    }

    return replayMinted === this.totalMinted &&
      mapsEqual(replayBalances, this.balances) &&
      mapsEqual(replayNonces, this.nonces);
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

function mapsEqual<K, V>(left: Map<K, V>, right: Map<K, V>): boolean {
  if (left.size !== right.size) return false;
  for (const [key, value] of left) {
    if (!right.has(key) || right.get(key) !== value) return false;
  }
  return true;
}

export function addressFromPublicKey(publicKey: string): string {
  return sha256(publicKey).slice(0, 40);
}
