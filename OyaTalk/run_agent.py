import asyncio
import logging

logging.basicConfig(level=logging.INFO)

from src import agent as a

async def main():
    # bind the worker HTTP status server to a known port for easy inspection
    try:
        a.server.update_options(port=8081)
    except Exception:
        pass

    # run in dev mode and register with LiveKit so the worker shows up as an agent
    # This will use `LIVEKIT_*` values from `.env.local` loaded by `src/agent.py`
    await a.server.run(devmode=True, unregistered=False)

if __name__ == "__main__":
    asyncio.run(main())
