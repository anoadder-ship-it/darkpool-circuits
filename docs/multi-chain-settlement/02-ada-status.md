# ADA-verrekening — status: NIET starten

**Belangrijkste bevinding (2026-08-05):** Wormhole's Cardano-integratie
bestaat nog niet als live, werkende infrastructuur. Wat er is:

- Een Project Catalyst-voorstel (Cardano's community-financieringsprogramma)
  voor een "Ethereum to Cardano Multi-Asset Bridge Powered by Wormhole"
  https://projectcatalyst.io/funds/14/cardano-use-cases-partners-and-products/ethereum-to-cardano-multi-asset-bridge-powered-by-wormhole
- Een Treasury-voorstel op het Cardano-forum voor $5.000.000 in ADA,
  status "pre-submission discussion" (nog niet eens formeel ingediend)
  https://forum.cardano.org/t/wormhole-cardano-deployment-treasury-proposal/154470

Beide beschrijven een architectuur (Plutus-contracten, Guardian-verificatie,
EdDSA/Schnorr-handtekeningen) maar dit is **plan, geen product**.

## Wat te doen

Periodiek (bijv. elk kwartaal) opnieuw controleren:
1. Is de Cardano Treasury-stemming voor dit voorstel geweest, en aangenomen?
2. Staat er een live wADA/wrapped-ADA-mint-adres op Solana in Wormhole's
   eigen "Supported Networks"-documentatie? https://wormhole.com/docs/products/reference/supported-networks/
3. Zo ja: dit document bijwerken met het mint-adres en dan pas 03-implementatieplan.md
   voor ADA activeren.

**Niet doen:** een alternatieve/andere ADA-bridge zoeken om dit te
omzeilen -- dat zou weer een niet-Wormhole, mogelijk minder beproefde
bridge introduceren, precies het risico dat we willen vermijden.
