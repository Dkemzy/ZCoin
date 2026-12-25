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
- Local chain storage: versioned JSON file with atomic replacement

## Run locally

Requirements: Node.js 20+

```bash
npm install
npm run dev
```

The local node stores its chain in `.zcoin/chain.json`. The directory is created automatically and is excluded from Git. To use another path, set `ZCOIN_DATA_FILE`.

Run the automated prototype tests:

```bash
npm test
```

Or compile and run:

```bash
npm run build
npm start
```

The first run creates a local wallet and mines one demonstration block. Later runs load and validate the existing chain without automatically mining another block.

## Current implementation

- SHA-256 proof-of-work block hashing
- Ed25519-signed transfers
- Transaction nonce and balance checks
- 50 ZCN initial subsidy and 210,000-block halvings
- 21 million ZCN maximum supply rule
- Full chain replay validation of hashes, proof of work, transaction signatures, nonces, balances and block subsidies
- JSON chain persistence, with validation on load and before save

## Important limitations

This repository is a learning and development prototype, not a production cryptocurrency. It currently runs as one local node. It does not yet implement peer discovery, P2P networking, difficulty adjustment, a robust mempool policy, a production wallet, hardware wallet support, or audited key management. The 10-minute interval is only a target; block difficulty is currently fixed.

The JSON storage layer is intended for local development, not concurrent multi-process operation or production-grade database durability. Pending transactions are not persisted. The demonstration CLI does not provide a complete wallet or mining interface.

Do not use this prototype to hold, transfer, sell, or solicit real funds. Before a public testnet or mainnet, the protocol needs independent security review, adversarial testing, deterministic consensus rules, a durable database, and a multi-node implementation.

## Planned milestones

1. Persistent storage and verified chain replay (prototype implementation)
2. Database-backed storage, CLI wallet and transaction/mempool handling
3. P2P node protocol and peer synchronisation
4. Difficulty retargeting and stronger mempool policy
5. Testnet, explorer, monitoring and independent security audit
6. Mainnet only after review and community testing
