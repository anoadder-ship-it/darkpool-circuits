# ADA-verrekening - status en opties

## Wormhole specifiek: nog niet live

Bevestigd via meerdere bronnen, laatst gecheckt 2026-08-05: Wormhole's
Cardano-integratie is een Cardano Treasury-financieringsvoorstel
($5.000.000 ADA), status "pre-submission discussion". Een Nederlandstalig
artikel (cryptobenelux.com, 7 mei 2026) bevestigt expliciet dat de deal
nog niet rond is - het is een governance-keuze die Cardano nog moet maken.
Het voorstel zelf belooft dat ADA pas binnen 60 dagen na goedkeuring +
mainnet-livegang als asset op Ethereum/Solana beschikbaar komt.

Bronnen:
- forum.cardano.org/t/wormhole-cardano-deployment-treasury-proposal/154470
- projectcatalyst.io (fund 14, Ethereum to Cardano Multi-Asset Bridge)
- cryptobenelux.com/altcoin-nieuws/wormhole-wil-5-miljoen-uit-cardano-treasury-voor-cross-chain-deployment

Periodiek herchecken: Wormhole's eigen Supported Networks-documentatie
(wormhole.com/docs/products/reference/supported-networks/) op Cardano.

## Wél al bestaande, live alternatieven (nog te verifieren)

Bij dieper onderzoek blijken er al gevestigde Cardano-bruggen te bestaan,
die niet wachten op Wormhole vereisen:

- **Milkomeda C1** - live sinds april 2022, EVM-sidechain voor Cardano,
  geaudit door Certora/Certik/Arbitrary Execution. Federated validator-set
  (minder gedecentraliseerd dan bijv. Wormhole's Guardian-model), en
  primair Ethereum-georienteerd - een directe Solana-koppeling is niet
  bevestigd, waarschijnlijk een extra bridge-hop nodig (Solana -> Ethereum
  -> Milkomeda -> Cardano), wat extra vertrouwenspunten toevoegt.
- **Wanchain (WanBridge)** - non-custodial, claimt 28+ chains inclusief
  Bitcoin/Ethereum/Solana. Genoemd (CoinBrain, jan 2026) als beste
  bridging-aggregator voor Cardano qua netwerkdekking. Vereist eigen
  verificatie: bestaat er een DIRECTE Solana<->Cardano-route, of ook hier
  een tussenstap? Nog niet gecontroleerd.

## Aanbeveling

Niet zelf bouwen (zie README.md in deze map voor de volledige afweging).
Als ADA-connectiviteit eerder gewenst is dan Wormhole's Cardano-livegang:
Wanchain is de eerste kandidaat om grondig te onderzoeken (architectuur,
audits, hoeveel TVL/bewezen trackrecord, directheid van de Solana-Cardano-
route) voordat er een keuze gemaakt wordt. Wormhole blijft de
lange-termijn-voorkeur zodra het live gaat, gezien de rest van onze suite
al op Wormhole-achtige denkwijze is voorbereid (zie 01-zbtc.md - zBTC's
eigen ontwikkelaar breidt ook naar Cardano uit, nog een derde mogelijke
route om in de gaten te houden).
