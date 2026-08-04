require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });
const anchor = require("@anchor-lang/core");
const { PublicKey, ComputeBudgetProgram, Connection, Keypair, TransactionInstruction, Transaction, SystemProgram } = require("@solana/web3.js");
const {
  getArciumAccountBaseSeed, getArciumProgramId, getCompDefAccOffset, getMXEAccAddress,
  getMempoolAccAddress, getExecutingPoolAccAddress, getComputationAccAddress, getClusterAccAddress,
  getFeePoolAccAddress, getClockAccAddress, getMXEPublicKey, RescueCipher, x25519,
  awaitComputationFinalization,
} = require("@arcium-hq/client");
const crypto = require("crypto");
const fs = require("fs");
const os = require("os");

const RPC = process.env.CHAINSTACK_RPC_URL;
const PROGRAM_ID_STR = "ActujXSW14rbGN3tBmNznVEu86Y8orXJrCnbg9BnQgqi";
const CLUSTER = 456;
const SIGN_PDA_SEED = Buffer.from("ArciumSignerAccount");
const MOERAS_POOL = "FBcVw7fiZBz8BYxeifXRxx1BPhgDQJ8PYFA3oYwcU7aF";
const SUPPLY_PDA = "G2nqxMykaMaJM6hF2DyiGH5tQXb4HEP2iG8a9K8bCSG1";
const DEMAND_PDA = "6N6PT1hAjEgByWY4Tq2vzCqy8iy9uadVgBfkGTW5YXoD";

const MINI_IDL = {
  address: PROGRAM_ID_STR,
  metadata: { name: "chip_darkpool", version: "0.1.0", spec: "0.1.0" },
  instructions: [
    {
      name: "match_pair",
      discriminator: Array.from(crypto.createHash("sha256").update("global:match_pair").digest().subarray(0, 8)),
      accounts: [
        { name: "payer", writable: true, signer: true },
        { name: "sign_pda_account", writable: true },
        { name: "mxe_account" },
        { name: "mempool_account", writable: true },
        { name: "executing_pool", writable: true },
        { name: "computation_account", writable: true },
        { name: "comp_def_account" },
        { name: "moeras_pool" },
        { name: "compliance_attestation" },
        { name: "cluster_account", writable: true },
        { name: "pool_account", writable: true },
        { name: "clock_account", writable: true },
        { name: "supply_offer" },
        { name: "demand_offer" },
        { name: "system_program" },
        { name: "arcium_program" },
      ],
      args: [
        { name: "computation_offset", type: "u64" },
        { name: "current_time", type: "u64" },
        { name: "nonce1", type: "u128" },
        { name: "nonce2", type: "u128" },
        { name: "caller_pubkey", type: { array: ["u8", 32] } },
        { name: "caller_nonce", type: "u128" },
      ],
    },
  ],
};

function eventDiscriminator(name) {
  return crypto.createHash("sha256").update(`event:${name}`).digest().subarray(0, 8);
}

