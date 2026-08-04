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
const PROGRAM_ID_STR = "ActujXSW14rbGN3tBmNznVEu86Y8orXJrCnbg9BnQgqi";
const CLUSTER = 456;
const SIGN_PDA_SEED = Buffer.from("ArciumSignerAccount");
const MOERAS_POOL = "FBcVw7fiZBz8BYxeifXRxx1BPhgDQJ8PYFA3oYwcU7aF";

const MINI_IDL = {
  address: PROGRAM_ID_STR,
  metadata: { name: "chip_darkpool", version: "0.1.0", spec: "0.1.0" },
  instructions: [
    {
      name: "register_chip",
      discriminator: Array.from(crypto.createHash("sha256").update("global:register_chip").digest().subarray(0, 8)),
      accounts: [
        { name: "payer", writable: true, signer: true },
        { name: "sign_pda_account", writable: true },
        { name: "mxe_account" },
        { name: "mempool_account", writable: true },
        { name: "executing_pool", writable: true },
        { name: "computation_account", writable: true },
        { name: "comp_def_account" },
        { name: "moeras_pool" },
        { name: "cluster_account", writable: true },
        { name: "pool_account", writable: true },
        { name: "clock_account", writable: true },
        { name: "offer_account", writable: true },
        { name: "system_program" },
        { name: "arcium_program" },
      ],
      args: [
        { name: "computation_offset", type: "u64" },
        { name: "offer_id", type: "u64" },
        { name: "chip_type", type: "u64" },
        { name: "is_supply", type: "bool" },
        { name: "enc_volume", type: { array: ["u8", 32] } },
        { name: "enc_unit_price", type: { array: ["u8", 32] } },
        { name: "enc_expires_at", type: { array: ["u8", 32] } },
        { name: "pubkey", type: { array: ["u8", 32] } },
        { name: "nonce", type: "u128" },
      ],
    },
  ],
};

async function registerOne(connection, provider, owner, mxeKey, offerId, chipType, isSupply, volume, unitPrice, expiresAt) {
  const programId = new PublicKey(PROGRAM_ID_STR);
  const mxeAccount = getMXEAccAddress(programId);

  const priv = x25519.utils.randomSecretKey();
  const cipher = new RescueCipher(x25519.getSharedSecret(priv, mxeKey));
  const pubArr = Array.from(x25519.getPublicKey(priv));

  const nb = crypto.randomBytes(16);
  const cts = cipher.encrypt([volume, unitPrice, expiresAt], nb).map(ct => Array.from(ct));
  let nonceBig = 0n; for (let i = 15; i >= 0; i--) nonceBig = (nonceBig << 8n) | BigInt(nb[i]);
  const nonce = new anchor.BN(nonceBig.toString());

  const offBytes = crypto.randomBytes(8);
  let offBig = 0n; for (let i = 7; i >= 0; i--) offBig = (offBig << 8n) | BigInt(offBytes[i]);
  const computationOffset = new anchor.BN(offBig.toString());

  const baseSeed = getArciumAccountBaseSeed("ComputationDefinitionAccount");
  const compOffset = getCompDefAccOffset("register_chip");
  const compDefPDA = PublicKey.findProgramAddressSync([baseSeed, programId.toBuffer(), compOffset], getArciumProgramId())[0];
  const [signPdaAccount] = PublicKey.findProgramAddressSync([SIGN_PDA_SEED], programId);
  const offerIdBN = new anchor.BN(offerId);
  const offerIdBuf = offerIdBN.toArrayLike(Buffer, "le", 8);
  const [offerAccount] = PublicKey.findProgramAddressSync([Buffer.from("offer"), offerIdBuf], programId);

  const coder = new anchor.BorshInstructionCoder(MINI_IDL);
  const data = coder.encode("register_chip", {
    computation_offset: computationOffset,
    offer_id: offerIdBN,
    chip_type: new anchor.BN(chipType),
    is_supply: isSupply,
    enc_volume: cts[0],
    enc_unit_price: cts[1],
    enc_expires_at: cts[2],
    pubkey: pubArr,
    nonce: nonce,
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
    { pubkey: getClusterAccAddress(CLUSTER), isSigner: false, isWritable: true },
    { pubkey: getFeePoolAccAddress(), isSigner: false, isWritable: true },
    { pubkey: getClockAccAddress(), isSigner: false, isWritable: true },
    { pubkey: offerAccount, isSigner: false, isWritable: true },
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
  for (let i = 0; i < 30; i++) {
    const st = await connection.getSignatureStatus(sig);
    if (st.value) { console.log(`  Tx: ${sig}  Status: ${JSON.stringify(st.value)}`); break; }
    await new Promise(r => setTimeout(r, 1000));
  }
  return offerAccount;
}

async function main() {
  const connection = new Connection(RPC, { commitment: "confirmed" });
  const owner = Keypair.fromSecretKey(new Uint8Array(JSON.parse(fs.readFileSync(`${os.homedir()}/solana_darkpool/heartbeat.json`).toString())));
  const provider = new anchor.AnchorProvider(connection, new anchor.Wallet(owner), { commitment: "confirmed" });
  anchor.setProvider(provider);
  const programId = new PublicKey(PROGRAM_ID_STR);
  const mxeKey = await getMXEPublicKey(provider, programId);
  if (!mxeKey) { console.log("geen MXE-sleutel"); return; }

  const supplyId = Date.now();
  const demandId = Date.now() + 1;

  console.log("Supply (chip_type=5, volume=100, prijs=30):");
  const supplyAcc = await registerOne(connection, provider, owner, mxeKey, supplyId, 5, true, 100n, 30n, 0n);
  await new Promise(r => setTimeout(r, 2000));

  console.log("Demand (chip_type=5, volume=60, prijs=35):");
  const demandAcc = await registerOne(connection, provider, owner, mxeKey, demandId, 5, false, 60n, 35n, 0n);

  console.log("\nSUPPLY_PDA=" + supplyAcc.toBase58());
  console.log("DEMAND_PDA=" + demandAcc.toBase58());
}
main().catch(e => console.error("Fatal:", e && e.stack));
