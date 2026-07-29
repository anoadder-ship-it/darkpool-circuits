const bip39 = require("bip39");
const { Keypair } = require("@solana/web3.js");

const phrase = process.argv[2];
const seed = bip39.mnemonicToSeedSync(phrase, ""); // lege BIP39-passphrase, 64 bytes
const kp = Keypair.fromSeed(seed.subarray(0, 32)); // solana-keygen default: geen HD-afleiding
console.log(JSON.stringify(Array.from(kp.secretKey)));
console.error("Pubkey:", kp.publicKey.toBase58());
