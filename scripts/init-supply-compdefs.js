require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });
const anchor = require("@anchor-lang/core");
const { PublicKey, ComputeBudgetProgram, Connection, Keypair, TransactionInstruction, Transaction, SystemProgram } = require("@solana/web3.js");
const { getArciumAccountBaseSeed, getArciumProgramId, getCompDefAccOffset, getMXEAccAddress, getLookupTableAddress, getArciumProgram } = require("@arcium-hq/client");
const crypto = require("crypto");
const fs = require("fs");
const os = require("os");

const RPC = process.env.CHAINSTACK_RPC_URL;
const PROGRAM_ID_STR = "9hx3ycp3sRmSGr76YTZPbhJjWqTiP9JR3fU8wUJAzbS4";
const LUT_PROGRAM_ID = new PublicKey("AddressLookupTab1e1111111111111111111111111");
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

function anchorDiscriminator(name) {
  return crypto.createHash("sha256").update(`global:${name}`).digest().subarray(0, 8);
}

async function sendIx(connection, owner, keys, discriminator, programId) {
  const ix = new TransactionInstruction({ programId, keys, data: discriminator });
  const tx = new Transaction().add(ComputeBudgetProgram.setComputeUnitLimit({ units: 600000 })).add(ix);
  const { blockhash } = await connection.getLatestBlockhash("confirmed");
  tx.recentBlockhash = blockhash;
  tx.feePayer = owner.publicKey;
  tx.sign(owner);
  const sig = await connection.sendRawTransaction(tx.serialize(), { skipPreflight: true });
  for (let i = 0; i < 30; i++) {
    const st = await connection.getSignatureStatus(sig);
    if (st.value) return { sig, status: st.value };
    await sleep(1000);
  }
  return { sig, status: null };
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
  const baseSeed = getArciumAccountBaseSeed("ComputationDefinitionAccount");

  const defs = [
    ["register_supply", "init_register_supply_comp_def"],
    ["match_pair", "init_match_pair_comp_def"],
    ["apply_fill", "init_apply_fill_comp_def"],
    ["update_reputation", "init_update_reputation_comp_def"],
    ["check_threshold", "init_check_threshold_comp_def"],
  ];

  for (const [circuit, method] of defs) {
    console.log(`\n### ${circuit} (${method}) ###`);
    const offset = getCompDefAccOffset(circuit);
    const compDefPDA = PublicKey.findProgramAddressSync([baseSeed, programId.toBuffer(), offset], getArciumProgramId())[0];
    const existing = await connection.getAccountInfo(compDefPDA);
    if (existing) { console.log("al geinitialiseerd, overslaan"); continue; }

    const discriminator = anchorDiscriminator(method);
    const keys = [
      { pubkey: owner.publicKey, isSigner: true, isWritable: true },
      { pubkey: mxeAccount, isSigner: false, isWritable: true },
      { pubkey: compDefPDA, isSigner: false, isWritable: true },
      { pubkey: lutAddress, isSigner: false, isWritable: true },
      { pubkey: LUT_PROGRAM_ID, isSigner: false, isWritable: false },
      { pubkey: getArciumProgramId(), isSigner: false, isWritable: false },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
    ];
    const { sig, status } = await sendIx(connection, owner, keys, discriminator, programId);
    console.log("Tx:", sig);
    console.log("Status:", JSON.stringify(status));
    await sleep(1500);
  }
  console.log("\nKlaar.");
}
main().catch(e => console.error("Fatal:", e && e.message));
