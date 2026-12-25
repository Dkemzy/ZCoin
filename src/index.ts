import { Blockchain } from "./blockchain.js";
import { formatZcn, MAX_SUPPLY } from "./consensus.js";
import { createWallet } from "./crypto.js";
import { loadBlockchain, saveBlockchain } from "./storage.js";

const storagePath = process.env.ZCOIN_DATA_FILE ?? ".zcoin/chain.json";
const chain = await loadBlockchain(storagePath);

console.log("======================================");
console.log(" ZCoin (ZCN) - local development node");
console.log("======================================");
console.log("Network:       zcoin-local");
console.log("Storage:       ", storagePath);
console.log("Current height:", chain.height);
console.log("Genesis hash:  ", chain.chain[0]!.hash);

if (chain.height === 0) {
  const miner = createWallet();
  console.log("Miner address: ", miner.address);
  console.log("Mining first block...");
  const block = chain.minePending(miner.address);
  console.log("Mined block:   ", block.height);
  console.log("Block hash:    ", block.hash);
  await saveBlockchain(chain, storagePath);
} else {
  console.log("Existing chain loaded; no new block mined.");
}

console.log("Miner balance: ", formatZcn(chain.totalMinted), "ZCN total minted");
console.log("Maximum supply:", formatZcn(MAX_SUPPLY), "ZCN");
console.log("Chain valid:   ", chain.validateChain());
console.log("\\nThis is a local prototype. Do not use real funds or expose private keys.");
