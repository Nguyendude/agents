# mcpm Dashboard (minimal)

This is a minimal Flask-based web dashboard for managing `mcpm`-managed MCP servers locally.

Purpose
- List installed servers (via `mcpm ls`).
- Start a server over HTTP (`mcpm run <server> --http --port <port>`).
- Stop a server that was started via the dashboard (tracks PIDs).
- Proxy calls to a MCP's HTTP endpoint (so you can test agents from UI).

Notes
- This is a small scaffold for local development and testing only — not production ready.
- The dashboard calls the `mcpm` CLI and requires `mcpm` to be available on the PATH or installed via `pipx`.
- The dashboard uses a small JSON state file `.mcpm_dashboard_state.json` to track PIDs for servers it started.

Quick start

1. Create a virtualenv and install deps:

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r tools/mcpm_dashboard/requirements.txt
```

2. Ensure `mcpm` is installed and accessible. Recommended: `pipx install mcpm` or install globally.

3. Run the dashboard:

```bash
python tools/mcpm_dashboard/app.py
# Open http://127.0.0.1:5000
```

Security
- Do not expose this dashboard publicly without adding authentication and proper process isolation.

What you can do from the dashboard
- List installed servers
- Start an installed server over HTTP on a chosen port
- Stop servers started through the dashboard
- Show a server's status (whether dashboard started it)
- Make HTTP calls to a server's MCP endpoint (GET/POST) and view responses

If you'd like, I can extend this scaffold to add: profiles, persistent metadata, authentication, or an improved UI.
