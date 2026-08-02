const { Connection } = require("@solana/web3.js");
const RPC = "https://solana-devnet.core.chainstack.com/GEROTEERD_VERWIJDERD_RPC_TOKEN";
async function main() {
  const connection = new Connection(RPC, { commitment: "confirmed" });
  const sig = process.argv[2];
  const tx = await connection.getTransaction(sig, { commitment: "confirmed", maxSupportedTransactionVersion: 0 });
  if (!tx) { console.log("Tx niet gevonden (mogelijk nog niet definitief of te oud)"); return; }
  console.log("=== LOGS ===");
  (tx.meta.logMessages || []).forEach(l => console.log(l));
}
main().catch(e => console.error("Fatal:", e && e.stack));
