# Solana Confidential Darkpools

Four privacy-preserving matching engines on Solana, built on [Arcium](https://arcium.com) MPC: **Trading**, **Medical**, **Supply Chain**, and **Chip Marketplace**. Prices, sizes, dataset attributes, and match criteria are encrypted end-to-end — Arcium's MPC nodes compute over ciphertexts and never see a plaintext value.

**Programs (devnet):**

| Pool | Program ID |
|---|---|
| Trading | [`Aoqbbr3V2PkzRcbiYzme8zmAKXbSQrEm88Wj9FwntQCj`](https://explorer.solana.com/address/Aoqbbr3V2PkzRcbiYzme8zmAKXbSQrEm88Wj9FwntQCj?cluster=devnet) |
| Medical | [`5wEVER7Xxtxs9mTpMG5EyP9ybrzGdkQM9pgBTLEeoj9x`](https://explorer.solana.com/address/5wEVER7Xxtxs9mTpMG5EyP9ybrzGdkQM9pgBTLEeoj9x?cluster=devnet) |
| Supply Chain | [`9hx3ycp3sRmSGr76YTZPbhJjWqTiP9JR3fU8wUJAzbS4`](https://explorer.solana.com/address/9hx3ycp3sRmSGr76YTZPbhJjWqTiP9JR3fU8wUJAzbS4?cluster=devnet) |
| Chip Marketplace | [`ActujXSW14rbGN3tBmNznVEu86Y8orXJrCnbg9BnQgqi`](https://explorer.solana.com/address/ActujXSW14rbGN3tBmNznVEu86Y8orXJrCnbg9BnQgqi?cluster=devnet) |

**SDK:** [arcium-darkpool-sdk](https://www.npmjs.com/package/arcium-darkpool-sdk)

---

## Problem

Traditional on-chain order books and marketplaces expose every order, bid, and dataset attribute in plaintext. That's enough for front-running, sandwich attacks, and competitive intelligence leakage — before a trade even executes.

## Solution

1. The client encrypts sensitive fields locally against Arcium's MXE public key before anything touches the chain
2. Encrypted records (orders, offers, datasets) are stored on Solana, one small account per record
3. When two records need comparing, Arcium's MPC nodes run the comparison over ciphertexts only
4. Only the outcome — matched or not, a fill amount, a compatibility score — comes back, still encrypted, decrypted client-side

No price, quantity, dataset attribute, or match criterion is visible in plaintext at any point.

---

## Architecture: per-record, not per-book

Each pool stores one small on-chain account per order/offer/dataset — a handful of plaintext filter fields (`asset_id`, `owner`, `active`, ...) plus 3-4 encrypted fields — rather than a single shared encrypted "book" account. Matching two records is a dedicated instruction taking both record addresses; finding a compatible pair is the client's or a keeper's job, typically via `getProgramAccounts` filtered on the plaintext fields.

This isn't a style choice — it's the fix for a real, hard failure mode hit during development. An earlier whole-book design kept one big `Enc<Mxe, Book>` account with every order's ciphertexts. Arcium's `#[arcium_callback]` passes its computation output back *by value*; a book with thousands of ciphertexts (100-200KB) blew straight through Solana's ~4KB SBF stack frame. The result wasn't a clean instruction failure — it corrupted the *entire program's* instruction dispatch, so even completely unrelated instructions started failing. Splitting every book entry into its own small record means every circuit only ever touches one or two tiny accounts, and the failure mode disappears entirely.

---

## Instructions per pool

All four pools share the same reputation primitives (`update_reputation`, `check_threshold` — byte-identical circuit and account shape across all four, caller holds their own ciphertext between calls) plus a pool-specific set:

| Pool | Register | Match | Fill | Cancel |
|---|---|---|---|---|
| Trading | `place_order` | `match_pair` | `apply_fill` | `cancel_order` |
| Medical | `register_dataset` | `check_compatibility` | — | `remove_dataset` |
| Supply Chain | `register_supply` | `match_pair` | `apply_fill` | `cancel_supply` |
| Chip | `register_chip` | `match_pair` | `apply_fill` | `cancel_chip` |

Chip additionally has an escrow/dispute-resolution flow and export-control compliance gating (`approve_buyer`/`revoke_buyer`, controlled by the project's Squads multisig — not something an end user can grant themselves) plus a guardian-controlled "Moeras" kill-switch that can freeze the pool.

---

## Quick start

```bash
npm install arcium-darkpool-sdk
```

```typescript
import { TradingClient } from "arcium-darkpool-sdk";
import { Keypair } from "@solana/web3.js";

const client = new TradingClient(walletKeypair, { heliusApiKey: "your-key", cluster: "devnet" });

const buy  = await client.placeOrder({ orderId: 1n, assetId: 3n, isBuy: true,  bid: 110n, size: 50n, expiresAt: 0n });
const sell = await client.placeOrder({ orderId: 2n, assetId: 3n, isBuy: false, bid: 100n, size: 30n, expiresAt: 0n });

await client.matchOrders({ buyOrderPda: buy.orderPda, sellOrderPda: sell.orderPda });
await client.applyFill({ orderPda: buy.orderPda, fillSize: 30n });
```

Full API for all four pools: [SDK README](https://www.npmjs.com/package/arcium-darkpool-sdk).

---

## Security

All four programs' upgrade authority is held by a 2-of-3 Squads multisig, not a single keypair — see [docs/MULTISIG_SECURITY.md](docs/MULTISIG_SECURITY.md) for the full setup and member addresses.

---

## Related projects

| Project | Description |
|---|---|
| [Medical circuits](https://github.com/anoadder-ship-it/medical-circuits) | Arcis circuits for encrypted dataset matching |
| [Supply Chain circuits](https://github.com/anoadder-ship-it/supply-chain-circuits) | Arcis circuits for encrypted inventory matching |
| [Chip circuits](https://github.com/anoadder-ship-it/chip-circuits) | Arcis circuits for the encrypted semiconductor marketplace |
| [arcium-darkpool-sdk](https://www.npmjs.com/package/arcium-darkpool-sdk) | TypeScript client SDK for all four pools |

## Stack

Solana / Anchor 1.1.2 · Arcium 0.14.1 · Arcis · NVIDIA DGX Spark (aarch64)

## License

MIT
