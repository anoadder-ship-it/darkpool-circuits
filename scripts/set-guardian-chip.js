require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });
const anchor = require("@anchor-lang/core");
const { PublicKey, Connection, Keypair, TransactionInstruction, Transaction, ComputeBudgetProgram } = require("@solana/web3.js");
const crypto = require("crypto");
const fs = require("fs");
const os = require("os");

const RPC = process.env.CHAINSTACK_RPC_URL;
const PROGRAM_ID_STR = "ActujXSW14rbGN3tBmNznVEu86Y8orXJrCnbg9BnQgqi";
const NEW_GUARDIAN = "G1qgHzMxNHqewWEKzEoV46GUXjDrsuD4P8LQ97T6gNXp";

function anchorDiscriminator(name) {
  return crypto.createHash("sha256").update(`global:${name}`).digest().subarray(0, 8);
}

async function main() {
  const connection = new Connection(RPC, { commitment: "confirmed" });
  // huidige guardian ondertekent (op moment van schrijven: G1qg..., zie scripts/set-guardian-chip.js-historie voor context)
  const owner = Keypair.fromSecretKey(new Uint8Array(JSON.parse(fs.readFileSync(`${os.homedir()}/solana_darkpool/heartbeat.json`).toString())));
  const provider = new anchor.AnchorProvider(connection, new anchor.Wallet(owner), { commitment: "confirmed" });
  anchor.setProvider(provider);

  const programId = new PublicKey(PROGRAM_ID_STR);
  const poolPda = new PublicKey("FBcVw7fiZBz8BYxeifXRxx1BPhgDQJ8PYFA3oYwcU7aF");
  console.log("Moeras pool PDA:", poolPda.toBase58());

  const discriminator = anchorDiscriminator("set_guardian");
  const newGuardianBuf = new PublicKey(NEW_GUARDIAN).toBuffer();
  const data = Buffer.concat([discriminator, newGuardianBuf]);

  const keys = [
    { pubkey: poolPda, isSigner: false, isWritable: true },
    { pubkey: owner.publicKey, isSigner: true, isWritable: false },
  ];
  const ix = new TransactionInstruction({ programId, keys, data });
  const tx = new Transaction().add(ComputeBudgetProgram.setComputeUnitLimit({ units: 200000 })).add(ix);
  const { blockhash } = await connection.getLatestBlockhash("confirmed");
  tx.recentBlockhash = blockhash;
  tx.feePayer = owner.publicKey;
  tx.sign(owner);
  const sig = await connection.sendRawTransaction(tx.serialize(), { skipPreflight: true });
  console.log("set_guardian Tx:", sig);
  for (let i = 0; i < 30; i++) {
    const st = await connection.getSignatureStatus(sig);
    if (st.value) { console.log("Status:", JSON.stringify(st.value)); break; }
    await new Promise(r => setTimeout(r, 1000));
  }
}
main().catch(e => console.error("Fatal:", e && e.stack));
