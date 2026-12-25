# ZCoin (ZCN)

An independent proof-of-work cryptocurrency prototype with a Bitcoin-inspired fixed supply.

## Initial protocol parameters

- Name: ZCoin
- Ticker: ZCN
- Maximum supply: 21,000,000 ZCN
- Base precision: 8 decimal places (100,000,000 base units per ZCN)
- Consensus prototype: SHA-256 proof of work
- Initial block reward: 50 ZCN
- Halving interval: 210,000 blocks
- Target block interval: 10 minutes (target only; retargeting is not implemented)
- Transaction signatures: Ed25519 in this prototype

## Run locally

Requirements: Node.js 20+

```bash
npm install
npm run dev
```

Run the automated prototype tests:

```bash
npm test
```

Or compile and run:

```bash
npm run build
npm start
```

## Important limitations

This repository is a learning and development prototype, not a production cryptocurrency. It currently runs as one in-memory node. It does not yet implement peer discovery, P2P networking, persistent storage, difficulty adjustment, a fully independent chain-state replay validator, robust mempool policy, hardware wallet support, or audited key management.

The current chain validator checks block linkage, hashes, proof of work and heights; it is not yet a complete consensus re-execution validator. Do not use this prototype to hold, transfer, sell, or solicit real funds. Before a public testnet or mainnet, the protocol needs independent security review, adversarial testing, deterministic consensus rules, persistent state, and a multi-node implementation.

## Planned milestones

1. Deterministic state-transition validation and chain replay
2. Persistent database and command-line wallet
3. P2P node protocol and peer synchronisation
4. Difficulty retargeting and mempool policy
5. Testnet, explorer, monitoring and security audit
6. Mainnet launch only after review and community testing
