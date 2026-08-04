# Arcium Confidential Darkpool Suite — Handleiding

**Dark Matter Labs** | v0.3.3 (SDK) | Solana Devnet

---

## Wat is dit?

Vier versleutelde darkpools op Solana: Trading, Medical, Supply Chain, Chip Marketplace. Invoer wordt versleuteld voordat het de keten raakt. Arcium MPC-nodes berekenen het resultaat zonder de echte waarden te zien.

---

## Deel 1: Live demo

Een zelfstandige HTML-demo (`demo.html`) zit meegepakt in het npm-pakket zelf en werkt direct in de browser, geen build-stap nodig. Als er ook een losse GitHub Pages-versie bestaat, controleer eerst of die nog actueel is voordat je erop vertrouwt — deze handleiding is net herschreven omdat de vorige versie al lang niet meer klopte, en dat soort losse deploys verouderen het snelst.

---

## Deel 2: SDK installeren

```bash
npm install arcium-darkpool-sdk
```

Elke pool heeft zijn eigen clientklasse — geen gedeelde `DarkpoolClient` met een Anchor-IDL; de SDK bouwt instructies zelf op uit een berekende discriminator, precies om nooit stil te kunnen afwijken van het gedeployde binary.

### Trading
```typescript
import { TradingClient } from "arcium-darkpool-sdk";

const client = new TradingClient(keypair, { heliusApiKey: "...", cluster: "devnet" });
const buy  = await client.placeOrder({ orderId: 1n, assetId: 3n, isBuy: true,  bid: 110n, size: 50n, expiresAt: 0n });
const sell = await client.placeOrder({ orderId: 2n, assetId: 3n, isBuy: false, bid: 100n, size: 30n, expiresAt: 0n });
await client.matchOrders({ buyOrderPda: buy.orderPda, sellOrderPda: sell.orderPda });
```

### Medical
```typescript
import { MedicalClient } from "arcium-darkpool-sdk";

const client = new MedicalClient(keypair, { heliusApiKey: "...", cluster: "devnet" });
const dataset = await client.registerDataset({
  datasetId: 1n, diseaseCode: 340n, sampleCount: 5000n, ageMean: 580n, genderFemale: 40n, dataModality: 2n,
});
await client.checkCompatibility({ datasetPda: dataset.datasetPda, minSamples: 1000n, ageMin: 500n, ageMax: 700n, modality: 2n });
```

### Supply chain
```typescript
import { SupplyChainClient } from "arcium-darkpool-sdk";

const client = new SupplyChainClient(keypair, { heliusApiKey: "...", cluster: "devnet" });
const supply = await client.registerSupply({ offerId: 1n, materialId: 1001n, isSupply: true, quantity: 50000n, unitPrice: 150n, expiresAt: 0n });
const demand = await client.registerSupply({ offerId: 2n, materialId: 1001n, isSupply: false, quantity: 10000n, unitPrice: 200n, expiresAt: 0n });
await client.matchPair({ supplyOfferPda: supply.offerPda, demandOfferPda: demand.offerPda });
```

### Chip marketplace
```typescript
import { ChipClient } from "arcium-darkpool-sdk";

const client = new ChipClient(keypair, { heliusApiKey: "...", cluster: "devnet", moerasPoolAccount: "<deployment-specifiek>" });
const supply = await client.registerChip({ offerId: 1n, chipType: 1001n, isSupply: true, volume: 10n, unitPrice: 3500000n, expiresAt: 0n });
const demand = await client.registerChip({ offerId: 2n, chipType: 1001n, isSupply: false, volume: 5n, unitPrice: 4000000n, expiresAt: 0n });
await client.matchPair({ supplyOfferPda: supply.offerPda, demandOfferPda: demand.offerPda });
```

