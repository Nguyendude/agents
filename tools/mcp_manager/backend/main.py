from fastapi import FastAPI, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from typing import List, Dict, Optional
import asyncio
from pydantic import BaseModel
import json
from datetime import datetime
import logging
from pathlib import Path

# Use the simple sqlite wrapper functions
from database import (
    init_db,
    get_all_mcps,
    get_mcp,
    create_mcp,
    update_mcp,
    delete_mcp,
    get_all_secrets,
    get_secret,
    set_secret,
    delete_secret,
)
from crypto import encrypt_value, decrypt_value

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


# Pydantic models for API (frontend expects these fields)
class MCPServerCreate(BaseModel):
    name: str
    description: Optional[str] = None
    server_type: str = "http"
    endpoint: str
    config: Optional[Dict] = {}


class MCPServerUpdate(BaseModel):
    description: Optional[str] = None
    endpoint: Optional[str] = None
    config: Optional[Dict] = None
    enabled: Optional[bool] = None


class APIKeyCreate(BaseModel):
    name: str
    service: Optional[str] = None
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


# Lightweight profiles persistence (simple JSON file)
PROFILES_FILE = Path(__file__).parent / "profiles.json"


def load_profiles():
    if not PROFILES_FILE.exists():
        return []
    try:
        return json.loads(PROFILES_FILE.read_text())
    except Exception:
        return []


def save_profiles(profiles):
    PROFILES_FILE.write_text(json.dumps(profiles, indent=2))


# Initialize database on startup
@app.on_event("startup")
async def startup():
    init_db()
    logger.info("MCP Manager started successfully")


# Health check
@app.get("/health")
async def health_check():
    return {"status": "healthy", "timestamp": datetime.utcnow().isoformat()}


# ========== MCP Server Endpoints (use sqlite wrapper) ==========

@app.get("/api/servers")
async def list_servers():
    rows = get_all_mcps()
    # normalize to the expected frontend shape
    servers = []
    for r in rows:
        servers.append({
            "id": r.get("id"),
            "name": r.get("name"),
            "description": r.get("description") or "",
            "server_type": r.get("server_type") or "http",
            "endpoint": r.get("command"),
            "status": "running" if r.get("enabled") else "stopped",
            "pid": None,
            "port": None,
            "config": r.get("env") or {},
            "enabled": bool(r.get("enabled")),
            "created_at": r.get("created_at"),
            "updated_at": r.get("updated_at"),
        })
    return {"ok": True, "servers": servers}


@app.post("/api/servers")
async def create_server(server: MCPServerCreate):
    # map endpoint -> command, config -> env
    try:
        server_id = create_mcp(
            name=server.name,
            command=server.endpoint,
            args=server.config.get("args") if server.config else [],
            env=server.config.get("env") if server.config else {},
        )
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

    created = get_mcp(server_id)
    # broadcast updated servers list
    try:
        asyncio.create_task(broadcast_status(_gather_servers_payload()))
    except Exception:
        pass
    return {"ok": True, "server": {"id": created.get("id"), "name": created.get("name"), "endpoint": created.get("command"), "config": created.get("env")}}


@app.get("/api/servers/{server_id}")
async def get_server(server_id: int):
    s = get_mcp(server_id)
    if not s:
        raise HTTPException(status_code=404, detail="Server not found")
    return {"ok": True, "server": {"id": s.get("id"), "name": s.get("name"), "endpoint": s.get("command"), "config": s.get("env")}}


@app.put("/api/servers/{server_id}")
async def update_server(server_id: int, update: MCPServerUpdate):
    fields = {}
    if update.endpoint is not None:
        fields["command"] = update.endpoint
    if update.config is not None:
        fields["env"] = update.config
    if update.enabled is not None:
        fields["enabled"] = update.enabled

    ok = update_mcp(server_id, **fields)
    if not ok:
        raise HTTPException(status_code=404, detail="Server not found or nothing to update")
    try:
        asyncio.create_task(broadcast_status(_gather_servers_payload()))
    except Exception:
        pass
    return {"ok": True, "server": {"id": server_id}}


@app.delete("/api/servers/{server_id}")
async def delete_server(server_id: int):
    ok = delete_mcp(server_id)
    if not ok:
        raise HTTPException(status_code=404, detail="Server not found")
    try:
        asyncio.create_task(broadcast_status(_gather_servers_payload()))
    except Exception:
        pass
    return {"ok": True, "message": f"Server deleted"}


@app.post("/api/servers/{server_id}/start")
async def start_server(server_id: int):
    # Mark enabled = True
    ok = update_mcp(server_id, enabled=True)
    if not ok:
        raise HTTPException(status_code=404, detail="Server not found")
    try:
        asyncio.create_task(broadcast_status(_gather_servers_payload()))
    except Exception:
        pass
    return {"ok": True, "message": "Server started", "status": "running"}


