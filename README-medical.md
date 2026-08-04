# Medical Data Darkpool

Privacy-preserving dataset matching for healthcare research on Solana, built on [Arcium](https://arcium.com) MPC. Hospitals discover compatible datasets for research collaboration without sharing raw patient data.

**Program:** [`5wEVER7Xxtxs9mTpMG5EyP9ybrzGdkQM9pgBTLEeoj9x`](https://explorer.solana.com/address/5wEVER7Xxtxs9mTpMG5EyP9ybrzGdkQM9pgBTLEeoj9x?cluster=devnet)
**SDK:** [arcium-darkpool-sdk](https://www.npmjs.com/package/arcium-darkpool-sdk) (`MedicalClient`)

---

## Problem

Hospitals hold datasets that could train better research models — but sharing raw patient data raises GDPR/HIPAA concerns and competitive-disclosure risk. Datasets stay siloed even when a match would clearly benefit both sides.

## Solution

A hospital registers an encrypted dataset profile as its own on-chain record. A researcher submits an encrypted compatibility query against a chosen dataset record. The `check_compatibility` circuit mixes two encryption domains in one call — the dataset's ciphertexts are MXE-owned (read by reference, one nonce), while the query fields are freshly encrypted client-side with their own ephemeral session key. Only the outcome comes back.

---

## Instructions

| Instruction | Encrypted fields | Notes |
|---|---|---|
| `register_dataset` | sample_count, age_mean, gender_female, data_modality | Plaintext: `disease_code`, `owner`. Creates one record. |
| `check_compatibility` | min_samples, age_min, age_max, modality (query side) | Compares against an existing dataset record by address. |
| `remove_dataset` | — | On-chain instruction, plaintext ownership check — not yet wrapped by `MedicalClient`. |

Dataset fields (illustrative encoding used by the demo):

| Field | Encoding | Example |
|---|---|---|
| `diseaseCode` | ICD-10 category as a number | `340` = C34 lung cancer |
| `ageMean` | age × 10 | `580` = 58.0 years |
| `genderFemale` | percentage 0-100 | `40` |
| `dataModality` | `1`=genomic, `2`=imaging, `3`=lab, `4`=clinical, ... | see [SDK demo](https://www.npmjs.com/package/arcium-darkpool-sdk) for the full expanded list |

Circuit source: [medical-circuits](https://github.com/anoadder-ship-it/medical-circuits)

---

## Quick start

```bash
npm install arcium-darkpool-sdk
```

```typescript
import { MedicalClient } from "arcium-darkpool-sdk";

const client = new MedicalClient(walletKeypair, { heliusApiKey: "your-key", cluster: "devnet" });

const dataset = await client.registerDataset({
  datasetId: 1n, diseaseCode: 340n /* C34 lung cancer */,
  sampleCount: 5000n, ageMean: 580n /* 58.0 yrs */, genderFemale: 40n, dataModality: 2n /* imaging */,
});

await client.checkCompatibility({
  datasetPda: dataset.datasetPda,
  minSamples: 1000n, ageMin: 500n, ageMax: 700n, modality: 2n,
});
```

---

## Regulatory position

Designed with GDPR Article 9 / HIPAA compatibility in mind — raw patient data never leaves the hospital, only encrypted profile metadata reaches the chain, and MPC produces a non-reversible outcome. *Not legal advice.*

---

## Related projects

| Project | Description |
|---|---|
| [Trading Darkpool](https://github.com/anoadder-ship-it/darkpool-circuits) | Encrypted order matching |
| [Supply Chain Darkpool](https://github.com/anoadder-ship-it/supply-chain-circuits) | Encrypted inventory matching |
| [Chip Marketplace](https://github.com/anoadder-ship-it/chip-circuits) | Encrypted semiconductor marketplace |
| [arcium-darkpool-sdk](https://www.npmjs.com/package/arcium-darkpool-sdk) | TypeScript SDK for all four darkpools |

## License

MIT
