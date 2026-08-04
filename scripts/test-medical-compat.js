require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });
const anchor = require("@anchor-lang/core");
const { PublicKey, ComputeBudgetProgram, Connection, Keypair, TransactionInstruction, Transaction, SystemProgram } = require("@solana/web3.js");
const {
  getArciumAccountBaseSeed, getArciumProgramId, getCompDefAccOffset, getMXEAccAddress,
  getMempoolAccAddress, getExecutingPoolAccAddress, getComputationAccAddress, getClusterAccAddress,
  getMXEPublicKey, RescueCipher, x25519, getFeePoolAccAddress, getClockAccAddress,
} = require("@arcium-hq/client");
const crypto = require("crypto");
const fs = require("fs");
const os = require("os");

const RPC = process.env.CHAINSTACK_RPC_URL;
const PROGRAM_ID_STR = "5wEVER7Xxtxs9mTpMG5EyP9ybrzGdkQM9pgBTLEeoj9x";
const CLUSTER = 456;
const SIGN_PDA_SEED = Buffer.from("ArciumSignerAccount");
const DATASET_PDA = "6pN2JG9fURGe8EchDuenzCXds2EeBBZjocgVrZjLzT85";

const MINI_IDL = {
  address: PROGRAM_ID_STR,
  metadata: { name: "medical_darkpool", version: "0.1.0", spec: "0.1.0" },
  instructions: [
    {
      name: "check_compatibility",
      discriminator: Array.from(crypto.createHash("sha256").update("global:check_compatibility").digest().subarray(0, 8)),
      accounts: [
        { name: "payer", writable: true, signer: true },
        { name: "sign_pda_account", writable: true },
        { name: "mxe_account" },
        { name: "mempool_account", writable: true },
        { name: "executing_pool", writable: true },
        { name: "computation_account", writable: true },
        { name: "comp_def_account" },
        { name: "cluster_account", writable: true },
        { name: "pool_account", writable: true },
        { name: "clock_account", writable: true },
        { name: "dataset_account" },
        { name: "system_program" },
        { name: "arcium_program" },
      ],
      args: [
        { name: "computation_offset", type: "u64" },
        { name: "enc_min_samples", type: { array: ["u8", 32] } },
        { name: "enc_age_min", type: { array: ["u8", 32] } },
        { name: "enc_age_max", type: { array: ["u8", 32] } },
        { name: "enc_modality", type: { array: ["u8", 32] } },
        { name: "pubkey", type: { array: ["u8", 32] } },
        { name: "nonce1", type: "u128" },
        { name: "nonce2", type: "u128" },
      ],
    },
  ],
};

async function main() {
  const connection = new Connection(RPC, { commitment: "confirmed" });
  const owner = Keypair.fromSecretKey(new Uint8Array(JSON.parse(fs.readFileSync(`${os.homedir()}/solana_darkpool/heartbeat.json`).toString())));
  const provider = new anchor.AnchorProvider(connection, new anchor.Wallet(owner), { commitment: "confirmed" });
  anchor.setProvider(provider);

  const programId = new PublicKey(PROGRAM_ID_STR);
  const mxeAccount = getMXEAccAddress(programId);
  const mxeKey = await getMXEPublicKey(provider, programId);
  if (!mxeKey) { console.log("geen MXE-sleutel"); return; }

  // Query-sleutelpaar (voor de Shared-versleutelde query-velden)
  const priv = x25519.utils.randomSecretKey();
  const cipher = new RescueCipher(x25519.getSharedSecret(priv, mxeKey));
  const pubArr = Array.from(x25519.getPublicKey(priv));

  const minSamples = 10n, ageMin = 20n, ageMax = 60n, modality = 1n;

  const nb2 = crypto.randomBytes(16);
  const cts = cipher.encrypt([minSamples, ageMin, ageMax, modality], nb2).map(ct => Array.from(ct));
  let nonce2Big = 0n; for (let i = 15; i >= 0; i--) nonce2Big = (nonce2Big << 8n) | BigInt(nb2[i]);
  const nonce2 = new anchor.BN(nonce2Big.toString());

  // nonce1 dekt de dataset-referentie (Mxe-eigendom via .account())
  const nb1 = crypto.randomBytes(16);
  let nonce1Big = 0n; for (let i = 15; i >= 0; i--) nonce1Big = (nonce1Big << 8n) | BigInt(nb1[i]);
  const nonce1 = new anchor.BN(nonce1Big.toString());

  const offBytes = crypto.randomBytes(8);
  let offBig = 0n; for (let i = 7; i >= 0; i--) offBig = (offBig << 8n) | BigInt(offBytes[i]);
  const computationOffset = new anchor.BN(offBig.toString());

  const baseSeed = getArciumAccountBaseSeed("ComputationDefinitionAccount");
  const compOffset = getCompDefAccOffset("check_compatibility");
  const compDefPDA = PublicKey.findProgramAddressSync([baseSeed, programId.toBuffer(), compOffset], getArciumProgramId())[0];
  const [signPdaAccount] = PublicKey.findProgramAddressSync([SIGN_PDA_SEED], programId);

  const coder = new anchor.BorshInstructionCoder(MINI_IDL);
  const data = coder.encode("check_compatibility", {
    computation_offset: computationOffset,
    enc_min_samples: cts[0],
    enc_age_min: cts[1],
    enc_age_max: cts[2],
    enc_modality: cts[3],
    pubkey: pubArr,
    nonce1: nonce1,
    nonce2: nonce2,
  });

  const keys = [
    { pubkey: owner.publicKey, isSigner: true, isWritable: true },
    { pubkey: signPdaAccount, isSigner: false, isWritable: true },
    { pubkey: mxeAccount, isSigner: false, isWritable: false },
    { pubkey: getMempoolAccAddress(CLUSTER), isSigner: false, isWritable: true },
    { pubkey: getExecutingPoolAccAddress(CLUSTER), isSigner: false, isWritable: true },
    { pubkey: getComputationAccAddress(CLUSTER, computationOffset), isSigner: false, isWritable: true },
    { pubkey: compDefPDA, isSigner: false, isWritable: false },
    { pubkey: getClusterAccAddress(CLUSTER), isSigner: false, isWritable: true },
    { pubkey: getFeePoolAccAddress(), isSigner: false, isWritable: true },
    { pubkey: getClockAccAddress(), isSigner: false, isWritable: true },
    { pubkey: new PublicKey(DATASET_PDA), isSigner: false, isWritable: false },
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
  console.log("check_compatibility Tx:", sig);
  for (let i = 0; i < 30; i++) {
    const st = await connection.getSignatureStatus(sig);
    if (st.value) { console.log("Status:", JSON.stringify(st.value)); break; }
    await new Promise(r => setTimeout(r, 1000));
  }
}
main().catch(e => console.error("Fatal:", e && e.stack));
