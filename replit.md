# LiveKit Agents with MCP Dashboard

## Overview

This is the **LiveKit Agents** Python monorepo - a framework for building realtime, programmable voice and video agents. It has been enhanced with an **MCP Dashboard** to manage Model Context Protocol (MCP) servers.

**Project Type:** Python voice/video agent framework + Flask web dashboard  
**Main Technology:** Python 3.11, uv package manager, Flask, LiveKit Agents SDK  
**Current State:** Dashboard running on port 5000, ready for MCP server management

## Project Structure

```
.
├── livekit-agents/          # Core agents framework
├── livekit-plugins/         # Plugins for STT, TTS, LLM providers
├── examples/                # Example voice agents
├── tools/
│   └── mcpm_dashboard/      # Flask dashboard for managing MCP servers
│       ├── app.py           # Main Flask application
│       ├── templates/       # HTML templates
│       ├── static/          # JavaScript and CSS
│       └── requirements.txt # Dashboard dependencies
└── README.md                # Main project documentation
```

## Recent Changes

**November 24, 2025:**
- Installed Python 3.11 and uv package manager
- Installed mcpm CLI tool (Note: Has Pydantic version conflict - see Known Issues)
- Configured MCP Dashboard workflow on port 5000
- Updated dashboard to handle mcpm errors gracefully
- Added proper Flask dependencies

## Key Features

### LiveKit Agents Framework
- Build realtime voice and video agents
- Support for multiple STT, LLM, and TTS providers
- WebRTC-based communication
- Telephony integration
- Native MCP (Model Context Protocol) support

### MCP Dashboard
- Web interface to manage MCP servers
- List installed MCP servers
- Start/stop MCP server processes  
- Proxy HTTP calls to MCP endpoints
- Track running server PIDs and ports

## How to Use

### Running the Dashboard

The dashboard is already configured and running on port 5000:
```bash
# The workflow "MCP Dashboard" runs automatically
# Access it via the Webview panel in Replit
```

### Running LiveKit Agent Examples

To run a voice agent example:
```bash
# Install any required API keys as secrets first
uv run examples/voice_agents/basic_agent.py console
```

Required environment variables for most examples:
- `LIVEKIT_URL` - Your LiveKit server WebSocket URL
- `LIVEKIT_API_KEY` - Your LiveKit API key
- `LIVEKIT_API_SECRET` - Your LiveKit API secret
- Plus provider-specific keys (OpenAI, Deepgram, etc.)

## Known Issues

### mcpm Pydantic Version Conflict
The mcpm CLI tool has a dependency conflict with Pydantic that prevents it from running:
```
TypeError: cannot specify both default and default_factory
```

**Workaround:**  
The dashboard has been updated to handle this gracefully and will show an error message. To fix mcpm:
1. Wait for mcpm to update their Pydantic dependency
2. Or install mcpm in a separate isolated environment

**Impact:** Dashboard UI works but can't actually communicate with mcpm until this is resolved.

## User Preferences

*(To be added as preferences are discovered)*

## Architecture Decisions

- **uv for package management**: Modern, fast Python package manager
- **Flask for dashboard**: Simple, lightweight web framework perfect for development tools
- **Port 5000 for frontend**: Required by Replit's webview proxy system  
- **0.0.0.0 binding**: Allows Replit's proxy to access the dashboard

## Dependencies

### Main Framework
- Python 3.11
- uv package manager
- livekit-agents and plugins (installed via `uv sync`)

### Dashboard
- Flask >= 2.2.5
- requests >= 2.28.0

### MCP Management (Optional)
- mcpm CLI (has compatibility issues - see Known Issues)

## Development Notes

- All changes to workflows auto-restart the processes
- LSP diagnostics available for Python files
- Use `uv sync` to install all framework dependencies
- Dashboard state tracked in `.mcpm_dashboard_state.json`

## Next Steps

1. Resolve mcpm Pydantic version conflict
2. Configure LiveKit credentials (URL, API key, API secret)
3. Test MCP server integration with voice agents
4. Add authentication to the dashboard for production use
