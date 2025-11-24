# MCP Manager - Model Context Protocol Server Management

A robust, production-quality MCP server management dashboard for LiveKit Agents, specifically designed for the OyaTalk agent.

## Features

### ✅ Implemented
- **Server Management**: Add, edit, delete, start, and stop MCP servers
- **API Key Management**: Securely store and manage API keys with Fernet encryption
- **Server Profiles**: Create and manage profiles with multiple MCP servers
- **Real-time Status**: WebSocket-based real-time server status updates
- **Modern UI**: React + Tailwind CSS responsive interface
- **Secure Storage**: SQLite database with SQLAlchemy ORM
- **REST API**: FastAPI backend with automatic API documentation

### 🚧 In Progress
- MCP server process management (start/stop functionality)
- WebSocket real-time updates
- LiveKit OyaTalk integration
- Server health monitoring

### 📋 Planned
- MCP server installation from registry
- Automatic server discovery
- Log viewing and monitoring
- Performance metrics and analytics

## Architecture

```
tools/mcp_manager/
├── backend/
│   ├── main.py          # FastAPI application
│   ├── database.py      # SQLAlchemy models
│   ├── crypto.py        # Encryption utilities
│   └── requirements.txt # Python dependencies
└── frontend/
    ├── src/
    │   ├── App.jsx      # Main React component
    │   ├── main.jsx     # React entry point
    │   └── index.css    # Tailwind CSS
    ├── index.html
    ├── vite.config.js
    └── package.json
```

## Setup

### Prerequisites
- Python 3.11+
- Node.js 20+
- Replit Secrets configured

### 1. Generate Encryption Key

```bash
python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"
```

Store the output as `MCP_ENCRYPTION_KEY` in Replit Secrets.

### 2. Install Backend Dependencies

```bash
cd tools/mcp_manager/backend
pip install -r requirements.txt
```

### 3. Install Frontend Dependencies

```bash
cd tools/mcp_manager/frontend
npm install
```

### 4. Run the Application

**Backend (Port 8000):**
```bash
cd tools/mcp_manager/backend
python main.py
```

**Frontend (Port 5000):**
```bash
cd tools/mcp_manager/frontend
npm run dev
```

## API Documentation

Once the backend is running, visit `http://localhost:8000/docs` for interactive API documentation.

### Key Endpoints

#### Servers
- `GET /api/servers` - List all servers
- `POST /api/servers` - Create new server
- `GET /api/servers/{id}` - Get server details
- `PUT /api/servers/{id}` - Update server
- `DELETE /api/servers/{id}` - Delete server
- `POST /api/servers/{id}/start` - Start server
- `POST /api/servers/{id}/stop` - Stop server

#### API Keys
- `GET /api/keys` - List all keys (values encrypted)
- `POST /api/keys` - Add new API key
- `GET /api/keys/{id}` - Get key details
- `PUT /api/keys/{id}` - Update key
- `DELETE /api/keys/{id}` - Delete key

#### Profiles
- `GET /api/profiles` - List all profiles
- `POST /api/profiles` - Create profile
- `PUT /api/profiles/{id}` - Update profile
- `DELETE /api/profiles/{id}` - Delete profile

#### WebSocket
- `ws://localhost:8000/ws/status` - Real-time status updates

## Database Schema

### MCPServer
- `id`: Primary key
- `name`: Unique server name
- `description`: Server description
- `server_type`: 'http', 'sse', or 'stdio'
- `endpoint`: URL or command
- `status`: 'stopped', 'running', 'error'
- `pid`: Process ID (when running)
- `port`: Server port
- `config`: JSON configuration
- `enabled`: Boolean flag

### APIKey
- `id`: Primary key
- `name`: Unique key name
- `service`: Service type (openai, anthropic, etc.)
- `encrypted_value`: Fernet-encrypted value
- `enabled`: Boolean flag

### ServerProfile
- `id`: Primary key
- `name`: Unique profile name
- `description`: Profile description
- `server_ids`: JSON array of server IDs
- `is_active`: Boolean flag

## Security

- **API Keys**: Encrypted at rest using Fernet symmetric encryption
- **Encryption Key**: Stored securely in Replit Secrets as `MCP_ENCRYPTION_KEY`
- **CORS**: Configured for frontend access (update for production)
- **Database**: SQLite with SQLAlchemy ORM prevents SQL injection

## Development

### Adding New Features

1. **Backend**: Add endpoints to `backend/main.py`
2. **Models**: Update database models in `backend/database.py`
3. **Frontend**: Add React components in `frontend/src/`

### Testing

```bash
# Backend
cd tools/mcp_manager/backend
pytest

# Frontend
cd tools/mcp_manager/frontend
npm test
```

## Production Deployment

1. Set `MCP_ENCRYPTION_KEY` in production environment
2. Update CORS settings in `backend/main.py`
3. Use production WSGI server (gunicorn, uvicorn)
4. Build frontend: `npm run build`
5. Serve frontend static files through backend or CDN

## Troubleshooting

### Encryption Key Error
Make sure `MCP_ENCRYPTION_KEY` is set in Replit Secrets.

### Database Errors
Delete `mcp_manager.db` to reset the database.

### Server Won't Start
Check logs for port conflicts or missing dependencies.

## Contributing

This is a custom tool built for the OyaTalk LiveKit agent. Contributions welcome!

## License

Part of the LiveKit Agents project.
