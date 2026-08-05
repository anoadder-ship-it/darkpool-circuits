# ADA-verrekening - status en opties

**BELANGRIJK: dit is onderzoek/planning, GEEN beschikbare functionaliteit.**
Niets hieronder is al geimplementeerd in de darkpool-programma's of de
demo. Dit document bestaat om een toekomstige sessie een goed startpunt
te geven, niet om aan te kondigen dat iets al werkt.

## Drie kandidaten, laatst gecheckt 2026-08-05

### 1. Cardano's LayerZero-integratie + Stargate - MEEST VEELBELOVEND, nog te bevestigen

Aangekondigd februari 2026 door Hoskinson (Consensus Hong Kong 2026):
LayerZero Endpoint-smart-contracts + Stargate (een van de grootste
bestaande cross-chain-bridges qua volume) rechtstreeks op Cardano,
verbindt met 80+ chains inclusief expliciet Solana. Gebruikt het
Omnichain-Fungible-Token-standaard (burn-and-mint, geen traditionele
wrapped-tokens).

Officiele Cardano-bron (Essential Cardano, cardano's eigen educatieve
site) beschrijft dit in tegenwoordige tijd als functionerend:
essentialcardano.io/article/bridging-the-gap-cardano-goes-multichain-with-layerzero

Wel een kanttekening: sommige februari-2026-artikelen gebruiken nog
"once deployed" en noemen de exacte implementatietijdlijn niet bekend op
dat moment. Zes maanden later (nu) is het aannemelijk dat dit live is,
maar NIET bevestigd met een concreet ADA-op-Solana-mint-adres.

**Actie bij oppak: dit als eerste verifieren** - LayerZero's eigen
Solana-documentatie checken (docs.layerzero.network/v2/developers/solana)
en Stargate's interface zelf raadplegen voor een daadwerkelijk
ADA-mint-adres op Solana.

### 2. Wanchain (WanBridge) - bestaand, non-custodial, nog te verifieren

Zie eerdere versie van dit document: 28+ chains inclusief Solana, claim
van Cardano-dekking nog niet zelf geverifieerd op directheid van de route.

### 3. Wormhole - NIET live

Wormhole's eigen Cardano-integratie is een lopend Cardano-Treasury-
financieringsvoorstel ($5.000.000 ADA), status "pre-submission
discussion" per 2026-08-05, expliciet bevestigd door zowel het
voorstel zelf als een aparte bron dat een voorstel in dit stadium nog
geen echte on-chain governance-actie is (cryptobenelux.com, 7 mei 2026).

**Denk niet dat dit al Wormhole is:** een aparte, veelbesproken
aankondiging van Hoskinson (Cardano) en Yakovenko (Solana) in december
2025 ("Let's do it" / "Time to get cooking" op X) ging over een DIRECTE
Cardano-Solana-brug, LOS van Wormhole - en was op het moment van
onderzoek (meerdere bronnen dec 2025 - maart 2026) zelf ook nog puur een
aankondiging van intentie, geen bevestigd live product. Mogelijk is dit
inmiddels opgegaan in of vervangen door de LayerZero-integratie hierboven
- niet apart nagetrokken, gewoon een van beide onderzoeken bij oppak.

## Aanbeveling

Niet zelf bouwen (zie README.md in deze map). Bij oppak: eerst optie 1
(LayerZero/Stargate) grondig verifieren met een daadwerkelijk mint-adres
voordat er iets gebouwd wordt - dit lijkt de meest solide, meest recente
en meest officieel-gedragen route, maar "lijkt solide" is geen
"bevestigd werkend."
