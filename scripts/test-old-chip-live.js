require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });
const anchor = require("@anchor-lang/core");
const { PublicKey, ComputeBudgetProgram, Connection, Keypair } = require("@solana/web3.js");
const { getArciumAccountBaseSeed, getArciumProgramId, getCompDefAccOffset, getMXEAccAddress, getLookupTableAddress, getArciumProgram } = require("@arcium-hq/client");
const fs = require("fs");
const os = require("os");

const RPC = process.env.CHAINSTACK_RPC_URL;
const OLD_CHIP_PROGRAM_ID = "6xLjbo4yfc5j2CMu69DkycTJrGZttHzeqieXf2NPvu8o";

async function main() {
  const connection = new Connection(RPC, { commitment: "confirmed" });
  const owner = Keypair.fromSecretKey(new Uint8Array(JSON.parse(fs.readFileSync(`${os.homedir()}/solana_darkpool/heartbeat.json`).toString())));
  const wallet = new anchor.Wallet(owner);
  const provider = new anchor.AnchorProvider(connection, wallet, { commitment: "confirmed" });
  anchor.setProvider(provider);

  const IDL = JSON.parse(fs.readFileSync(`${os.homedir()}/solana_darkpool/target/idl/chip_darkpool.json`).toString());
  IDL.address = OLD_CHIP_PROGRAM_ID;
  const program = new anchor.Program(IDL, provider);
  const programId = new PublicKey(OLD_CHIP_PROGRAM_ID);

  const mxeAccount = getMXEAccAddress(programId);
  const arciumProgram = getArciumProgram(provider);
  const mxeAcc = await arciumProgram.account.mxeAccount.fetch(mxeAccount);
  const lutAddress = getLookupTableAddress(programId, mxeAcc.lutOffsetSlot);

  const circuit = "check_threshold";
  const baseSeed = getArciumAccountBaseSeed("ComputationDefinitionAccount");
  const offset = getCompDefAccOffset(circuit);
  const compDefPDA = PublicKey.findProgramAddressSync([baseSeed, programId.toBuffer(), offset], getArciumProgramId())[0];

  try {
    const tx = await program.methods.initCheckThresholdCompDef()
      .accountsPartial({ payer: owner.publicKey, mxeAccount, compDefAccount: compDefPDA, addressLookupTable: lutAddress })
      .preInstructions([ComputeBudgetProgram.setComputeUnitLimit({ units: 600000 })])
      .transaction();
    const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash("confirmed");
    tx.recentBlockhash = blockhash;
    tx.feePayer = owner.publicKey;
    tx.partialSign(owner);
    const sig = await connection.sendRawTransaction(tx.serialize(), { skipPreflight: true });
    console.log("Verzonden:", sig);
    for (let i = 0; i < 30; i++) {
      const st = await connection.getSignatureStatus(sig);
      if (st.value) { console.log("Status:", JSON.stringify(st.value)); break; }
      await new Promise(r => setTimeout(r, 1000));
    }
  } catch (e) {
    console.log("FOUT:", e.message);
  }
}
main().catch(e => console.error("Fatal:", e && e.message));
