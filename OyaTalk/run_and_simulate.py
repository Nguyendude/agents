"""Start the AgentServer in dev mode and simulate a fake job locally.

Usage:
  python run_and_simulate.py

This starts the worker (devmode + unregistered) and then launches a fake job
so the agent entrypoint executes. Helpful for local testing without LiveKit.
"""
import asyncio
import logging

logging.basicConfig(level=logging.INFO)

from src import agent as a


async def main():
    # ensure the worker HTTP server binds to a known port so it can be inspected
    try:
        a.server.update_options(port=8081)
    except Exception:
        pass

    # start the server (runs until closed) in background
    server_task = asyncio.create_task(a.server.run(devmode=True, unregistered=True))

    # give the server a moment to initialize
    await asyncio.sleep(1)

    # simulate a local, fake job. This will launch the agent job process.
    print("Simulating fake job 'local-room'...")
    await a.server.simulate_job("local-room", fake_job=True)

    # wait for server to finish (it won't unless closed); keep running so you can see logs
    await server_task


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        print("Interrupted")
