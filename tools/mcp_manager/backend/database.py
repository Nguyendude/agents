
import sqlite3
import json
from pathlib import Path
from typing import Optional, Dict, List
from contextlib import contextmanager

DB_PATH = Path(__file__).parent / "mcp_manager.db"

def init_db():
    """Initialize the SQLite database with required tables."""
    with get_db() as conn:
        cursor = conn.cursor()
        
        # Create MCPs table
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS mcps (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT UNIQUE NOT NULL,
                command TEXT NOT NULL,
                args TEXT,
                env TEXT,
                enabled INTEGER DEFAULT 1,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)
        
        # Create secrets table
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS secrets (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                key TEXT UNIQUE NOT NULL,
                value TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)
        
        conn.commit()

@contextmanager
def get_db():
    """Context manager for database connections."""
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
    finally:
        conn.close()

def get_all_mcps() -> List[Dict]:
    """Get all MCP configurations."""
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM mcps ORDER BY created_at DESC")
        rows = cursor.fetchall()
        
        mcps = []
        for row in rows:
            mcp = dict(row)
            mcp['args'] = json.loads(mcp['args']) if mcp['args'] else []
            mcp['env'] = json.loads(mcp['env']) if mcp['env'] else {}
            mcp['enabled'] = bool(mcp['enabled'])
            mcps.append(mcp)
        
        return mcps

def get_mcp(mcp_id: int) -> Optional[Dict]:
    """Get a specific MCP configuration."""
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM mcps WHERE id = ?", (mcp_id,))
        row = cursor.fetchone()
        
        if row:
            mcp = dict(row)
            mcp['args'] = json.loads(mcp['args']) if mcp['args'] else []
            mcp['env'] = json.loads(mcp['env']) if mcp['env'] else {}
            mcp['enabled'] = bool(mcp['enabled'])
            return mcp
        
        return None

def create_mcp(name: str, command: str, args: List[str] = None, env: Dict[str, str] = None) -> int:
    """Create a new MCP configuration."""
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute(
            """
            INSERT INTO mcps (name, command, args, env)
            VALUES (?, ?, ?, ?)
            """,
            (
                name,
                command,
                json.dumps(args or []),
                json.dumps(env or {})
            )
        )
        conn.commit()
        return cursor.lastrowid

def update_mcp(mcp_id: int, **kwargs) -> bool:
    """Update an MCP configuration."""
    allowed_fields = {'name', 'command', 'args', 'env', 'enabled'}
    updates = {k: v for k, v in kwargs.items() if k in allowed_fields}
    
    if not updates:
        return False
    
    # Convert args and env to JSON strings
    if 'args' in updates:
        updates['args'] = json.dumps(updates['args'])
    if 'env' in updates:
        updates['env'] = json.dumps(updates['env'])
    if 'enabled' in updates:
        updates['enabled'] = int(updates['enabled'])
    
    set_clause = ', '.join(f"{k} = ?" for k in updates.keys())
    set_clause += ", updated_at = CURRENT_TIMESTAMP"
    
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute(
            f"UPDATE mcps SET {set_clause} WHERE id = ?",
            (*updates.values(), mcp_id)
        )
        conn.commit()
        return cursor.rowcount > 0

def delete_mcp(mcp_id: int) -> bool:
    """Delete an MCP configuration."""
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("DELETE FROM mcps WHERE id = ?", (mcp_id,))
        conn.commit()
        return cursor.rowcount > 0

def get_all_secrets() -> List[Dict]:
    """Get all secrets (values are encrypted)."""
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT id, key, created_at, updated_at FROM secrets ORDER BY created_at DESC")
        return [dict(row) for row in cursor.fetchall()]

def get_secret(key: str) -> Optional[str]:
    """Get a secret value."""
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT value FROM secrets WHERE key = ?", (key,))
        row = cursor.fetchone()
        return row['value'] if row else None

def set_secret(key: str, value: str) -> bool:
    """Set or update a secret."""
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute(
            """
            INSERT INTO secrets (key, value)
            VALUES (?, ?)
            ON CONFLICT(key) DO UPDATE SET
                value = excluded.value,
                updated_at = CURRENT_TIMESTAMP
            """,
            (key, value)
        )
        conn.commit()
        return True

def delete_secret(key: str) -> bool:
    """Delete a secret."""
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("DELETE FROM secrets WHERE key = ?", (key,))
        conn.commit()
        return cursor.rowcount > 0
