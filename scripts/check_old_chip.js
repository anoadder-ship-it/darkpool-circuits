require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });
const { PublicKey, Connection } = require('@solana/web3.js');
const { getArciumAccountBaseSeed, getArciumProgramId, getCompDefAccOffset } = require('@arcium-hq/client');
const RPC = process.env.CHAINSTACK_RPC_URL;
const conn = new Connection(RPC, 'confirmed');
const programId = new PublicKey('6xLjbo4yfc5j2CMu69DkycTJrGZttHzeqieXf2NPvu8o');
(async () => {
  const baseSeed = getArciumAccountBaseSeed('ComputationDefinitionAccount');
  const offset = getCompDefAccOffset('check_threshold');
  const compDefPDA = PublicKey.findProgramAddressSync([baseSeed, programId.toBuffer(), offset], getArciumProgramId())[0];
  const existing = await conn.getAccountInfo(compDefPDA);
  console.log('check_threshold comp-def op oud chip-programma bestaat:', !!existing);
})();
