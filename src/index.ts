import { Blockchain } from "./blockchain.js";
import { formatZcn, MAX_SUPPLY } from "./consensus.js";
import { createWallet } from "./crypto.js";

const chain = new Blockchain();
const miner = createWallet();

console.log("======================================");
console.log(" ZCoin (ZCN) - local development node");
console.log("======================================");
console.log("Network:       zcoin-local");
console.log("Genesis hash:  ", chain.tip.hash);
console.log("Miner address: ", miner.address);
console.log("Mining first block...");

const block = chain.minePending(miner.address);

console.log("Mined block:   ", block.height);
console.log("Block hash:    ", block.hash);
console.log("Miner balance: ", formatZcn(chain.balanceOf(miner.address)), "ZCN");
console.log("Total supply:  ", formatZcn(chain.totalMinted), "ZCN");
console.log("Maximum supply:", formatZcn(MAX_SUPPLY), "ZCN");
console.log("Chain valid:   ", chain.validateChain());
console.log("\nThis is a local prototype. Do not use real funds or expose private keys.");
