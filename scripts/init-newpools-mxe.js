require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });
// MXE-registratie (Part1 + Part2) voor de drie nieuwe pool-deploys
const anchor = require("@anchor-lang/core");
const { BN } = anchor;
const { PublicKey, Connection, Keypair } = require("@solana/web3.js");
const { getMXEAccAddress, initMxePart1, initMxePart2 } = require("@arcium-hq/client");
const { randomBytes } = require("crypto");
const fs = require("fs");
const os = require("os");

const RPC = process.env.CHAINSTACK_RPC_URL;
const CLUSTER = 456;
const POOLS = [
  ["Medical", "8dZeCyioGvs5Lq9n32ZP9jM97MiSRTXBKjkiCRqwPWmb"],
  ["Supply",  "2ZSujxXU6y1yZVwP6bG72GsnL5cXF3LCwkTKz2JPDhqt"],
  ["Chip",    "GN6yjobt8ygSs5KAUnAwtPKcTTzx6596yQ2zkbMt7qde"],
];
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

async function main() {
  const conn = new Connection(RPC, "confirmed");
  const kp = Keypair.fromSecretKey(new Uint8Array(
    JSON.parse(fs.readFileSync(os.homedir() + "/solana_darkpool/heartbeat.json", "utf8"))
  ));
  const provider = new anchor.AnchorProvider(conn, new anchor.Wallet(kp), { commitment: "confirmed" });
  anchor.setProvider(provider);

  for (const [name, pidStr] of POOLS) {
    const PROG = new PublicKey(pidStr);
    console.log(`\n===== ${name} (${pidStr}) =====`);
    const mxeAddr = getMXEAccAddress(PROG);
    const acc = await conn.getAccountInfo(mxeAddr);
    if (acc) { console.log("MXE bestaat al:", acc.data.length, "bytes — overslaan"); continue; }

    const peers = [];
    console.log("Part1...");
    try {
      const s1 = await initMxePart1(provider, PROG, peers);
      console.log("Part1 OK:", s1);
    } catch (e) {
      if (e.message && (e.message.includes("already in use") || e.message.includes("already exists"))) {
        console.log("Part1 al gedaan, door naar Part2");
      } else {
        console.log("Part1 FOUT:", e.message && e.message.slice(0, 200));
        if (e.logs) e.logs.slice(0, 10).forEach(l => console.log(" >", l));
        continue;
      }
    }
    await sleep(5000);

    console.log("Part2...");
    const slot = await conn.getSlot("confirmed");
    const keygenOff = new BN(randomBytes(8), "hex");
    const keyRecOff = new BN(randomBytes(8), "hex");
    const lutOff = new BN(slot);
    try {
      const s2 = await initMxePart2(provider, CLUSTER, PROG, keygenOff, keyRecOff, peers, lutOff);
      console.log("Part2 OK:", s2);
      console.log(`SUCCES: ${name} MXE geregistreerd`);
    } catch (e) {
      console.log("Part2 FOUT:", e.message && e.message.slice(0, 400));
      if (e.logs) e.logs.slice(0, 15).forEach(l => console.log(" >", l));
    }
    await sleep(3000);
  }
  console.log("\nKlaar. Wacht ~1-2 min tot de MPC-cluster de keygen afrondt voordat je comp-defs initialiseert.");
}
main().catch(e => console.error("Fatal:", e && e.message));
