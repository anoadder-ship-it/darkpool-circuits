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
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

function anchorDiscriminator(name) {
  return crypto.createHash("sha256").update(`global:${name}`).digest().subarray(0, 8);
}

function bufToBigIntLE(buf) {
  let v = 0n;
  for (let i = buf.length - 1; i >= 0; i--) v = (v << 8n) | BigInt(buf[i]);
  return v;
}

// Anchor borsh-serialiseert instructie-args in declaratievolgorde.
function encodeArgs(fields) {
  const parts = [];
  for (const f of fields) {
    if (f.type === "u64") { const b = Buffer.alloc(8); b.writeBigUInt64LE(BigInt(f.value)); parts.push(b); }
    else if (f.type === "bool") { parts.push(Buffer.from([f.value ? 1 : 0])); }
    else if (f.type === "bytes32") { parts.push(Buffer.from(f.value)); }
    else if (f.type === "u128") {
      const b = Buffer.alloc(16);
      let v = BigInt(f.value);
      for (let i = 0; i < 16; i++) { b[i] = Number(v & 0xffn); v >>= 8n; }
      parts.push(b);
    }
  }
  return Buffer.concat(parts);
}

async function main() {
  const connection = new Connection(RPC, { commitment: "confirmed" });
  const owner = Keypair.fromSecretKey(new Uint8Array(JSON.parse(fs.readFileSync(`${os.homedir()}/solana_darkpool/heartbeat.json`).toString())));
  const provider = new anchor.AnchorProvider(connection, new anchor.Wallet(owner), { commitment: "confirmed" });
  anchor.setProvider(provider);

  const programId = new PublicKey(PROGRAM_ID_STR);
  const mxeAccount = getMXEAccAddress(programId);
  const mxeKey = await getMXEPublicKey(provider, programId);
  console.log("MXE-sleutel:", mxeKey ? "gevonden" : "NIET gevonden");
  if (!mxeKey) { console.log("kan niet doorgaan zonder MXE-sleutel"); return; }

  const priv = x25519.utils.randomSecretKey();
  const cipher = new RescueCipher(x25519.getSharedSecret(priv, mxeKey));
  const pubArr = Array.from(x25519.getPublicKey(priv));

  const orderId = BigInt(Date.now());
  const assetId = 1n;
  const isBuy = true;
  const bid = 100n, size = 10n, expiresAt = 0n;

  const nb = crypto.randomBytes(16);
  console.log("debug pubArr.length:", pubArr.length);
  const cts = cipher.encrypt([bid, size, expiresAt], nb).map(ct => Array.from(ct));
  console.log("debug cts lengths:", cts.map(x => x.length));
  console.log("debug nb.length:", nb.length);
  const nonce = bufToBigIntLE(nb);

  const off = crypto.randomBytes(8);
  const computationOffset = bufToBigIntLE(off);

  const baseSeed = getArciumAccountBaseSeed("ComputationDefinitionAccount");
  const compOffset = getCompDefAccOffset("place_order");
  const compDefPDA = PublicKey.findProgramAddressSync([baseSeed, programId.toBuffer(), compOffset], getArciumProgramId())[0];

  const SIGN_PDA_SEED = Buffer.from("ArciumSignerAccount");
  const [signPdaAccount] = PublicKey.findProgramAddressSync([SIGN_PDA_SEED], programId);

  const orderIdBuf = Buffer.alloc(8);
  orderIdBuf.writeBigUInt64LE(orderId);
  const [orderAccount] = PublicKey.findProgramAddressSync([Buffer.from("order"), orderIdBuf], programId);

  const keys = [
    { pubkey: owner.publicKey, isSigner: true, isWritable: true },
    { pubkey: signPdaAccount, isSigner: false, isWritable: true },
    { pubkey: mxeAccount, isSigner: false, isWritable: false },
    { pubkey: getMempoolAccAddress(CLUSTER), isSigner: false, isWritable: true },
    { pubkey: getExecutingPoolAccAddress(CLUSTER), isSigner: false, isWritable: true },
    { pubkey: getComputationAccAddress(CLUSTER, new anchor.BN(computationOffset.toString())), isSigner: false, isWritable: true },
    { pubkey: compDefPDA, isSigner: false, isWritable: false },
    { pubkey: getClusterAccAddress(CLUSTER), isSigner: false, isWritable: true },
    { pubkey: getFeePoolAccAddress(), isSigner: false, isWritable: true },
    { pubkey: getClockAccAddress(), isSigner: false, isWritable: true },
    { pubkey: orderAccount, isSigner: false, isWritable: true },
    { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
    { pubkey: getArciumProgramId(), isSigner: false, isWritable: false },
  ];

  const discriminator = anchorDiscriminator("place_order");
  const argsData = encodeArgs([
    { type: "u64", value: computationOffset },
    { type: "u64", value: orderId },
    { type: "u64", value: assetId },
    { type: "bool", value: isBuy },
    { type: "bytes32", value: cts[0] },
    { type: "bytes32", value: cts[1] },
    { type: "bytes32", value: cts[2] },
    { type: "bytes32", value: pubArr },
    { type: "u128", value: nonce },
  ]);
  const data = Buffer.concat([discriminator, argsData]);

  const ix = new TransactionInstruction({ programId, keys, data });
  const tx = new Transaction().add(ComputeBudgetProgram.setComputeUnitLimit({ units: 1400000 })).add(ix);
  const { blockhash } = await connection.getLatestBlockhash("confirmed");
  tx.recentBlockhash = blockhash;
  tx.feePayer = owner.publicKey;
  tx.sign(owner);

  const sig = await connection.sendRawTransaction(tx.serialize(), { skipPreflight: true });
  console.log("place_order Tx:", sig);
  console.log("order_account PDA:", orderAccount.toBase58());
  for (let i = 0; i < 30; i++) {
    const st = await connection.getSignatureStatus(sig);
    if (st.value) { console.log("Status:", JSON.stringify(st.value)); break; }
    await sleep(1000);
  }
}
main().catch(e => console.error("Fatal:", e && e.stack));
