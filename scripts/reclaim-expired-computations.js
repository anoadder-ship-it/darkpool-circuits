require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });
const anchor = require("@anchor-lang/core");
const { PublicKey, Connection, Keypair, TransactionInstruction, Transaction, SystemProgram, ComputeBudgetProgram } = require("@solana/web3.js");
const { getMXEAccAddress, getClusterAccAddress, getComputationAccAddress, getExecutingPoolAccAddress, getFeePoolAccAddress, getArciumProgramId } = require("@arcium-hq/client");
const crypto = require("crypto");
const fs = require("fs");
const os = require("os");

const RPC = process.env.CHAINSTACK_RPC_URL;
const CLUSTER = 456;

function anchorDiscriminator(name) {
  return crypto.createHash("sha256").update(`global:${name}`).digest().subarray(0, 8);
}

async function main() {
  const connection = new Connection(RPC, { commitment: "confirmed" });
  const owner = Keypair.fromSecretKey(new Uint8Array(JSON.parse(fs.readFileSync(`${os.homedir()}/solana_darkpool/heartbeat.json`).toString())));
  const provider = new anchor.AnchorProvider(connection, new anchor.Wallet(owner), { commitment: "confirmed" });
  anchor.setProvider(provider);

  const mxeProgramId = new PublicKey("ActujXSW14rbGN3tBmNznVEu86Y8orXJrCnbg9BnQgqi"); // Chip
  const offsets = ["13413616129744106896", "4988623952499649038", "2439439917107624469", "14853093382872320428", "14890444553420960646"];
  const ARCIUM_PROG_ID = getArciumProgramId();

  for (const offStr of offsets) {
    const compOffset = new anchor.BN(offStr);
    const discriminator = anchorDiscriminator("reclaim_expired_computation_fee");
    const argsBuf = Buffer.alloc(8 + 32);
    compOffset.toArrayLike(Buffer, "le", 8).copy(argsBuf, 0);
    mxeProgramId.toBuffer().copy(argsBuf, 8);
    const data = Buffer.concat([discriminator, argsBuf]);

    const keys = [
      { pubkey: owner.publicKey, isSigner: true, isWritable: true },
      { pubkey: getMXEAccAddress(mxeProgramId), isSigner: false, isWritable: true },
      { pubkey: getClusterAccAddress(CLUSTER), isSigner: false, isWritable: true },
      { pubkey: getComputationAccAddress(CLUSTER, compOffset), isSigner: false, isWritable: true },
      { pubkey: getExecutingPoolAccAddress(CLUSTER), isSigner: false, isWritable: true },
      { pubkey: getFeePoolAccAddress(), isSigner: false, isWritable: true },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
    ];
    const ix = new TransactionInstruction({ programId: ARCIUM_PROG_ID, keys, data });
    const tx = new Transaction().add(ComputeBudgetProgram.setComputeUnitLimit({ units: 400000 })).add(ix);
    const { blockhash } = await connection.getLatestBlockhash("confirmed");
    tx.recentBlockhash = blockhash;
    tx.feePayer = owner.publicKey;
    tx.sign(owner);
    const sig = await connection.sendRawTransaction(tx.serialize(), { skipPreflight: true });
    console.log(`offset ${offStr} Tx:`, sig);
    for (let i = 0; i < 30; i++) {
      const st = await connection.getSignatureStatus(sig);
      if (st.value) { console.log(`  Status:`, JSON.stringify(st.value)); break; }
      await new Promise(r => setTimeout(r, 1000));
    }
    await new Promise(r => setTimeout(r, 1000));
  }
}
main().catch(e => console.error("Fatal:", e && e.stack));
