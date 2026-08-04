require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });
const anchor = require("@anchor-lang/core");
const { BN } = anchor;
const { PublicKey, Connection, Keypair } = require("@solana/web3.js");
const { getMXEAccAddress, initMxePart1, initMxePart2 } = require("@arcium-hq/client");
const { randomBytes } = require("crypto");
const fs = require("fs");
const os = require("os");

const RPC = process.env.CHAINSTACK_RPC_URL;
const CLUSTER = 456;
const PROG = new PublicKey("9hx3ycp3sRmSGr76YTZPbhJjWqTiP9JR3fU8wUJAzbS4");

async function main() {
  const conn = new Connection(RPC, "confirmed");
  const kp = Keypair.fromSecretKey(new Uint8Array(JSON.parse(fs.readFileSync(os.homedir() + "/solana_darkpool/heartbeat.json", "utf8"))));
  const provider = new anchor.AnchorProvider(conn, new anchor.Wallet(kp), { commitment: "confirmed" });
  anchor.setProvider(provider);

  const mxeAddr = getMXEAccAddress(PROG);
  const acc = await conn.getAccountInfo(mxeAddr);
  if (acc) { console.log("MXE bestaat al"); return; }

  const peers = [];
  console.log("Part1...");
  try {
    const s1 = await initMxePart1(provider, PROG, peers);
    console.log("Part1 OK:", s1);
  } catch (e) {
    if (e.message && (e.message.includes("already in use") || e.message.includes("already exists"))) {
      console.log("Part1 al gedaan");
    } else { console.log("Part1 FOUT:", e.message && e.message.slice(0,200)); return; }
  }
  await new Promise(r => setTimeout(r, 5000));
  console.log("Part2...");
  const slot = await conn.getSlot("finalized");
  const keygenOff = new BN(randomBytes(8), "hex");
  const keyRecOff = new BN(randomBytes(8), "hex");
  const lutOff = new BN(slot);
  try {
    const s2 = await initMxePart2(provider, CLUSTER, PROG, keygenOff, keyRecOff, peers, lutOff);
    console.log("Part2 OK:", s2);
  } catch (e) {
    console.log("Part2 FOUT:", e.message && e.message.slice(0,400));
  }
}
main().catch(e => console.error("Fatal:", e && e.message));
