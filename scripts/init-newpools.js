require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });
// Eenmalige initialisatie voor Medical / Supply / Chip (nieuwe deploys):
// 1) alle init*CompDef-instructies (dynamisch uit de IDL)
// 2) initialize_registry / initialize_supply_book / initialize_chip_book (boek-account)
const anchor = require("@anchor-lang/core");
const { PublicKey, ComputeBudgetProgram, Connection, Keypair, Transaction } = require("@solana/web3.js");
const {
  getArciumAccountBaseSeed, getArciumProgramId,
  getCompDefAccOffset, getMXEAccAddress, getLookupTableAddress,
  getArciumProgram, getComputationAccAddress, getClusterAccAddress,
  getMempoolAccAddress, getExecutingPoolAccAddress,
} = require("@arcium-hq/client");
const fs = require("fs");
const os = require("os");
const crypto = require("crypto");

const RPC = process.env.CHAINSTACK_RPC_URL;
const CLUSTER = 456;
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const POOLS = [
  {
    name: "Medical",
    programId: "8dZeCyioGvs5Lq9n32ZP9jM97MiSRTXBKjkiCRqwPWmb",
    idl: "target/idl/medical_darkpool.json",
    bookMethod: "initializeRegistry",
    bookAccountName: "registryState",
    bookSeed: "registry",
    bookInitCompDef: "init_registry",
  },
  {
    name: "Supply",
    programId: "2ZSujxXU6y1yZVwP6bG72GsnL5cXF3LCwkTKz2JPDhqt",
    idl: "target/idl/supply_chain_darkpool.json",
    bookMethod: "initializeSupplyBook",
    bookAccountName: "supplyBookState",
    bookSeed: "supply_book",
    bookInitCompDef: "init_supply_book",
  },
  {
    name: "Chip",
    programId: "GN6yjobt8ygSs5KAUnAwtPKcTTzx6596yQ2zkbMt7qde",
    idl: "target/idl/chip_darkpool.json",
    bookMethod: "initializeChipBook",
    bookAccountName: "chipBookState",
    bookSeed: "chip_book",
    bookInitCompDef: "init_chip_book",
  },
];

// camelCase methodName -> snake_case circuitnaam: initInitRegistryCompDef -> init_registry
function methodToCircuit(m) {
  let s = m.replace(/^init/, "").replace(/CompDef$/, "");
  return s.replace(/([A-Z])/g, "_$1").toLowerCase().replace(/^_/, "");
}

async function sendTx(connection, tx, signers) {
  const { blockhash } = await connection.getLatestBlockhash("confirmed");
  tx.recentBlockhash = blockhash;
  tx.feePayer = signers[0].publicKey;
  for (const s of signers) tx.partialSign(s);
  const sig = await connection.sendRawTransaction(tx.serialize(), { skipPreflight: true });
  for (let i = 0; i < 60; i++) {
    const st = await connection.getSignatureStatus(sig);
    const cs = st.value && st.value.confirmationStatus;
    if (st.value && st.value.err) throw new Error(sig + " " + JSON.stringify(st.value.err));
    if (cs === "confirmed" || cs === "finalized") return sig;
    await sleep(1000);
  }
  throw new Error("Timeout " + sig);
}

