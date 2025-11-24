#!/usr/bin/env bash
set -euo pipefail

# Start MCP Manager backend, wait for health, then start frontend.
# Usage: ./start_mcp_manager.sh

BASE_DIR="$(cd "$(dirname "$0")" && pwd)"

echo "Starting MCP Manager backend..."
cd "$BASE_DIR/backend"
nohup uvicorn main:app --host 0.0.0.0 --port 8000 > mcp_backend.log 2>&1 &
echo $! > mcp_backend.pid

echo "Waiting for backend health..."
for i in {1..30}; do
  if curl -sS http://127.0.0.1:8000/health >/dev/null 2>&1; then
    echo "Backend is healthy"
    break
  fi
  sleep 1
done

echo "Starting MCP Manager frontend..."
cd "$BASE_DIR/frontend"
nohup npm run dev > mcp_frontend.log 2>&1 &
echo $! > mcp_frontend.pid

echo "Started frontend."
echo "Backend PID: $(cat $BASE_DIR/backend/mcp_backend.pid)"
echo "Frontend PID: $(cat $BASE_DIR/frontend/mcp_frontend.pid)"

echo "Logs:"
echo "  Backend: $BASE_DIR/backend/mcp_backend.log"
echo "  Frontend: $BASE_DIR/frontend/mcp_frontend.log"

exit 0
