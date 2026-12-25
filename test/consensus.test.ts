import test from "node:test";
import assert from "node:assert/strict";
import { blockReward, COIN, HALVING_INTERVAL, MAX_SUPPLY } from "../src/consensus.js";
import { createWallet } from "../src/crypto.js";
import { Blockchain } from "../src/blockchain.js";
import { createTransaction } from "../src/transaction.js";

test("ZCN has a 21 million maximum supply", () => {
  assert.equal(MAX_SUPPLY, 21_000_000n * COIN);
});

test("block reward halves every 210,000 blocks", () => {
  assert.equal(blockReward(1), 50n * COIN);
  assert.equal(blockReward(HALVING_INTERVAL), 25n * COIN);
  assert.equal(blockReward(HALVING_INTERVAL * 2), 12n * COIN + COIN / 2n);
});

test("wallets can receive mining rewards and sign transactions", () => {
  const chain = new Blockchain();
  const miner = createWallet();
  const recipient = createWallet();
  chain.minePending(miner.address);
  assert.equal(chain.balanceOf(miner.address), 50n * COIN);
  const tx = createTransaction(recipient.address, 5n * COIN, 0, miner.privateKey, miner.publicKey);
  chain.addTransaction(tx);
  const block = chain.minePending(miner.address);
  assert.equal(block.height, 2);
  assert.equal(chain.balanceOf(recipient.address), 5n * COIN);
  assert.equal(chain.balanceOf(miner.address), 145n * COIN);
  assert.equal(chain.validateChain(), true);
});

test("chain validation detects modified block contents", () => {
  const chain = new Blockchain();
  const miner = createWallet();
  chain.minePending(miner.address);
  chain.chain[1]!.transactions[0]!.amount = "999";
  assert.equal(chain.validateChain(), false);
});
