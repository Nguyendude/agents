from flask import Flask, request, jsonify
import os

app = Flask(__name__)

@app.get('/')
def root():
    return jsonify({"service":"mock_flutterwave","status":"ok"})

@app.get('/health')
def health():
    return jsonify({"status":"ok"})

@app.get('/tools')
def tools():
    # Return a mock list of tools in MCP format (simplified)
    return jsonify({
        "tools": [
            {"name": "fw_charge", "title": "Flutterwave Charge", "description": "Charge a card via Flutterwave"}
        ]
    })

@app.post('/call')
def call_tool():
    data = request.get_json(silent=True) or {}
    # Echo back the call with a simulated transaction id
    return jsonify({
        "ok": True,
        "input": data,
        "transaction": "fw_tx_" + os.urandom(4).hex()
    })

if __name__ == '__main__':
    port = int(os.environ.get('PORT', 8000))
    app.run(host='0.0.0.0', port=port)