async function main() {
  const connection = new Connection(RPC, { commitment: "confirmed" });
  const owner = Keypair.fromSecretKey(new Uint8Array(JSON.parse(fs.readFileSync(`${os.homedir()}/solana_darkpool/heartbeat.json`).toString())));
  const provider = new anchor.AnchorProvider(connection, new anchor.Wallet(owner), { commitment: "confirmed" });
  anchor.setProvider(provider);

  const programId = new PublicKey(PROGRAM_ID_STR);
  const mxeAccount = getMXEAccAddress(programId);
  const mxeKey = await getMXEPublicKey(provider, programId);
  if (!mxeKey) { console.log("geen MXE-sleutel"); return; }

  // Caller-sleutelpaar: hiermee wordt het resultaat straks verzegeld
  const callerPriv = x25519.utils.randomSecretKey();
  const callerPubArr = Array.from(x25519.getPublicKey(callerPriv));
  const cipher = new RescueCipher(x25519.getSharedSecret(callerPriv, mxeKey));

  const nb1 = crypto.randomBytes(16);
  let nonce1Big = 0n; for (let i = 15; i >= 0; i--) nonce1Big = (nonce1Big << 8n) | BigInt(nb1[i]);
  const nonce1 = new anchor.BN(nonce1Big.toString());

  const nb2 = crypto.randomBytes(16);
  let nonce2Big = 0n; for (let i = 15; i >= 0; i--) nonce2Big = (nonce2Big << 8n) | BigInt(nb2[i]);
  const nonce2 = new anchor.BN(nonce2Big.toString());

  const nbCaller = crypto.randomBytes(16);
  let callerNonceBig = 0n; for (let i = 15; i >= 0; i--) callerNonceBig = (callerNonceBig << 8n) | BigInt(nbCaller[i]);
  const callerNonce = new anchor.BN(callerNonceBig.toString());

  const offBytes = crypto.randomBytes(8);
  let offBig = 0n; for (let i = 7; i >= 0; i--) offBig = (offBig << 8n) | BigInt(offBytes[i]);
  const computationOffset = new anchor.BN(offBig.toString());
  console.log("computationOffset:", computationOffset.toString());

  const currentTime = new anchor.BN(Math.floor(Date.now() / 1000));

  const baseSeed = getArciumAccountBaseSeed("ComputationDefinitionAccount");
  const compOffset = getCompDefAccOffset("match_pair");
  const compDefPDA = PublicKey.findProgramAddressSync([baseSeed, programId.toBuffer(), compOffset], getArciumProgramId())[0];
  const [signPdaAccount] = PublicKey.findProgramAddressSync([SIGN_PDA_SEED], programId);
  const [compliancePda] = PublicKey.findProgramAddressSync(
    [Buffer.from("compliance"), owner.publicKey.toBuffer()],
    programId
  );

  const coder = new anchor.BorshInstructionCoder(MINI_IDL);
  const data = coder.encode("match_pair", {
    computation_offset: computationOffset,
    current_time: currentTime,
    nonce1: nonce1,
    nonce2: nonce2,
    caller_pubkey: callerPubArr,
    caller_nonce: callerNonce,
  });

  const keys = [
    { pubkey: owner.publicKey, isSigner: true, isWritable: true },
    { pubkey: signPdaAccount, isSigner: false, isWritable: true },
    { pubkey: mxeAccount, isSigner: false, isWritable: false },
    { pubkey: getMempoolAccAddress(CLUSTER), isSigner: false, isWritable: true },
    { pubkey: getExecutingPoolAccAddress(CLUSTER), isSigner: false, isWritable: true },
    { pubkey: getComputationAccAddress(CLUSTER, computationOffset), isSigner: false, isWritable: true },
    { pubkey: compDefPDA, isSigner: false, isWritable: false },
    { pubkey: new PublicKey(MOERAS_POOL), isSigner: false, isWritable: false },
    { pubkey: compliancePda, isSigner: false, isWritable: false },
    { pubkey: getClusterAccAddress(CLUSTER), isSigner: false, isWritable: true },
    { pubkey: getFeePoolAccAddress(), isSigner: false, isWritable: true },
    { pubkey: getClockAccAddress(), isSigner: false, isWritable: true },
    { pubkey: new PublicKey(SUPPLY_PDA), isSigner: false, isWritable: false },
    { pubkey: new PublicKey(DEMAND_PDA), isSigner: false, isWritable: false },
    { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
    { pubkey: getArciumProgramId(), isSigner: false, isWritable: false },
  ];

  const ix = new TransactionInstruction({ programId, keys, data });
  const tx = new Transaction().add(ComputeBudgetProgram.setComputeUnitLimit({ units: 1400000 })).add(ix);
  const { blockhash } = await connection.getLatestBlockhash("confirmed");
  tx.recentBlockhash = blockhash;
  tx.feePayer = owner.publicKey;
  tx.sign(owner);

  const sig = await connection.sendRawTransaction(tx.serialize(), { skipPreflight: true });
  console.log("match_pair (queue) Tx:", sig);
  for (let i = 0; i < 30; i++) {
    const st = await connection.getSignatureStatus(sig);
    if (st.value) { console.log("Queue Status:", JSON.stringify(st.value)); break; }
    await new Promise(r => setTimeout(r, 1000));
  }

  console.log("Wachten op MPC-callback (max 5 min, handmatig pollen)...");
  const compAccAddr = getComputationAccAddress(CLUSTER, computationOffset);
  let callbackSig = null;
  for (let i = 0; i < 60; i++) {
    await new Promise(r => setTimeout(r, 5000));
    const info = await connection.getAccountInfo(compAccAddr, "confirmed");
    if (!info) { console.log(`[${i*5}s] computation account bestaat niet (meer) -- mogelijk al afgerond en opgeruimd`); break; }
    console.log(`[${i*5}s] computation account nog aanwezig, ${info.data.length} bytes, owner=${info.owner.toBase58()}`);
    const sigs = await connection.getSignaturesForAddress(compAccAddr, { limit: 5 }, "confirmed");
    if (sigs.length > 1) {
      console.log("Extra signatures gevonden op computation account:", sigs.map(s => s.signature));
      callbackSig = sigs[0].signature;
      break;
    }
  }
  if (!callbackSig) { console.log("Geen callback binnen 5 minuten."); return; }
  console.log("Mogelijke callback Tx:", callbackSig);

  const cbTx = await connection.getTransaction(callbackSig, { maxSupportedTransactionVersion: 0, commitment: "confirmed" });
  const logs = cbTx?.meta?.logMessages || [];
  const dataLine = logs.find(l => l.startsWith("Program data: "));
  if (!dataLine) { console.log("Geen 'Program data:'-regel gevonden in de callback-logs."); console.log(logs.join("\n")); return; }

  const raw = Buffer.from(dataLine.replace("Program data: ", ""), "base64");
  const disc = eventDiscriminator("ChipMatchEvent");
  if (!raw.subarray(0, 8).equals(disc)) {
    console.log("Discriminator matcht niet — mogelijk een ander event. Raw hex:", raw.toString("hex"));
    return;
  }
  const matchedCt = Array.from(raw.subarray(8, 40));
  const fillCt = Array.from(raw.subarray(40, 72));
  const nonceBytes = Array.from(raw.subarray(72, 88));

  const decrypted = cipher.decrypt([matchedCt, fillCt], new Uint8Array(nonceBytes));
  console.log("\n=== ONTSLEUTELD RESULTAAT ===");
  console.log("matched:", decrypted[0].toString());
  console.log("fill_volume:", decrypted[1].toString());
}
main().catch(e => console.error("Fatal:", e && e.stack));
