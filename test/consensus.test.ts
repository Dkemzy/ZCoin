import test from "node:test";
import assert from "node:assert/strict";
import { mineBlock } from "../src/block.js";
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

test("chain replay detects modified block contents even when proof of work is recomputed", () => {
  const chain = new Blockchain();
  const miner = createWallet();
  chain.minePending(miner.address);
  const block = chain.chain[1]!;
  const { hash: _oldHash, ...body } = block;
  body.transactions[0]!.amount = (51n * COIN).toString();
  chain.chain[1] = mineBlock(body);
  assert.equal(chain.validateChain(), false);
});

test("chain replay detects corrupted cached account state", () => {
  const chain = new Blockchain();
  const miner = createWallet();
  chain.minePending(miner.address);
  chain.balances.set(miner.address, 1n);
  assert.equal(chain.validateChain(), false);
});

test("chain validation rejects a block with an altered difficulty", () => {
  const chain = new Blockchain();
  const miner = createWallet();
  chain.minePending(miner.address);
  const block = chain.chain[1]!;
  const { hash: _oldHash, ...body } = block;
  body.difficulty = 0;
  chain.chain[1] = mineBlock(body);
  assert.equal(chain.validateChain(), false);
});
