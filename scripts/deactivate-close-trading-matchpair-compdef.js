require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });
const anchor = require("@anchor-lang/core");
const { PublicKey, Connection, Keypair, TransactionInstruction, Transaction, SystemProgram, ComputeBudgetProgram } = require("@solana/web3.js");
const { getArciumAccountBaseSeed, getArciumProgramId, getCompDefAccOffset, getMXEAccAddress, getExecutingPoolAccAddress } = require("@arcium-hq/client");
const crypto = require("crypto");
const fs = require("fs");
const os = require("os");

const RPC = process.env.CHAINSTACK_RPC_URL;
const PROGRAM_ID_STR = "Aoqbbr3V2PkzRcbiYzme8zmAKXbSQrEm88Wj9FwntQCj";
const CLUSTER = 456;

function anchorDiscriminator(name) {
  return crypto.createHash("sha256").update(`global:${name}`).digest().subarray(0, 8);
}

async function sendAndWait(connection, owner, ix, label) {
  const tx = new Transaction().add(ComputeBudgetProgram.setComputeUnitLimit({ units: 400000 })).add(ix);
  const { blockhash } = await connection.getLatestBlockhash("confirmed");
  tx.recentBlockhash = blockhash;
  tx.feePayer = owner.publicKey;
  tx.sign(owner);
  const sig = await connection.sendRawTransaction(tx.serialize(), { skipPreflight: true });
  console.log(`${label} Tx:`, sig);
  for (let i = 0; i < 30; i++) {
    const st = await connection.getSignatureStatus(sig);
    if (st.value) { console.log(`${label} Status:`, JSON.stringify(st.value)); return st.value.err === null; }
    await new Promise(r => setTimeout(r, 1000));
  }
  console.log(`${label}: timeout`);
  return false;
}

async function main() {
  const connection = new Connection(RPC, { commitment: "confirmed" });
  const owner = Keypair.fromSecretKey(new Uint8Array(JSON.parse(fs.readFileSync(`${os.homedir()}/solana_darkpool/heartbeat.json`).toString())));
  const provider = new anchor.AnchorProvider(connection, new anchor.Wallet(owner), { commitment: "confirmed" });
  anchor.setProvider(provider);

  const programId = new PublicKey(PROGRAM_ID_STR);
  const mxeAccount = getMXEAccAddress(programId);
  const baseSeed = getArciumAccountBaseSeed("ComputationDefinitionAccount");
  const offsetBufRaw = getCompDefAccOffset("match_pair");
  const offsetBuf = Buffer.from(offsetBufRaw);
  const compOffsetU32 = offsetBuf.readUInt32LE(0);
  const [compDefPDA] = PublicKey.findProgramAddressSync([baseSeed, programId.toBuffer(), offsetBuf], getArciumProgramId());
  console.log("comp_def PDA:", compDefPDA.toBase58());
  console.log("comp_offset (u32):", compOffsetU32);

  const ARCIUM_PROG_ID = getArciumProgramId();

  // ---- DEACTIVATE ----
  {
    const discriminator = anchorDiscriminator("deactivate_computation_definition");
    const argsBuf = Buffer.alloc(4 + 32);
    argsBuf.writeUInt32LE(compOffsetU32, 0);
    programId.toBuffer().copy(argsBuf, 4);
    const data = Buffer.concat([discriminator, argsBuf]);
    const keys = [
      { pubkey: owner.publicKey, isSigner: true, isWritable: true },
      { pubkey: mxeAccount, isSigner: false, isWritable: true },
      { pubkey: compDefPDA, isSigner: false, isWritable: true },
    ];
    const ix = new TransactionInstruction({ programId: ARCIUM_PROG_ID, keys, data });
    const ok = await sendAndWait(connection, owner, ix, "DEACTIVATE");
    if (!ok) { console.log("Deactivate mislukt, stoppen."); return; }
  }

  await new Promise(r => setTimeout(r, 3000));

  // ---- CLOSE ----
  {
    const discriminator = anchorDiscriminator("close_computation_definition");
    const argsBuf = Buffer.alloc(4 + 32 + 4);
    argsBuf.writeUInt32LE(compOffsetU32, 0);
    programId.toBuffer().copy(argsBuf, 4);
    argsBuf.writeUInt32LE(CLUSTER, 36);
    const data = Buffer.concat([discriminator, argsBuf]);
    const executingPool = getExecutingPoolAccAddress(CLUSTER);
    const keys = [
      { pubkey: owner.publicKey, isSigner: true, isWritable: true },
      { pubkey: mxeAccount, isSigner: false, isWritable: true },
      { pubkey: compDefPDA, isSigner: false, isWritable: true },
      { pubkey: executingPool, isSigner: false, isWritable: true },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
    ];
    const ix = new TransactionInstruction({ programId: ARCIUM_PROG_ID, keys, data });
    const ok = await sendAndWait(connection, owner, ix, "CLOSE");
    if (!ok) { console.log("Close mislukt."); return; }
  }

  console.log("Klaar: comp-def gedeactiveerd en gesloten. Nu kan init_match_pair_comp_def opnieuw draaien.");
}
main().catch(e => console.error("Fatal:", e && e.stack));
