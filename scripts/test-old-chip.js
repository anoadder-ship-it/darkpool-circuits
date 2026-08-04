require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });
const anchor = require("@anchor-lang/core");
const { PublicKey, ComputeBudgetProgram, Connection, Keypair } = require("@solana/web3.js");
const { getArciumAccountBaseSeed, getArciumProgramId, getCompDefAccOffset, getMXEAccAddress, getArciumProgram } = require("@arcium-hq/client");
const fs = require("fs");
const os = require("os");

const RPC = process.env.CHAINSTACK_RPC_URL;
const OLD_CHIP_PROGRAM_ID = "6xLjbo4yfc5j2CMu69DkycTJrGZttHzeqieXf2NPvu8o";

async function main() {
  const connection = new Connection(RPC, { commitment: "confirmed" });
  const owner = Keypair.fromSecretKey(new Uint8Array(JSON.parse(fs.readFileSync(`${os.homedir()}/solana_darkpool/heartbeat.json`).toString())));
  const wallet = new anchor.Wallet(owner);
  const provider = new anchor.AnchorProvider(connection, wallet, { commitment: "confirmed" });
  anchor.setProvider(provider);

  const programId = new PublicKey(OLD_CHIP_PROGRAM_ID);
  const mxeAccount = getMXEAccAddress(programId);
  const mxeInfo = await connection.getAccountInfo(mxeAccount);
  console.log("Oude Chip MXE bestaat:", !!mxeInfo);
  if (!mxeInfo) { console.log("Geen MXE -- kan niet testen"); return; }

  // simpelweg de accountinfo van het programma zelf ophalen (geen instructie-call nodig om te weten of het account uberhaupt draait)
  const progInfo = await connection.getAccountInfo(programId);
  console.log("Programma-account executable:", progInfo && progInfo.executable, "data-lengte:", progInfo && progInfo.data.length);

  // check_threshold comp-def, als die al bestaat, gebruiken we een bestaande call die vroeger werkte: register_chip is te complex, laten we gewoon proberen een reeds bestaande comp-def opnieuw te initialiseren (verwacht failure "already in use" als het draait, of access violation als het kapot is)
  const arciumProgram = getArciumProgram(provider);
  const baseSeed = getArciumAccountBaseSeed("ComputationDefinitionAccount");
  const offset = getCompDefAccOffset("register_chip");
  const compDefPDA = PublicKey.findProgramAddressSync([baseSeed, programId.toBuffer(), offset], getArciumProgramId())[0];
  const existing = await connection.getAccountInfo(compDefPDA);
  console.log("register_chip comp-def bestaat op oud programma:", !!existing);
}
main().catch(e => console.error("Fatal:", e && e.message));