@app.post("/api/servers/{server_id}/stop")
async def stop_server(server_id: int):
    ok = update_mcp(server_id, enabled=False)
    if not ok:
        raise HTTPException(status_code=404, detail="Server not found")
    try:
        asyncio.create_task(broadcast_status(_gather_servers_payload()))
    except Exception:
        pass
    return {"ok": True, "message": "Server stopped", "status": "stopped"}


# ========== API Key Endpoints (map to secrets table) ==========

@app.get("/api/keys")
async def list_keys():
    rows = get_all_secrets()
    keys = [{"id": r.get("id"), "name": r.get("key"), "service": r.get("service") if "service" in r else None, "created_at": r.get("created_at")} for r in rows]
    return {"ok": True, "keys": keys}


@app.post("/api/keys")
async def create_key(key: APIKeyCreate):
    # store encrypted value in secrets table under key.name
    enc = encrypt_value(key.value)
    set_secret(key.name, enc)
    try:
        asyncio.create_task(broadcast_status({"type": "keys" , "keys": [{"name": key.name}]}))
    except Exception:
        pass
    return {"ok": True, "key": {"name": key.name}}


@app.get("/api/keys/{key_name}")
async def get_key(key_name: str):
    v = get_secret(key_name)
    if v is None:
        raise HTTPException(status_code=404, detail="Key not found")
    return {"ok": True, "key": {"name": key_name, "has_value": True}}


@app.put("/api/keys/{key_name}")
async def update_key(key_name: str, update: APIKeyUpdate):
    if update.value is not None:
        enc = encrypt_value(update.value)
        set_secret(key_name, enc)
    return {"ok": True, "key": {"name": key_name}}


@app.delete("/api/keys/{key_name}")
async def delete_key(key_name: str):
    deleted = delete_secret(key_name)
    if not deleted:
        raise HTTPException(status_code=404, detail="Key not found")
    try:
        asyncio.create_task(broadcast_status({"type": "keys"}))
    except Exception:
        pass
    return {"ok": True, "message": "Key deleted"}


# ========== Profile Endpoints (simple JSON-backed) ==========

@app.get("/api/profiles")
async def list_profiles():
    profiles = load_profiles()
    return {"ok": True, "profiles": profiles}


@app.post("/api/profiles")
async def create_profile(profile: ServerProfileCreate):
    profiles = load_profiles()
    new_id = (max([p.get("id", 0) for p in profiles]) + 1) if profiles else 1
    p = {"id": new_id, "name": profile.name, "description": profile.description, "server_ids": profile.server_ids or [], "is_active": False, "created_at": datetime.utcnow().isoformat()}
    profiles.insert(0, p)
    save_profiles(profiles)
        try:
            asyncio.create_task(broadcast_status({"type": "profiles" , "profiles": profiles}))
        except Exception:
            pass
        return {"ok": True, "profile": p}


@app.put("/api/profiles/{profile_id}")
async def update_profile(profile_id: int, update: ServerProfileUpdate):
    profiles = load_profiles()
    for p in profiles:
        if p.get("id") == profile_id:
            if update.description is not None:
                p["description"] = update.description
            if update.server_ids is not None:
                p["server_ids"] = update.server_ids
            if update.is_active is not None and update.is_active:
                # deactivate others
                for q in profiles:
                    q["is_active"] = False
                p["is_active"] = True
            save_profiles(profiles)
                try:
                    asyncio.create_task(broadcast_status({"type": "profiles" , "profiles": profiles}))
                except Exception:
                    pass
                return {"ok": True, "profile": p}
    raise HTTPException(status_code=404, detail="Profile not found")


@app.delete("/api/profiles/{profile_id}")
async def delete_profile(profile_id: int):
    profiles = load_profiles()
    new_profiles = [p for p in profiles if p.get("id") != profile_id]
    if len(new_profiles) == len(profiles):
        raise HTTPException(status_code=404, detail="Profile not found")
    save_profiles(new_profiles)
        try:
            asyncio.create_task(broadcast_status({"type": "profiles" , "profiles": new_profiles}))
        except Exception:
            pass
        return {"ok": True, "message": "Profile deleted"}


# ========== WebSocket for Real-Time Updates ==========

active_connections: List[WebSocket] = []


@app.websocket("/ws/status")
async def websocket_status(websocket: WebSocket):
    await websocket.accept()
    active_connections.append(websocket)

    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        active_connections.remove(websocket)


async def broadcast_status(data: dict):
    for connection in active_connections:
        try:
            await connection.send_json(data)
        except:
            pass


def _gather_servers_payload():
    rows = get_all_mcps()
    servers = []
    for r in rows:
        servers.append({
            "id": r.get("id"),
            "name": r.get("name"),
            "description": r.get("description") or "",
            "server_type": r.get("server_type") or "http",
            "endpoint": r.get("command"),
            "status": "running" if r.get("enabled") else "stopped",
            "pid": None,
            "port": None,
            "config": r.get("env") or {},
            "enabled": bool(r.get("enabled")),
        })
    return {"type": "servers", "servers": servers}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)