async function main() {
  const connection = new Connection(RPC, { commitment: "confirmed" });
  const owner = Keypair.fromSecretKey(
    new Uint8Array(JSON.parse(fs.readFileSync(`${os.homedir()}/solana_darkpool/heartbeat.json`).toString()))
  );
  console.log("Signer:", owner.publicKey.toBase58());
  const wallet = new anchor.Wallet(owner);
  const provider = new anchor.AnchorProvider(connection, wallet, { commitment: "confirmed" });
  anchor.setProvider(provider);
  const arciumProgram = getArciumProgram(provider);

  for (const pool of POOLS) {
    console.log(`\n========== ${pool.name} (${pool.programId}) ==========`);
    const IDL = JSON.parse(fs.readFileSync(`${os.homedir()}/solana_darkpool/${pool.idl}`).toString());
    IDL.address = pool.programId;
    const program = new anchor.Program(IDL, provider);
    const programId = new PublicKey(pool.programId);

    const mxeAccount = getMXEAccAddress(programId);
    const mxeAcc = await arciumProgram.account.mxeAccount.fetch(mxeAccount);
    const lutAddress = getLookupTableAddress(programId, mxeAcc.lutOffsetSlot);

    // === 1. Alle comp-defs ===
    const initMethods = Object.keys(program.methods).filter(m => /^init.*CompDef$/.test(m));
    console.log("Comp-def-init methodes:", initMethods.join(", "));
    for (const m of initMethods) {
      const circuit = methodToCircuit(m);
      const baseSeed = getArciumAccountBaseSeed("ComputationDefinitionAccount");
      const offset = getCompDefAccOffset(circuit);
      const compDefPDA = PublicKey.findProgramAddressSync(
        [baseSeed, programId.toBuffer(), offset],
        getArciumProgramId()
      )[0];
      const existing = await connection.getAccountInfo(compDefPDA);
      if (existing) { console.log(`  ${circuit}: al geinitialiseerd, overslaan`); continue; }
      try {
        const tx = await program.methods[m]()
          .accountsPartial({
            payer: owner.publicKey,
            mxeAccount,
            compDefAccount: compDefPDA,
            addressLookupTable: lutAddress,
          })
          .preInstructions([ComputeBudgetProgram.setComputeUnitLimit({ units: 600000 })])
          .transaction();
        const sig = await sendTx(connection, tx, [owner]);
        console.log(`  ${circuit}: OK ${sig.slice(0, 16)}...`);
      } catch (e) {
        console.log(`  ${circuit}: FOUT — ${e.message.slice(0, 200)}`);
      }
      await sleep(1500);
    }

    // === 2. Boek-account initialiseren ===
    const bookPDA = PublicKey.findProgramAddressSync([Buffer.from(pool.bookSeed)], programId)[0];
    const bookExisting = await connection.getAccountInfo(bookPDA);
    if (bookExisting) {
      console.log(`Boek-account ${pool.bookSeed} bestaat al (${bookPDA.toBase58()}), overslaan`);
      continue;
    }
    try {
      const offBytes = crypto.randomBytes(8);
      const off = new anchor.BN(offBytes);
      const baseSeed = getArciumAccountBaseSeed("ComputationDefinitionAccount");
      const cdOffset = getCompDefAccOffset(pool.bookInitCompDef);
      const compDefPDA = PublicKey.findProgramAddressSync(
        [baseSeed, programId.toBuffer(), cdOffset],
        getArciumProgramId()
      )[0];
      const accs = {
        payer: owner.publicKey,
        computationAccount: getComputationAccAddress(CLUSTER, off),
        clusterAccount: getClusterAccAddress(CLUSTER),
        mxeAccount,
        mempoolAccount: getMempoolAccAddress(CLUSTER),
        executingPool: getExecutingPoolAccAddress(CLUSTER),
        compDefAccount: compDefPDA,
      };
      accs[pool.bookAccountName] = bookPDA;
      const tx = await program.methods[pool.bookMethod](off)
        .accountsPartial(accs)
        .preInstructions([ComputeBudgetProgram.setComputeUnitLimit({ units: 1400000 })])
        .transaction();
      const sig = await sendTx(connection, tx, [owner]);
      console.log(`Boek-init ingediend: ${sig.slice(0, 16)}... (MPC-callback vult het account, kan ~30-60s duren)`);
    } catch (e) {
      console.log(`Boek-init FOUT — ${e.message.slice(0, 300)}`);
    }
  }
  console.log("\nKlaar.");
}
main().catch(e => { console.error(e); process.exit(1); });