Volledige API en verklaring van de per-record-architectuur: zie [README.md](../README.md) en de [SDK-README](https://www.npmjs.com/package/arcium-darkpool-sdk).

---

## Deel 3: Codes en enums

De demo (`demo.html` in de SDK) heeft uitgebreide, volledige lijsten per categorie — 111 aandoeningen (alle ICD-10-hoofdstukken), 43 grondstoffen, 26 chiptypes, 15 datamodaliteiten, 11 regio's, 8 conditie-opties — plus een "+"-knop om er zelf iets aan toe te voegen. Gebruik die als naslagwerk in plaats van een kopie hier te onderhouden (die loopt anders gegarandeerd weer uit de pas). Een paar illustratieve waarden:

- Chiptype: `1001`=H100, `1002`=H200, `1003`=GB200, `2001`=MI300X, `3001`=Gaudi3
- Materiaal: `1001`=Staal, `1002`=Aluminium, `1003`=Koper, `2001`=Halfgeleiders
- Datamodaliteit: `1`=Genomisch, `2`=Beeldvorming, `3`=Lab, `4`=Klinisch

---

## Deel 4: Bekende bugs en oplossingen

### `declare_id!` kan stilzwijgend afwijken
Na een `touch`+rebuild-cyclus altijd `grep declare_id!` tegen het bekende juiste adres controleren vóór je deployt — dit is een bevestigd, herhaald voorgekomen risico op dit toolchain, niet incidenteel.

### Root vs. submap `build/`-verwarring
Anchor-macro's lezen circuit-artefacten uit de workspace-ROOT `build/`-map, niet uit `<pool>_darkpool/build/`. Na elke circuitwijziging alle `<circuit_naam>.*`-bestanden kopiëren (niet alleen `.arcis`+`.hash` — ook `.idarc`, de daadwerkelijke signature). Zie [README_CIRCUITS.md](../README_CIRCUITS.md).

### "already up-to-date" kan onterecht zijn
Na een struct-/circuitwijziging altijd de timestamp van `build/*.so` en `build/*.arcis` verifiëren tegen het moment waarop je de build startte. Zo niet: forceer met `rm` + `touch` + opnieuw bouwen.

### Comp-def-signature bijwerken heeft geen los "update"-commando
Procedure: `deactivate-computation-definition` → wachten op TTL (~400-500 slots) → `close-computation-definition` → opnieuw `init_<naam>_comp_def` draaien. Zie het projectgeheugen voor de exacte scripts en flags.

### Arcium devnet-cluster 456 kan volledig vastlopen
Bevestigd structureel probleem (cluster met te weinig nodes t.o.v. het aanbevolen minimum) — geen codefout aan onze kant. Check `arcium mempool 456`/`arcium execpool 456` om te bevestigen of het cluster-breed is; als dat zo is, gewoon later opnieuw proberen.

---

## Deel 5: Program IDs (devnet)

- Trading:      `Aoqbbr3V2PkzRcbiYzme8zmAKXbSQrEm88Wj9FwntQCj`
- Medical:      `5wEVER7Xxtxs9mTpMG5EyP9ybrzGdkQM9pgBTLEeoj9x`
- Supply chain: `9hx3ycp3sRmSGr76YTZPbhJjWqTiP9JR3fU8wUJAzbS4`
- Chip:         `ActujXSW14rbGN3tBmNznVEu86Y8orXJrCnbg9BnQgqi`
- Cluster offset: 456

**Multisig-beheer (Squads V2, 2-of-3):**
- Multisig PDA: `J6dar1yhhx8NPVYbRRF2EJXRnS7eD7J4NT6X2ohGfs1b`
- Vault PDA (index 0), upgrade authority van alle vier programma's: `EmYvQBX7WPmLDnYEhSGRPv9wWf9whAEgLnZviSc4xWqY`
- Leden: `HnQPCEiCTT8fzvPpRpz5J3fxsL3vELRVuaqfVFM154Ly`, `DDzVGAfzrFCu5QEFstv2KNHsxRTgQVAC6nSqp1PWh46d`, `4sRKi6mErV1fJCXNyY1RevU7Gv29gFJw82frweK86bmx`

Bevestigd correct en actief (opnieuw geverifieerd on-chain, augustus 2026).

---

## Deel 6: Multisig Upgrade Procedure

Alle vier darkpool-programma's staan onder een Squads V2 2-of-3 multisig. Geen enkele upgrade kan door één persoon alleen worden uitgevoerd.

**Tool:** `~/upgrade-tool/upgrade-tool.html`, draaiend via `python3 -m http.server 8898` op `http://localhost:8898/upgrade-tool.html`.

```mermaid
flowchart TD
    A[Nieuwe code: target/deploy/*.so] --> B[solana program write-buffer]
    B --> C[Nieuw buffer, authority = lokale keypair]
    C --> D[solana program set-buffer-authority naar Vault PDA]
    D --> E[Buffer-adres invullen in upgrade-tool.html]
    E --> F[Browser: 1. Voorstel aanmaken]
    F --> G[Lid 1: 2. Goedkeuren]
    G --> H[Wissel Phantom naar ander lid]
    H --> I[Lid 2: 2. Goedkeuren -> Approved]
    I --> J[3. Uitvoeren]
    J --> K[Programma geupgraded, buffer automatisch gesloten]
```

**Stappen:**

1. `solana program write-buffer target/deploy/<naam>.so --keypair ~/.config/solana/id.json --url <rpc>` (géén expliciete `--buffer-authority` meegeven — dat geeft een "missing signature"-fout; de buffer krijgt standaard de payer als authority, prima aangezien stap 2 dit toch overzet)
2. `solana program set-buffer-authority <BUFFER> --new-buffer-authority EmYvQBX7WPmLDnYEhSGRPv9wWf9whAEgLnZviSc4xWqY --keypair ~/.config/solana/id.json --url <rpc>`
3. Buffer-adres invullen in `upgrade-tool.html` — de dropdown vult automatisch het juiste program-ID in, jij vult zelf het net aangemaakte buffer-adres in
4. Browser: Connect Phantom (lid 1) → **1. Voorstel aanmaken**
5. **2. Goedkeuren (huidig account)** — 1e goedkeuring
6. Wissel Phantom naar een ander lid → Connect Phantom opnieuw → **2. Goedkeuren (huidig account)** — 2e goedkeuring
7. **3. Uitvoeren**

**Bekende foutcodes:**

| Fout | Betekenis | Oplossing |
|---|---|---|
| `Custom:6008` bij Uitvoeren | `InvalidProposalStatus` — nog niet 2/2 goedkeuringen | Tweede, ander lid laten goedkeuren |
| `InvalidAccountData` | Verkeerd/verouderd program-ID of buffer-adres ingevuld (dropdown-preset kan stale zijn) | Handmatig de correcte, huidige waarden invullen i.p.v. op de preset te vertrouwen |
| `IncorrectProgramId` | Buffer-adres bestaat niet (meer) op devnet | Nieuw buffer aanmaken (stap 1-2), verifiëren met `getAccountInfo` |

Voor `solana program set-upgrade-authority` (los van deze buffer-flow, bijv. om de authority direct over te dragen) is `--skip-new-upgrade-authority-signer-check` nodig als de nieuwe authority niet lokaal kan meetekenen — anders krijg je "missing signature for supplied pubkey".

---

## Deel 7: Links

- npm: https://www.npmjs.com/package/arcium-darkpool-sdk
- Arcium docs: https://docs.arcium.com
- Faucet: https://faucet.solana.com
- GitHub: https://github.com/anoadder-ship-it/darkpool-circuits

---

*Dark Matter Labs*
