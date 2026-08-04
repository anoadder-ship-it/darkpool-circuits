# Circuit-source per darkpool

Elke darkpool heeft zijn eigen zelfstandige `<naam>_darkpool/encrypted-ixs/`
submap met Arcis MPC-circuitcode, naar het patroon van `medical_darkpool/`.

- `trading_darkpool/encrypted-ixs/` -> place_order, match_pair, apply_fill, cancel_order, update_reputation, check_threshold
- `medical_darkpool/encrypted-ixs/` -> register_dataset, check_compatibility, update_reputation, check_threshold
- `supply_chain_darkpool/encrypted-ixs/` -> register_supply, match_pair, apply_fill, cancel_supply, update_reputation, check_threshold
- `chip_darkpool/encrypted-ixs/` -> register_chip, match_pair, apply_fill, cancel_chip, update_reputation, check_threshold

`update_reputation`/`check_threshold` zijn byte-identiek over alle 4 pools
(zelfde circuit, zelfde account-vorm). `match_pair` gebruikt sinds 2026-08 een
sealed-caller-variant (`Enc<Shared, T>` output i.p.v. `Enc<Mxe, T>`) zodat de
aanroeper het matchresultaat zelf kan ontsleutelen -- volledig doorgevoerd en
geverifieerd voor Chip, broncode al aanwezig maar comp-def nog niet bijgewerkt
voor Trading/Supply Chain (zie projectgeheugen voor de exacte status).

Bouwen per darkpool: `cd <naam>_darkpool && arcium build --skip-keys-sync`

**Kritiek:** Anchor-macro's lezen circuit-artefacten uit de workspace-ROOT
`build/`-map, niet uit de submap. Na elke circuitwijziging moet je alle
`<circuit_naam>.*`-bestanden (niet alleen `.arcis`+`.hash` -- ook `.idarc`,
de daadwerkelijke signature die Arcium inbakt) kopiëren van de submap naar
de root:
```bash
cp <naam>_darkpool/build/<circuit_naam>.* build/
```
Vergeet je dit, dan krijg je een verwarrende halve-succes-staat: de juiste
circuit-hash/bron-URL, maar een verouderde argument-signature.

De gedeelde root-map `encrypted-ixs/` bestond voorheen en werd om beurten
overschreven tussen darkpools -- dit was de oorzaak van verloren circuit-source
voor Trading en Supply Chain (hersteld op 2026-07-20 uit chatgeschiedenis).
Deze root-map is verwijderd; gebruik voortaan uitsluitend de submappen hierboven.
