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
const PROGRAM_ID_STR = "Aoqbbr3V2PkzRcbiYzme8zmAKXbSQrEm88Wj9FwntQCj";
const CLUSTER = 456;
const SIGN_PDA_SEED = Buffer.from("ArciumSignerAccount");

const MINI_IDL = {
  address: PROGRAM_ID_STR,
  metadata: { name: "solana_darkpool", version: "0.1.0", spec: "0.1.0" },
  instructions: [
    {
      name: "place_order",
      discriminator: Array.from(crypto.createHash("sha256").update("global:place_order").digest().subarray(0, 8)),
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
        { name: "order_account", writable: true },
        { name: "system_program" },
        { name: "arcium_program" },
      ],
      args: [
        { name: "computation_offset", type: "u64" },
        { name: "order_id", type: "u64" },
        { name: "asset_id", type: "u64" },
        { name: "is_buy", type: "bool" },
        { name: "enc_bid", type: { array: ["u8", 32] } },
        { name: "enc_size", type: { array: ["u8", 32] } },
        { name: "enc_expires_at", type: { array: ["u8", 32] } },
        { name: "pubkey", type: { array: ["u8", 32] } },
        { name: "nonce", type: "u128" },
      ],
    },
  ],
};

async function placeOne(connection, provider, owner, mxeKey, orderId, assetId, isBuy, bid, size, expiresAt) {
  const programId = new PublicKey(PROGRAM_ID_STR);
  const mxeAccount = getMXEAccAddress(programId);

  const priv = x25519.utils.randomSecretKey();
  const cipher = new RescueCipher(x25519.getSharedSecret(priv, mxeKey));
  const pubArr = Array.from(x25519.getPublicKey(priv));

  const nb = crypto.randomBytes(16);
  const cts = cipher.encrypt([bid, size, expiresAt], nb).map(ct => Array.from(ct));
  let nonceBig = 0n; for (let i = 15; i >= 0; i--) nonceBig = (nonceBig << 8n) | BigInt(nb[i]);
  const nonce = new anchor.BN(nonceBig.toString());

  const offBytes = crypto.randomBytes(8);
  let offBig = 0n; for (let i = 7; i >= 0; i--) offBig = (offBig << 8n) | BigInt(offBytes[i]);
  const computationOffset = new anchor.BN(offBig.toString());

  const baseSeed = getArciumAccountBaseSeed("ComputationDefinitionAccount");
  const compOffset = getCompDefAccOffset("place_order");
  const compDefPDA = PublicKey.findProgramAddressSync([baseSeed, programId.toBuffer(), compOffset], getArciumProgramId())[0];
  const [signPdaAccount] = PublicKey.findProgramAddressSync([SIGN_PDA_SEED], programId);
  const orderIdBN = new anchor.BN(orderId);
  const orderIdBuf = orderIdBN.toArrayLike(Buffer, "le", 8);
  const [orderAccount] = PublicKey.findProgramAddressSync([Buffer.from("order"), orderIdBuf], programId);

  const coder = new anchor.BorshInstructionCoder(MINI_IDL);
  const data = coder.encode("place_order", {
    computation_offset: computationOffset,
    order_id: orderIdBN,
    asset_id: new anchor.BN(assetId),
    is_buy: isBuy,
    enc_bid: cts[0],
    enc_size: cts[1],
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
    { pubkey: getClusterAccAddress(CLUSTER), isSigner: false, isWritable: true },
    { pubkey: getFeePoolAccAddress(), isSigner: false, isWritable: true },
    { pubkey: getClockAccAddress(), isSigner: false, isWritable: true },
    { pubkey: orderAccount, isSigner: false, isWritable: true },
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
  return orderAccount;
}

async function main() {
  const connection = new Connection(RPC, { commitment: "confirmed" });
  const owner = Keypair.fromSecretKey(new Uint8Array(JSON.parse(fs.readFileSync(`${os.homedir()}/solana_darkpool/heartbeat.json`).toString())));
  const provider = new anchor.AnchorProvider(connection, new anchor.Wallet(owner), { commitment: "confirmed" });
  anchor.setProvider(provider);
  const programId = new PublicKey(PROGRAM_ID_STR);
  const mxeKey = await getMXEPublicKey(provider, programId);
  if (!mxeKey) { console.log("geen MXE-sleutel"); return; }

  const buyId = Date.now();
  const sellId = Date.now() + 1;

  console.log("Buy order (asset_id=3, bid=110, size=50):");
  const buyAcc = await placeOne(connection, provider, owner, mxeKey, buyId, 3, true, 110n, 50n, 0n);
  await new Promise(r => setTimeout(r, 2000));

  console.log("Sell order (asset_id=3, bid=100, size=30):");
  const sellAcc = await placeOne(connection, provider, owner, mxeKey, sellId, 3, false, 100n, 30n, 0n);

  console.log("\nBUY_PDA=" + buyAcc.toBase58());
  console.log("SELL_PDA=" + sellAcc.toBase58());
}
main().catch(e => console.error("Fatal:", e && e.stack));
