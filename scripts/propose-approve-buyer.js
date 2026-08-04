require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });
const { Connection, PublicKey, Keypair, TransactionInstruction, TransactionMessage } = require("@solana/web3.js");
const multisig = require("@sqds/multisig");
const crypto = require("crypto");
const fs = require("fs");

const RPC = process.env.CHAINSTACK_RPC_URL;
const MULTISIG_PDA = new PublicKey("J6dar1yhhx8NPVYbRRF2EJXRnS7eD7J4NT6X2ohGfs1b");
const VAULT_PDA = new PublicKey("EmYvQBX7WPmLDnYEhSGRPv9wWf9whAEgLnZviSc4xWqY");
const CHIP_PROGRAM_ID = new PublicKey("ActujXSW14rbGN3tBmNznVEu86Y8orXJrCnbg9BnQgqi");

// Pas dit aan naar het adres dat je wilt goedkeuren voor export-gecontroleerde handel op Chip.
// Standaard: je eigen testwallet (heartbeat.json), zodat de match_pair-test kan slagen.
const BUYER_TO_APPROVE = new PublicKey("G1qgHzMxNHqewWEKzEoV46GUXjDrsuD4P8LQ97T6gNXp");
const REGION_CODE = 1; // arbitrair voor devnet-test
const EXPIRES_AT = 0; // 0 = nooit verlopen

function anchorDiscriminator(name) {
  return crypto.createHash("sha256").update(`global:${name}`).digest().subarray(0, 8);
}

async function main() {
  const memberKeypairPath = process.argv[2];
  if (!memberKeypairPath) {
    console.error("Gebruik: node propose-approve-buyer.js <pad-naar-een-van-je-3-ledensleutels.json>");
    process.exit(1);
  }
  const connection = new Connection(RPC, { commitment: "confirmed" });
  const member = Keypair.fromSecretKey(new Uint8Array(JSON.parse(fs.readFileSync(memberKeypairPath).toString())));
  console.log("Voorstellend lid:", member.publicKey.toBase58());

  const [attestationPda] = PublicKey.findProgramAddressSync(
    [Buffer.from("compliance"), BUYER_TO_APPROVE.toBuffer()],
    CHIP_PROGRAM_ID
  );
  console.log("Compliance-attestation PDA:", attestationPda.toBase58());

  const discriminator = anchorDiscriminator("approve_buyer");
  const data = Buffer.concat([
    discriminator,
    Buffer.from(new Uint16Array([REGION_CODE]).buffer),
    Buffer.from(new BigInt64Array([BigInt(EXPIRES_AT)]).buffer),
  ]);

  const innerIx = new TransactionInstruction({
    programId: CHIP_PROGRAM_ID,
    keys: [
      { pubkey: attestationPda, isSigner: false, isWritable: true },
      { pubkey: BUYER_TO_APPROVE, isSigner: false, isWritable: false },
      { pubkey: VAULT_PDA, isSigner: true, isWritable: true },
      { pubkey: new PublicKey("11111111111111111111111111111111"), isSigner: false, isWritable: false },
    ],
    data,
  });

  const multisigInfo = await multisig.accounts.Multisig.fromAccountAddress(connection, MULTISIG_PDA);
  const transactionIndex = BigInt(multisigInfo.transactionIndex.toString()) + 1n;
  console.log("Transactie-index:", transactionIndex.toString());

  const { blockhash } = await connection.getLatestBlockhash("confirmed");
  const message = new TransactionMessage({
    payerKey: VAULT_PDA,
    recentBlockhash: blockhash,
    instructions: [innerIx],
  });

  const sigCreate = await multisig.rpc.vaultTransactionCreate({
    connection,
    feePayer: member,
    multisigPda: MULTISIG_PDA,
    transactionIndex,
    creator: member.publicKey,
    vaultIndex: 0,
    ephemeralSigners: 0,
    transactionMessage: message,
  });
  console.log("VaultTransactionCreate Tx:", sigCreate);

  const sigPropose = await multisig.rpc.proposalCreate({
    connection,
    feePayer: member,
    multisigPda: MULTISIG_PDA,
    transactionIndex,
    creator: member,
  });
  console.log("ProposalCreate Tx:", sigPropose);

  console.log("\nVoorstel aangemaakt met index", transactionIndex.toString());
  console.log("Nog nodig: 2 van de 3 leden moeten goedkeuren (proposalApprove), daarna vaultTransactionExecute.");
}
main().catch(e => console.error("Fatal:", e && e.stack));
