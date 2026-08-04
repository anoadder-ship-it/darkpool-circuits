require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });
const anchor = require("@anchor-lang/core");
const { PublicKey, Connection } = require("@solana/web3.js");
const { getComputationAccAddress, getClusterAccAddress, getMempoolAccAddress, getExecutingPoolAccAddress, getArciumProgram } = require("@arcium-hq/client");
const fs = require("fs");
const os = require("os");

const RPC = process.env.CHAINSTACK_RPC_URL;
const PROGRAM_ID_STR = "ActujXSW14rbGN3tBmNznVEu86Y8orXJrCnbg9BnQgqi";
const CLUSTER = 456;

async function main() {
  const connection = new Connection(RPC, { commitment: "confirmed" });
  const owner = anchor.web3.Keypair.fromSecretKey(new Uint8Array(JSON.parse(fs.readFileSync(`${os.homedir()}/solana_darkpool/heartbeat.json`).toString())));
  const provider = new anchor.AnchorProvider(connection, new anchor.Wallet(owner), {});
  anchor.setProvider(provider);

  const arciumProgram = getArciumProgram(provider);

  // Cluster status
  const clusterAcc = getClusterAccAddress(CLUSTER);
  const cluster = await arciumProgram.account.cluster.fetch(clusterAcc);
  console.log("=== CLUSTER ===");
  console.log("status:", JSON.stringify(cluster.status));
  console.log("nodes count:", cluster.nodes ? cluster.nodes.length : "n/a");
  console.log(JSON.stringify(cluster, null, 1).slice(0, 2000));
}
main().catch(e => console.error("Fatal:", e && e.stack));
