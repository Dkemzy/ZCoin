import test from "node:test";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";
import { mineBlock } from "../src/block.js";
import { blockReward, COIN, HALVING_INTERVAL, MAX_SUPPLY } from "../src/consensus.js";
import { createWallet } from "../src/crypto.js";
import { Blockchain } from "../src/blockchain.js";
import { createTransaction } from "../src/transaction.js";
import { loadBlockchain, saveBlockchain } from "../src/storage.js";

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


test("blockchain survives a save and restart with balances and nonces intact", async () => {
  const directory = await mkdtemp(join(tmpdir(), "zcoin-test-"));
  const filePath = join(directory, "chain.json");
  try {
    const original = new Blockchain();
    const miner = createWallet();
    const recipient = createWallet();
    original.minePending(miner.address);
    original.addTransaction(createTransaction(
      recipient.address, 7n * COIN, 0, miner.privateKey, miner.publicKey
    ));
    original.minePending(miner.address);
    await saveBlockchain(original, filePath);

    const restored = await loadBlockchain(filePath);
    assert.equal(restored.height, 2);
    assert.equal(restored.balanceOf(miner.address), 143n * COIN);
    assert.equal(restored.balanceOf(recipient.address), 7n * COIN);
    assert.equal(restored.nextNonce(miner.address), 1);
    assert.equal(restored.totalMinted, 100n * COIN);
    assert.equal(restored.validateChain(), true);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("loading rejects a stored chain with invalid consensus history", async () => {
  const directory = await mkdtemp(join(tmpdir(), "zcoin-test-"));
  const filePath = join(directory, "chain.json");
  try {
    const chain = new Blockchain();
    const miner = createWallet();
    chain.minePending(miner.address);
    const snapshot = { schemaVersion: 1, chain: chain.chain };
    snapshot.chain[1]!.transactions[0]!.amount = "999";
    await writeFile(filePath, JSON.stringify(snapshot), "utf8");
    await assert.rejects(() => loadBlockchain(filePath), /consensus validation/);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
