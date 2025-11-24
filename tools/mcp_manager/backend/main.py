from fastapi import FastAPI, Depends, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from typing import List, Dict, Optional
from pydantic import BaseModel
import asyncio
import json
from datetime import datetime

from database import get_db, init_db, MCPServer, APIKey, ServerProfile, ConnectionLog
from crypto import encrypt_value, decrypt_value
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(title="MCP Manager", version="1.0.0")

# CORS middleware for React frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Ensure database is initialized on startup
@app.on_event("startup")
async def startup_event():
    init_db()

# Pydantic models for API
class MCPServerCreate(BaseModel):
    name: str
    description: Optional[str] = None
    server_type: str  # 'http', 'sse', 'stdio'
    endpoint: str
    config: Optional[Dict] = {}

class MCPServerUpdate(BaseModel):
    description: Optional[str] = None
    endpoint: Optional[str] = None
    config: Optional[Dict] = None
    enabled: Optional[bool] = None

class APIKeyCreate(BaseModel):
    name: str
    service: str
    value: str

class APIKeyUpdate(BaseModel):
    value: Optional[str] = None
    enabled: Optional[bool] = None

class ServerProfileCreate(BaseModel):
    name: str
    description: Optional[str] = None
    server_ids: List[int] = []

class ServerProfileUpdate(BaseModel):
    description: Optional[str] = None
    server_ids: Optional[List[int]] = None
    is_active: Optional[bool] = None


# Initialize database on startup
@app.on_event("startup")
async def startup():
    init_db()
    logger.info("MCP Manager started successfully")


# Health check
@app.get("/health")
async def health_check():
    return {"status": "healthy", "timestamp": datetime.utcnow().isoformat()}


# ========== MCP Server Endpoints ==========

@app.get("/api/servers")
async def list_servers(db: Session = Depends(get_db)):
    servers = db.query(MCPServer).all()
    return {"ok": True, "servers": [
        {
            "id": s.id,
            "name": s.name,
            "description": s.description,
            "server_type": s.server_type,
            "endpoint": s.endpoint,
            "status": s.status,
            "pid": s.pid,
            "port": s.port,
            "config": s.config,
            "enabled": s.enabled,
            "created_at": s.created_at.isoformat(),
            "updated_at": s.updated_at.isoformat()
        }
        for s in servers
    ]}


@app.post("/api/servers")
async def create_server(server: MCPServerCreate, db: Session = Depends(get_db)):
    # Check if server name already exists
    existing = db.query(MCPServer).filter(MCPServer.name == server.name).first()
    if existing:
        raise HTTPException(status_code=400, detail=f"Server '{server.name}' already exists")

    new_server = MCPServer(
        name=server.name,
        description=server.description,
        server_type=server.server_type,
        endpoint=server.endpoint,
        config=server.config,
        status="stopped"
    )
    db.add(new_server)
    db.commit()
    db.refresh(new_server)

    return {"ok": True, "server": {
        "id": new_server.id,
        "name": new_server.name,
        "description": new_server.description,
        "server_type": new_server.server_type,
        "endpoint": new_server.endpoint,
        "status": new_server.status,
        "config": new_server.config
    }}


@app.get("/api/servers/{server_id}")
async def get_server(server_id: int, db: Session = Depends(get_db)):
    server = db.query(MCPServer).filter(MCPServer.id == server_id).first()
    if not server:
        raise HTTPException(status_code=404, detail="Server not found")

    return {"ok": True, "server": {
        "id": server.id,
        "name": server.name,
        "description": server.description,
        "server_type": server.server_type,
        "endpoint": server.endpoint,
        "status": server.status,
        "pid": server.pid,
        "port": server.port,
        "config": server.config,
        "enabled": server.enabled
    }}


