# ADA-verrekening - status en opties

**BELANGRIJK: dit is onderzoek/planning, GEEN beschikbare functionaliteit.**
Niets hieronder is geimplementeerd in de darkpool-programma's of de demo.

## Definitieve stand na grondig bronnenonderzoek (2026-08-05, incl. GitHub en LayerZero's eigen officiele deployment-lijst)

**Geen van de nieuwe/aangekondigde ADA-Solana-routes is vandaag daadwerkelijk
live.** Eerdere aanname dat LayerZero/Stargate al gedeployed was op Cardano
bleek bij dieper bronnenonderzoek onjuist - gecorrigeerd hieronder.

### LayerZero + Stargate op Cardano - AANKONDIGING/OVEREENKOMST, GEEN DEPLOYMENT

Bronnen die dit bevestigen, van hoog naar laag gezag:

- LayerZero's eigen officiele "Deployed Endpoints"-lijst
  (docs.layerzero.network/v2/deployments/deployed-contracts) bevat GEEN
  Cardano-vermelding.
- Er bestaat een apart Project Catalyst-financieringsvoorstel getiteld
  "LayerZero Support on Cardano Testnets"
  (projectcatalyst.io/funds/14/.../layerzero-support-on-cardano-testnets)
  - dit is een voorstel om LayerZero uberhaupt op TESTNET te krijgen,
  met mainnet expliciet als latere "foundation teams can evaluate this
  for mainnet promotion"-stap daarna.
- Essential Cardano's eigen officiele artikel (11 feb 2026) zegt het
  zelf: "Development will soon be underway... ready to expand to
  Cardano once the LayerZero Endpoint is deployed" - toekomstige tijd.

Wat WEL is gebeurd (februari 2026): een bestuurlijke overeenkomst/
toezegging, goedgekeurd door het Cardano Steering Committee (IO Group,
Cardano Foundation, Emurgo, Midnight Foundation, Intersect). Geen
technische deployment. Nieuwsartikelen ("Cardano moves forward with
LayerZero", "no longer an island") beschrijven deze overeenkomst in een
toon die voortgang suggereert, maar zijn zelf ook geen bevestiging van
een werkend product.

### Hoskinson/Yakovenko-tweet-aankondiging (dec 2025) - ZELFDE STATUS

Puur intentieverklaring op X ("Let's do it" / "Time to get cooking"),
geen bevestigd technisch vervolg gevonden in bronnen tot en met maart
2026. Mogelijk (niet bevestigd) opgegaan in de LayerZero-route hierboven.

### Wormhole - NIET live, extra bevestigd via broncode

Cardano Treasury-financieringsvoorstel, "pre-submission discussion"-stadium.
Extra geverifieerd door Wormhole's eigen GitHub-organisatie (79-82 repos,
inclusief wormhole-foundation/wormhole-sdk-ts, hun officiele TypeScript
SDK) direct te doorzoeken: geen enkele Cardano-vermelding in hun eigen
broncode of SDK-documentatie. De SDK-voorbeelden noemen expliciet
Ethereum en Solana, geen Cardano. Dit bevestigt onafhankelijk van
nieuwsartikelen dat Cardano-ondersteuning niet in Wormhole's eigen
codebase zit.

## Wat WEL al bestaat en werkt (uit eerdere onderzoeksronde)

- **Milkomeda C1** - live sinds april 2022, EVM-sidechain, geaudit
  (Certora/Certik/Arbitrary Execution). Federated validator-set, primair
  Ethereum-georienteerd, directe Solana-koppeling niet bevestigd.
- **Wanchain (WanBridge)** - non-custodial, claimt 28+ chains incl.
  Solana. Directheid van een eventuele Cardano-route nog niet zelf
  geverifieerd.

## Aanbeveling (herzien)

Bij oppak: **Wanchain grondig verifieren als eerste concrete kandidaat**
(architectuur, audits, trackrecord, of er echt een directe Solana-
Cardano-route bestaat) - dit is de enige kandidaat die nu al
daadwerkelijk live lijkt te zijn met brede chain-dekking. LayerZero/
Stargate-Cardano is de lange-termijn-voorkeur zodra het daadwerkelijk
gedeployed wordt (te herchecken: heeft het Catalyst-testnet-voorstel
gewonnen/is het uitgevoerd; staat Cardano inmiddels op LayerZero's eigen
Deployed-Endpoints-lijst), maar dat is nu aantoonbaar nog niet het geval.
