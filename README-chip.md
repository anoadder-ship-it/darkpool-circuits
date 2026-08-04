# Chip Marketplace Darkpool

A privacy-preserving marketplace for semiconductors and AI accelerators on Solana, built on [Arcium](https://arcium.com) MPC. Match GPU/AI-chip listings and purchase orders without revealing inventory levels, pricing, or region (relevant for export-control exposure).

**Program:** [`ActujXSW14rbGN3tBmNznVEu86Y8orXJrCnbg9BnQgqi`](https://explorer.solana.com/address/ActujXSW14rbGN3tBmNznVEu86Y8orXJrCnbg9BnQgqi?cluster=devnet)
**SDK:** [arcium-darkpool-sdk](https://www.npmjs.com/package/arcium-darkpool-sdk) (`ChipClient`)

---

## Problem

Companies holding AI chip inventory can't advertise it without revealing competitive positioning and inviting export-control scrutiny (H100/H200/GB200-class chips fall under US BIS regulations). Buyers face the same disclosure problem in reverse.

## Solution

Sellers register encrypted listings, buyers register encrypted demand — each its own small on-chain record. A separate `match_pair` instruction compares two chosen records under MPC; only the match outcome and fill amount come back, still encrypted.

---

## Instructions

| Instruction | Encrypted fields | Notes |
|---|---|---|
| `register_chip` | volume, unit_price, expires_at | Plaintext: `chip_type`, `is_supply`. Creates one record account. |
| `match_pair` | — (compares two existing records) | Requires the demand-side payer to hold an approved export-control attestation. |
| `apply_fill` | fill volume | Partial or full fill against an existing record. |
| `cancel_chip` | — | Plaintext-only, ownership check, no MPC. |

Chip additionally has an escrow/dispute-resolution flow for settling payment, and a guardian-controlled "Moeras" kill-switch (`trigger_moeras`/`reactivate_pool`) that can freeze the pool in an emergency.

**Export control:** `approve_buyer`/`revoke_buyer` grant or revoke the attestation `match_pair` checks. Both are gated behind the project's [2-of-3 Squads multisig](docs/MULTISIG_SECURITY.md) — not exposed on the SDK client, since granting export-control approval is an administrative action, not something a buyer or seller should be able to do to themselves.

Circuit source: [chip-circuits](https://github.com/anoadder-ship-it/chip-circuits)

---

## Quick start

```bash
npm install arcium-darkpool-sdk
```

```typescript
import { ChipClient } from "arcium-darkpool-sdk";

const client = new ChipClient(walletKeypair, {
  heliusApiKey: "your-key",
  cluster: "devnet",
  moerasPoolAccount: "<deployment-specific address>",
});

const supply = await client.registerChip({
  offerId: 1n, chipType: 1001n /* H100 */, isSupply: true,
  volume: 10n, unitPrice: 3_500_000n /* cents */, expiresAt: 0n,
});
const demand = await client.registerChip({
  offerId: 2n, chipType: 1001n, isSupply: false,
  volume: 5n, unitPrice: 4_000_000n, expiresAt: 0n,
});

await client.matchPair({ supplyOfferPda: supply.offerPda, demandOfferPda: demand.offerPda });
await client.applyFill({ offerPda: supply.offerPda, fillVolume: 5n });
```

---

## Related projects

| Project | Description |
|---|---|
| [Trading Darkpool](https://github.com/anoadder-ship-it/darkpool-circuits) | Encrypted order matching |
| [Medical Darkpool](https://github.com/anoadder-ship-it/medical-circuits) | Encrypted dataset matching for healthcare |
| [Supply Chain Darkpool](https://github.com/anoadder-ship-it/supply-chain-circuits) | Encrypted inventory matching |
| [arcium-darkpool-sdk](https://www.npmjs.com/package/arcium-darkpool-sdk) | TypeScript SDK for all four darkpools |

## License

MIT
