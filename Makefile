HELIUS := https://devnet.helius-rpc.com/?api-key=GEROTEERD_VERWIJDERDE_API_KEY
PROG   := h6zsnHt28NpeS94Ek3fQP1YEiu1WrpGT2pKynWZzKVX

.PHONY: status test

status:
	solana balance --url $(HELIUS)

test:
	ANCHOR_PROVIDER_URL=$(HELIUS) ANCHOR_WALLET=~/.config/solana/id.json yarn ts-node -P tsconfig.json scripts/decrypt-test.ts