@app.put("/api/servers/{server_id}")
async def update_server(server_id: int, update: MCPServerUpdate, db: Session = Depends(get_db)):
    server = db.query(MCPServer).filter(MCPServer.id == server_id).first()
    if not server:
        raise HTTPException(status_code=404, detail="Server not found")

    if update.description is not None:
        server.description = update.description
    if update.endpoint is not None:
        server.endpoint = update.endpoint
    if update.config is not None:
        server.config = update.config
    if update.enabled is not None:
        server.enabled = update.enabled

    db.commit()
    db.refresh(server)

    return {"ok": True, "server": {"id": server.id, "name": server.name}}


@app.delete("/api/servers/{server_id}")
async def delete_server(server_id: int, db: Session = Depends(get_db)):
    server = db.query(MCPServer).filter(MCPServer.id == server_id).first()
    if not server:
        raise HTTPException(status_code=404, detail="Server not found")

    # Stop server if running
    if server.status == "running" and server.pid:
        try:
            import os, signal
            os.kill(server.pid, signal.SIGTERM)
        except:
            pass

    db.delete(server)
    db.commit()

    return {"ok": True, "message": f"Server '{server.name}' deleted"}


@app.post("/api/servers/{server_id}/start")
async def start_server(server_id: int, db: Session = Depends(get_db)):
    server = db.query(MCPServer).filter(MCPServer.id == server_id).first()
    if not server:
        raise HTTPException(status_code=404, detail="Server not found")

    if server.status == "running":
        return {"ok": True, "message": "Server already running", "status": "running"}

    # TODO: Implement actual server startup logic based on server_type
    # For now, just mark as running
    server.status = "running"
    db.commit()

    # Log connection
    log = ConnectionLog(server_id=server.id, event_type="connect", message="Server started")
    db.add(log)
    db.commit()

    return {"ok": True, "message": f"Server '{server.name}' started", "status": "running"}


@app.post("/api/servers/{server_id}/stop")
async def stop_server(server_id: int, db: Session = Depends(get_db)):
    server = db.query(MCPServer).filter(MCPServer.id == server_id).first()
    if not server:
        raise HTTPException(status_code=404, detail="Server not found")

    if server.status == "stopped":
        return {"ok": True, "message": "Server already stopped", "status": "stopped"}

    # TODO: Implement actual server shutdown logic
    server.status = "stopped"
    server.pid = None
    db.commit()

    # Log disconnection
    log = ConnectionLog(server_id=server.id, event_type="disconnect", message="Server stopped")
    db.add(log)
    db.commit()

    return {"ok": True, "message": f"Server '{server.name}' stopped", "status": "stopped"}


# ========== API Key Endpoints ==========

@app.get("/api/keys")
async def list_keys(db: Session = Depends(get_db)):
    keys = db.query(APIKey).all()
    return {"ok": True, "keys": [
        {
            "id": k.id,
            "name": k.name,
            "service": k.service,
            "enabled": k.enabled,
            "created_at": k.created_at.isoformat(),
            "has_value": bool(k.encrypted_value)
        }
        for k in keys
    ]}


@app.post("/api/keys")
async def create_key(key: APIKeyCreate, db: Session = Depends(get_db)):
    # Check if key name already exists
    existing = db.query(APIKey).filter(APIKey.name == key.name).first()
    if existing:
        raise HTTPException(status_code=400, detail=f"Key '{key.name}' already exists")

    encrypted = encrypt_value(key.value)
    new_key = APIKey(
        name=key.name,
        service=key.service,
        encrypted_value=encrypted
    )
    db.add(new_key)
    db.commit()
    db.refresh(new_key)

    return {"ok": True, "key": {"id": new_key.id, "name": new_key.name, "service": new_key.service}}


@app.get("/api/keys/{key_id}")
async def get_key(key_id: int, db: Session = Depends(get_db)):
    key = db.query(APIKey).filter(APIKey.id == key_id).first()
    if not key:
        raise HTTPException(status_code=404, detail="Key not found")

    return {"ok": True, "key": {
        "id": key.id,
        "name": key.name,
        "service": key.service,
        "enabled": key.enabled,
        "has_value": bool(key.encrypted_value)
    }}


