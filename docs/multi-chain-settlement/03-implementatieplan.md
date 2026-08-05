# Implementatieplan: SPL-mint als verrekenmiddel (Chip eerst)

Status: nog niet gestart. Volgorde en scope hieronder, voor wanneer dit
wordt opgepakt.

## Uitgangspunt

De huidige programma's nemen SOL/lamports impliciet aan als verrekeneenheid
in de escrow-/fill-logica. unit_price en fill-bedragen zijn zelf al
abstracte u64-waarden - de matchlogica raakt dit niet. De verandering zit
uitsluitend in de instructies die daadwerkelijk fondsen vasthouden of
vrijgeven.

## Stap 1: analyse huidige escrow-code (Chip) -- VOLTOOID 2026-08-05

Gelezen: chip_darkpool/src/lib.rs regels 310-430. Bevindingen:

- `create_escrow`: gebruikt `system_instruction::transfer` (native SOL)
  van koper naar de escrow-PDA, via `program::invoke`.
- `release_escrow`, `resolve_dispute`, `claim_after_timeout`: manipuleren
  ALLE drie rechtstreeks lamports via `try_borrow_mut_lamports()` op zowel
  het escrow-account als de ontvanger -- dit werkt alleen omdat het
  escrow-account een gewoon System-Program-account is dat zelf SOL
  vasthoudt.
- `EscrowAccount`-struct heeft geen mint-veld -- SOL is impliciet.

Conclusie: dit is geen kleine aanpassing van bestaande regels. Lamport-
manipulatie moet overal vervangen worden door SPL-token-CPI's
(`token::transfer`, via het `anchor_spl::token`-crate), met:
- de escrow-PDA als signing authority via PDA-seeds (`invoke_signed`,
  niet het huidige `invoke`)
- nieuwe accounts per instructie-context: token_program, een escrow-eigen
  token-account (ATA, of PDA-derived token account), koper/verkoper-ATA's
- een nieuw `mint: Pubkey`-veld in `EscrowAccount`

## Stap 1b: openstaande ontwerpvraag (nog niet beslist)

Bestaande instructies wijzigen (breaking change voor alles wat al met
deze escrow-vorm werkt) versus NIEUWE, parallelle instructies toevoegen
(`create_escrow_spl`, `release_escrow_spl`, etc., SOL-pad ongewijzigd
laten). Gegeven dat dit nog op devnet draait zonder productie-gebruikers,
is een breaking change technisch acceptabel, maar parallelle instructies
zijn veiliger om te bouwen/testen zonder de bewezen SOL-flow te
verstoren. Voorstel voor bij oppak: parallelle instructies, later
overwegen of samenvoegen zinvol is.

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
