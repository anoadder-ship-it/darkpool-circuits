# zBTC - technisch profiel

Bron: Zeus Network (docs.zeusnetwork.xyz), meerdere onafhankelijke
bevestigingen via web-onderzoek 2026-08-05.

## Wat het is

Non-custodial, 1:1-BTC-gedekte SPL-token op Solana. Geen centrale bewaarder
(anders dan bijvoorbeeld WBTC/cbBTC) - BTC wordt vergrendeld in Bitcoin
Taproot cold-reserve-adressen, geverifieerd via SPV-proofs on-chain, geen
KYC nodig om te minten. Beheerd door een gedecentraliseerd netwerk van
Guardians (ZeusNode) via de Zeus Program Library (ZPL).

## Mint-adres (Solana mainnet)

zBTCug3er3tLyffELcvDNrKkCymbPWysGcWihESYfLg

Nog te doen voor implementatie: dit adres on-chain verifieren via
spl-token display, en de exacte decimals opvragen. Niet aannemen dat het
8 is zoals BTC zelf - SPL-tokens kunnen afwijken.

## Relevante links

Officiele docs: docs.zeusnetwork.xyz
Prijsdata/verificatie: solflare.com/prices/zbtc

## Devnet-vraagstuk

Nog niet opgezocht of Zeus Network een devnet-versie van zBTC aanbiedt
voor testdoeleinden, of dat we voor het testen een eigen dummy-SPL-mint
met dezelfde decimals moeten gebruiken. Dat laatste is waarschijnlijker,
gezien onze hele suite nog op devnet draait.

## Let op

Zeus Network is recent overgenomen door AstarterDefiHub en breidt uit
naar Cardano. Kan op termijn ook relevant worden voor het ADA-spoor -
niet nu meenemen, wel in de gaten houden.
