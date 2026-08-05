# Multi-chain verrekening — onderzoek + implementatieplan

**Status: voorbereiding, nog niet geïmplementeerd.** Doel: darkpool-assets
verhandelbaar maken tegen BTC/ADA/andere waarden, zonder een eigen bridge te
bouwen of te beheren (zie projectgeheugen 2026-08-05 voor de volledige
afweging: eigen bridges zijn historisch het meest gehackte deel van crypto;
`pqc-crosschain` bleek bij onderzoek een dun skelet, geen bruikbare basis).

## Volgorde

1. **zBTC — nu voorbereiden.** Live, bewezen, non-custodial 1:1-BTC-token
   op Solana zelf. Zie `01-zbtc.md`.
2. **Wormhole-wrapped-ADA — NOG NIET starten.** Wormhole's Cardano-brug
   bestaat per augustus 2026 nog niet live — het is een lopend
   financieringsvoorstel bij Cardano's Project Catalyst ($5M ADA,
   "pre-submission discussion" stadium). Zie `02-ada-status.md` voor de
   bron en een periodieke check of dit intussen live is gegaan.
3. **Overige chains** — pas overwegen na zBTC succesvol geïntegreerd en
   getest; geen concrete kandidaat nu.

## Wat er daadwerkelijk moet veranderen (samenvatting, detail in 03-implementatieplan.md)

- Geen nieuwe bridge, geen eigen cryptografie
- Escrow/settlement-instructies (Chip eerst, heeft al echte escrow)
  uitbreiden met een `mint`-parameter i.p.v. SOL aan te nemen
- SDK-clients krijgen een `settlementMint`-parameter op de betreffende
  methodes
- Bounded uitbreiding, geen architectuurwijziging — de per-record-matching
  zelf blijft ongewijzigd, dit raakt alleen de fondsafhandeling
