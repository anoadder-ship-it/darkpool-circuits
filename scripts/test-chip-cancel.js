require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });
const anchor = require("@anchor-lang/core");
const { PublicKey, ComputeBudgetProgram, Connection, Keypair, TransactionInstruction, Transaction } = require("@solana/web3.js");
const crypto = require("crypto");
const fs = require("fs");
const os = require("os");

const RPC = process.env.CHAINSTACK_RPC_URL;
const PROGRAM_ID_STR = "ActujXSW14rbGN3tBmNznVEu86Y8orXJrCnbg9BnQgqi";
const OFFER_ACCOUNT = new PublicKey("98czLEYUzEeeEfgtx8KfaEsY3cwJ7aPFguPJn1N5rdtt");

function anchorDiscriminator(name) {
  return crypto.createHash("sha256").update(`global:${name}`).digest().subarray(0, 8);
}

async function main() {
  const connection = new Connection(RPC, { commitment: "confirmed" });
  const owner = Keypair.fromSecretKey(new Uint8Array(JSON.parse(fs.readFileSync(`${os.homedir()}/solana_darkpool/heartbeat.json`).toString())));
  const programId = new PublicKey(PROGRAM_ID_STR);
  const discriminator = anchorDiscriminator("cancel_chip");

  const keys = [
    { pubkey: owner.publicKey, isSigner: true, isWritable: false },
    { pubkey: OFFER_ACCOUNT, isSigner: false, isWritable: true },
  ];

  const ix = new TransactionInstruction({ programId, keys, data: discriminator });
  const tx = new Transaction().add(ComputeBudgetProgram.setComputeUnitLimit({ units: 100000 })).add(ix);
  const { blockhash } = await connection.getLatestBlockhash("confirmed");
  tx.recentBlockhash = blockhash;
  tx.feePayer = owner.publicKey;
  tx.sign(owner);

  const sig = await connection.sendRawTransaction(tx.serialize(), { skipPreflight: true });
  console.log("cancel_chip Tx:", sig);
  for (let i = 0; i < 30; i++) {
    const st = await connection.getSignatureStatus(sig);
    if (st.value) { console.log("Status:", JSON.stringify(st.value)); break; }
    await new Promise(r => setTimeout(r, 1000));
  }
}
main().catch(e => console.error("Fatal:", e && e.stack));