@app.put("/api/keys/{key_id}")
async def update_key(key_id: int, update: APIKeyUpdate, db: Session = Depends(get_db)):
    key = db.query(APIKey).filter(APIKey.id == key_id).first()
    if not key:
        raise HTTPException(status_code=404, detail="Key not found")

    if update.value is not None:
        key.encrypted_value = encrypt_value(update.value)
    if update.enabled is not None:
        key.enabled = update.enabled

    db.commit()
    db.refresh(key)

    return {"ok": True, "key": {"id": key.id, "name": key.name}}


@app.delete("/api/keys/{key_id}")
async def delete_key(key_id: int, db: Session = Depends(get_db)):
    key = db.query(APIKey).filter(APIKey.id == key_id).first()
    if not key:
        raise HTTPException(status_code=404, detail="Key not found")

    db.delete(key)
    db.commit()

    return {"ok": True, "message": f"Key '{key.name}' deleted"}


# ========== Profile Endpoints ==========

@app.get("/api/profiles")
async def list_profiles(db: Session = Depends(get_db)):
    profiles = db.query(ServerProfile).all()
    return {"ok": True, "profiles": [
        {
            "id": p.id,
            "name": p.name,
            "description": p.description,
            "server_ids": p.server_ids,
            "is_active": p.is_active,
            "created_at": p.created_at.isoformat()
        }
        for p in profiles
    ]}


@app.post("/api/profiles")
async def create_profile(profile: ServerProfileCreate, db: Session = Depends(get_db)):
    existing = db.query(ServerProfile).filter(ServerProfile.name == profile.name).first()
    if existing:
        raise HTTPException(status_code=400, detail=f"Profile '{profile.name}' already exists")

    new_profile = ServerProfile(
        name=profile.name,
        description=profile.description,
        server_ids=profile.server_ids
    )
    db.add(new_profile)
    db.commit()
    db.refresh(new_profile)

    return {"ok": True, "profile": {"id": new_profile.id, "name": new_profile.name}}


@app.put("/api/profiles/{profile_id}")
async def update_profile(profile_id: int, update: ServerProfileUpdate, db: Session = Depends(get_db)):
    profile = db.query(ServerProfile).filter(ServerProfile.id == profile_id).first()
    if not profile:
        raise HTTPException(status_code=404, detail="Profile not found")

    if update.description is not None:
        profile.description = update.description
    if update.server_ids is not None:
        profile.server_ids = update.server_ids
    if update.is_active is not None:
        # Deactivate all other profiles if activating this one
        if update.is_active:
            db.query(ServerProfile).filter(ServerProfile.id != profile_id).update({"is_active": False})
        profile.is_active = update.is_active

    db.commit()
    db.refresh(profile)

    return {"ok": True, "profile": {"id": profile.id, "name": profile.name}}


@app.delete("/api/profiles/{profile_id}")
async def delete_profile(profile_id: int, db: Session = Depends(get_db)):
    profile = db.query(ServerProfile).filter(ServerProfile.id == profile_id).first()
    if not profile:
        raise HTTPException(status_code=404, detail="Profile not found")

    db.delete(profile)
    db.commit()

    return {"ok": True, "message": f"Profile '{profile.name}' deleted"}


# ========== WebSocket for Real-time Updates ==========

active_connections: List[WebSocket] = []

@app.websocket("/ws/status")
async def websocket_status(websocket: WebSocket):
    await websocket.accept()
    active_connections.append(websocket)

    try:
        while True:
            # Wait for ping/pong to keep connection alive
            await websocket.receive_text()
    except WebSocketDisconnect:
        active_connections.remove(websocket)


async def broadcast_status(data: dict):
    """Broadcast status updates to all connected WebSocket clients."""
    for connection in active_connections:
        try:
            await connection.send_json(data)
        except:
            pass


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)