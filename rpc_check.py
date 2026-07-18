import asyncio
from solana.rpc.async_api import AsyncClient

RPC = "https://devnet.helius-rpc.com/?api-key=GEROTEERD_VERWIJDERDE_API_KEY"

async def main():
    async with AsyncClient(RPC) as client:
        print("Verbonden:", await client.is_connected())
        print("Slot:", (await client.get_slot()).value)
        print("Versie:", (await client.get_version()).value)

asyncio.run(main())
