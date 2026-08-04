require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });
const { PublicKey, Connection, Keypair, TransactionInstruction, Transaction, ComputeBudgetProgram, SystemProgram } = require("@solana/web3.js");
const fs = require("fs");
const os = require("os");

const RPC = process.env.CHAINSTACK_RPC_URL;
const PROGRAM_ID = new PublicKey("ActujXSW14rbGN3tBmNznVEu86Y8orXJrCnbg9BnQgqi");
const PROGRAM_DATA = new PublicKey("2SBTCkuSkmQYLEumXi71aFQBwc33QwZrr4248zifDQnh");
const BPF_LOADER_UPGRADEABLE = new PublicKey("BPFLoaderUpgradeab1e11111111111111111111111");
const ADDITIONAL_BYTES = 10240;

async function main() {
  const connection = new Connection(RPC, { commitment: "confirmed" });
  const payer = Keypair.fromSecretKey(new Uint8Array(JSON.parse(fs.readFileSync(`${os.homedir()}/solana_darkpool/heartbeat.json`).toString())));

  // ExtendProgram instruction = enum variant 6, borsh: u32 discriminator + u32 additional_bytes
  const data = Buffer.alloc(8);
  data.writeUInt32LE(6, 0); // ExtendProgram variant index
  data.writeUInt32LE(ADDITIONAL_BYTES, 4);

  const keys = [
    { pubkey: PROGRAM_DATA, isSigner: false, isWritable: true },
    { pubkey: PROGRAM_ID, isSigner: false, isWritable: true },
    { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
    { pubkey: payer.publicKey, isSigner: true, isWritable: true },
  ];

  const ix = new TransactionInstruction({ programId: BPF_LOADER_UPGRADEABLE, keys, data });
  const tx = new Transaction().add(ComputeBudgetProgram.setComputeUnitLimit({ units: 200000 })).add(ix);
  const { blockhash } = await connection.getLatestBlockhash("confirmed");
  tx.recentBlockhash = blockhash;
  tx.feePayer = payer.publicKey;
  tx.sign(payer);

  const sig = await connection.sendRawTransaction(tx.serialize(), { skipPreflight: false });
  console.log("Extend Tx:", sig);
  for (let i = 0; i < 30; i++) {
    const st = await connection.getSignatureStatus(sig);
    if (st.value) { console.log("Status:", JSON.stringify(st.value)); break; }
    await new Promise(r => setTimeout(r, 1000));
  }
}
main().catch(e => console.error("Fatal:", e && e.stack));
