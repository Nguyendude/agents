#!/usr/bin/env python3
"""Minimal Flask dashboard to manage mcpm-managed agents locally.

This scaffold calls the `mcpm` CLI using subprocess and manages processes it starts.
"""
import json
import os
import signal
import subprocess
import time
from pathlib import Path

from flask import Flask, jsonify, request, render_template, send_from_directory
import requests

APP_DIR = Path(__file__).resolve().parent
STATE_FILE = APP_DIR / ".mcpm_dashboard_state.json"

app = Flask(__name__, template_folder=str(APP_DIR / "templates"), static_folder=str(APP_DIR / "static"))


def load_state():
    if STATE_FILE.exists():
        try:
            return json.loads(STATE_FILE.read_text())
        except Exception:
            return {}
    return {}


def save_state(state):
    STATE_FILE.write_text(json.dumps(state))


def mcpm_run_cmd(args):
    env = os.environ.copy()
    # request JSON output when available
    env["MCPM_JSON_OUTPUT"] = "true"
    cmd = ["mcpm"] + args
    try:
        res = subprocess.run(cmd, capture_output=True, text=True, env=env, check=True)
        return True, res.stdout
    except subprocess.CalledProcessError as e:
        return False, e.stderr or e.stdout


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/api/servers")
def list_servers():
    ok, out = mcpm_run_cmd(["ls", "--json"]) or (False, "")
    if not ok:
        return jsonify({"ok": False, "error": out}), 500
    try:
        data = json.loads(out)
    except Exception:
        data = out
    # augment with dashboard's running info
    state = load_state()
    return jsonify({"ok": True, "servers": data, "dashboard_state": state})


@app.route("/api/run", methods=["POST"])
def run_server():
    payload = request.json or {}
    name = payload.get("name")
    port = int(payload.get("port", 8080))
    if not name:
        return jsonify({"ok": False, "error": "missing name"}), 400

    # Start mcpm run as a background process and track the PID
    cmd = ["mcpm", "run", name, "--http", "--host", "127.0.0.1", "--port", str(port)]
    env = os.environ.copy()
    env["MCPM_JSON_OUTPUT"] = "true"
    proc = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, env=env)
    # write state
    state = load_state()
    state[name] = {"pid": proc.pid, "port": port, "started_at": time.time()}
    save_state(state)
    return jsonify({"ok": True, "pid": proc.pid, "port": port})


@app.route("/api/stop", methods=["POST"])
def stop_server():
    payload = request.json or {}
    name = payload.get("name")
    if not name:
        return jsonify({"ok": False, "error": "missing name"}), 400
    state = load_state()
    info = state.get(name)
    if not info:
        return jsonify({"ok": False, "error": "not started by dashboard"}), 400
    pid = info.get("pid")
    try:
        os.kill(pid, signal.SIGTERM)
    except ProcessLookupError:
        pass
    state.pop(name, None)
    save_state(state)
    return jsonify({"ok": True})


@app.route("/api/call", methods=["POST"])
def proxy_call():
    payload = request.json or {}
    url = payload.get("url")
    method = payload.get("method", "GET").upper()
    body = payload.get("body")
    headers = payload.get("headers") or {}
    if not url:
        return jsonify({"ok": False, "error": "missing url"}), 400
    try:
        resp = requests.request(method, url, json=body, headers=headers, timeout=10)
        return jsonify({"ok": True, "status_code": resp.status_code, "headers": dict(resp.headers), "text": resp.text})
    except Exception as e:
        return jsonify({"ok": False, "error": str(e)}), 500


@app.route('/static/<path:path>')
def static_files(path):
    return send_from_directory(str(APP_DIR / 'static'), path)


if __name__ == '__main__':
    # ensure state file exists
    if not STATE_FILE.exists():
        save_state({})
    app.run(host='127.0.0.1', port=5000, debug=True)
