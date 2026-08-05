# Implementatieplan: SPL-mint als verrekenmiddel (Chip eerst)

Status: nog niet gestart. Volgorde en scope hieronder, voor wanneer dit
wordt opgepakt.

## Uitgangspunt

De huidige programma's nemen SOL/lamports impliciet aan als verrekeneenheid
in de escrow-/fill-logica. unit_price en fill-bedragen zijn zelf al
abstracte u64-waarden - de matchlogica raakt dit niet. De verandering zit
uitsluitend in de instructies die daadwerkelijk fondsen vasthouden of
vrijgeven.

## Stap 1: analyse huidige escrow-code (Chip)

Voor er iets gewijzigd wordt: chip_darkpool/src/lib.rs's escrow-instructies
(release_escrow en gerelateerde) grondig doorlezen om precies vast te
stellen welke instructies daadwerkelijk lamports/SOL verplaatsen versus
welke puur bedragen bijhouden. Nog niet gedaan deze sessie - eerste
concrete actie bij oppak.

## Stap 2: programma-wijziging

- Escrow-account-struct: mint-veld toevoegen (Pubkey) naast het bestaande
  amount-veld
- Escrow-initialisatie-instructie: mint-parameter accepteren, het
  bijbehorende Associated-Token-Account (ATA) aanmaken/valideren i.p.v.
  aan te nemen dat het systeemprogramma/lamports gebruikt wordt
- Release-instructie: SPL-token-transfer-CPI i.p.v. lamport-transfer,
  naar de juiste ATA
- Achterwaartse compatibiliteit: SOL blijft de standaardoptie (mint =
  wrapped-SOL-mint of een expliciete "dit is SOL"-vlag) zodat bestaande
  gebruikers niets hoeven te veranderen

## Stap 3: SDK-wijziging

- ChipClient's escrow-gerelateerde methodes krijgen een optionele
  settlementMint-parameter (default: SOL/huidig gedrag)
- ATA-adresberekening toevoegen aan instructionBuilder.ts

## Stap 4: testen (devnet)

- Eigen dummy-SPL-mint aanmaken op devnet (zBTC zelf leeft op mainnet,
  niet bruikbaar voor onze devnet-tests) met dezelfde decimals als het
  echte zBTC-adres (op te zoeken in stap 1 van 01-zbtc.md)
- Volledige escrow-cyclus testen: initialiseren, vullen, vrijgeven, met
  de dummy-mint

## Stap 5: pas daarna naar de andere pools

Trading/Medical/Supply Chain hebben geen (of minder ontwikkelde)
escrow-logica - per pool apart beoordelen of/hoe relevant dit is, niet
automatisch hetzelfde patroon kopiëren.

## Niet in scope van dit plan

- Een eigen bridge bouwen (zie README.md in deze map)
- ADA/Wormhole-Cardano (zie 02-ada-status.md, nog niet live)
- Mainnet-deployment van wat dan ook (aparte, latere beslissing)
