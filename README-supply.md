# Supply Chain Darkpool

Encrypted matching of surplus industrial inventory between companies on Solana, built on [Arcium](https://arcium.com) MPC. Find buyers and sellers without revealing inventory levels, pricing, or identities.

**Program:** [`9hx3ycp3sRmSGr76YTZPbhJjWqTiP9JR3fU8wUJAzbS4`](https://explorer.solana.com/address/9hx3ycp3sRmSGr76YTZPbhJjWqTiP9JR3fU8wUJAzbS4?cluster=devnet)
**SDK:** [arcium-darkpool-sdk](https://www.npmjs.com/package/arcium-darkpool-sdk) (`SupplyChainClient`)

---

## Problem

Companies with surplus inventory can't sell it without signaling overproduction to competitors. Traditional brokers require disclosing prices and volumes before any introduction happens.

## Solution

Supply and demand are each registered as their own encrypted on-chain record. A separate `match_pair` instruction compares two chosen records under MPC; only the outcome and fill amount come back.

---

## Instructions

| Instruction | Encrypted fields | Notes |
|---|---|---|
| `register_supply` | quantity, unit_price, expires_at | Plaintext: `material_id`, `is_supply`. Creates one record. |
| `match_pair` | — (compares two existing records) | Finds a compatible pair is the client/keeper's job (`getProgramAccounts`). |
| `apply_fill` | fill quantity | Partial or full fill against an existing record. |
| `cancel_supply` | — | Plaintext-only, ownership check, no MPC. |

Circuit source: [supply-chain-circuits](https://github.com/anoadder-ship-it/supply-chain-circuits)

---

## Quick start

```bash
npm install arcium-darkpool-sdk
```

```typescript
import { SupplyChainClient } from "arcium-darkpool-sdk";

const client = new SupplyChainClient(walletKeypair, { heliusApiKey: "your-key", cluster: "devnet" });

const supply = await client.registerSupply({
  offerId: 1n, materialId: 1001n /* steel */, isSupply: true,
  quantity: 50_000n, unitPrice: 150n /* cents/kg */, expiresAt: 0n,
});
const demand = await client.registerSupply({
  offerId: 2n, materialId: 1001n, isSupply: false,
  quantity: 10_000n, unitPrice: 200n, expiresAt: 0n,
});

await client.matchPair({ supplyOfferPda: supply.offerPda, demandOfferPda: demand.offerPda });
await client.applyFill({ offerPda: supply.offerPda, fillQty: 10_000n });
```

---

## Use cases

- **Surplus inventory:** find buyers among competitors anonymously
- **Circular economy:** waste from company A becomes feedstock for company B
- **Capacity exchange:** spare factory capacity matched to overflow demand
- **Joint procurement:** aggregated buying power, individual volumes stay private

---

## Related projects

| Project | Description |
|---|---|
| [Trading Darkpool](https://github.com/anoadder-ship-it/darkpool-circuits) | Encrypted order matching |
| [Medical Darkpool](https://github.com/anoadder-ship-it/medical-circuits) | Encrypted dataset matching for healthcare |
| [Chip Marketplace](https://github.com/anoadder-ship-it/chip-circuits) | Encrypted semiconductor marketplace |
| [arcium-darkpool-sdk](https://www.npmjs.com/package/arcium-darkpool-sdk) | TypeScript SDK for all four darkpools |

## License

MIT
