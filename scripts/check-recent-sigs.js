require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });
const { Connection, PublicKey } = require("@solana/web3.js");
const RPC = process.env.CHAINSTACK_RPC_URL;
async function main() {
  const connection = new Connection(RPC, { commitment: "confirmed" });
  const programId = new PublicKey("ActujXSW14rbGN3tBmNznVEu86Y8orXJrCnbg9BnQgqi");
  const sigs = await connection.getSignaturesForAddress(programId, { limit: 15 }, "confirmed");
  for (const s of sigs) {
    console.log(s.slot, s.signature, s.err ? "ERR" : "OK");
  }
}
main().catch(e => console.error(e));
