require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });
const anchor = require("@anchor-lang/core");
const { PublicKey, ComputeBudgetProgram, Connection, Keypair, TransactionInstruction, Transaction, SystemProgram } = require("@solana/web3.js");
const { getArciumAccountBaseSeed, getArciumProgramId, getCompDefAccOffset, getMXEAccAddress, getLookupTableAddress, getArciumProgram } = require("@arcium-hq/client");
const crypto = require("crypto");
const fs = require("fs");
const os = require("os");

const RPC = process.env.CHAINSTACK_RPC_URL;
const PROGRAM_ID_STR = "F6XJPdbNX5JrA8CWQQbAjgaamZXx8YuyRz6S4PQExswF";
const LUT_PROGRAM_ID = new PublicKey("AddressLookupTab1e1111111111111111111111111");

function anchorDiscriminator(name) {
  return crypto.createHash("sha256").update(`global:${name}`).digest().subarray(0, 8);
}

async function main() {
  const connection = new Connection(RPC, { commitment: "confirmed" });
  const owner = Keypair.fromSecretKey(new Uint8Array(JSON.parse(fs.readFileSync(`${os.homedir()}/solana_darkpool/heartbeat.json`).toString())));
  const provider = new anchor.AnchorProvider(connection, new anchor.Wallet(owner), { commitment: "confirmed" });
  anchor.setProvider(provider);

  const programId = new PublicKey(PROGRAM_ID_STR);
  const mxeAccount = getMXEAccAddress(programId);
  const arciumProgram = getArciumProgram(provider);
  const mxeAcc = await arciumProgram.account.mxeAccount.fetch(mxeAccount);
  const lutAddress = getLookupTableAddress(programId, mxeAcc.lutOffsetSlot);

  const circuit = "update_reputation";
  const baseSeed = getArciumAccountBaseSeed("ComputationDefinitionAccount");
  const offset = getCompDefAccOffset(circuit);
  const compDefPDA = PublicKey.findProgramAddressSync([baseSeed, programId.toBuffer(), offset], getArciumProgramId())[0];

  const discriminator = anchorDiscriminator("init_update_reputation_comp_def");
  const keys = [
    { pubkey: owner.publicKey, isSigner: true, isWritable: true },       // payer
    { pubkey: mxeAccount, isSigner: false, isWritable: true },           // mxe_account
    { pubkey: compDefPDA, isSigner: false, isWritable: true },           // comp_def_account
    { pubkey: lutAddress, isSigner: false, isWritable: true },           // address_lookup_table
    { pubkey: LUT_PROGRAM_ID, isSigner: false, isWritable: false },      // lut_program
    { pubkey: getArciumProgramId(), isSigner: false, isWritable: false },// arcium_program
    { pubkey: SystemProgram.programId, isSigner: false, isWritable: false }, // system_program
  ];
  const ix = new TransactionInstruction({ programId, keys, data: discriminator });

  const tx = new Transaction().add(ComputeBudgetProgram.setComputeUnitLimit({ units: 600000 })).add(ix);
  const { blockhash } = await connection.getLatestBlockhash("confirmed");
  tx.recentBlockhash = blockhash;
  tx.feePayer = owner.publicKey;
  tx.sign(owner);

  const sig = await connection.sendRawTransaction(tx.serialize(), { skipPreflight: true });
  console.log("Verzonden:", sig);
  for (let i = 0; i < 30; i++) {
    const st = await connection.getSignatureStatus(sig);
    if (st.value) { console.log("Status:", JSON.stringify(st.value)); break; }
    await new Promise(r => setTimeout(r, 1000));
  }
}
main().catch(e => console.error("Fatal:", e && e.message));
