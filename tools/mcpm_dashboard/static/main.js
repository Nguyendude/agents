async function api(path, opts) {
  const res = await fetch(path, opts);
  return res.json();
}

async function refresh() {
  const wrap = document.getElementById('servers');
  wrap.innerHTML = 'Loading...';
  const data = await api('/api/servers');
  if (!data.ok) {
    wrap.innerText = 'Error: ' + (data.error || JSON.stringify(data));
    return;
  }
  const servers = data.servers || [];
  const state = data.dashboard_state || {};
  if (!Array.isArray(servers)) {
    wrap.innerText = JSON.stringify(servers, null, 2);
    return;
  }
  let html = '<table><thead><tr><th>Name</th><th>Type</th><th>Info</th><th>Dashboard</th><th>Actions</th></tr></thead><tbody>';
  for (const s of servers) {
    const name = s.name || s.id || s.server || 'unknown';
    const typ = s.type || '';
    const info = JSON.stringify(s, null, 0);
    const dash = state[name] ? ('running (pid ' + state[name].pid + ' on port ' + state[name].port + ')') : '';
    html += `<tr><td>${name}</td><td>${typ}</td><td><pre>${info}</pre></td><td>${dash}</td><td>`;
    html += `<button data-name="${name}" class="run">Run</button> `;
    html += `<button data-name="${name}" class="stop">Stop</button> `;
    html += `<button data-name="${name}" class="inspect">Inspect</button>`;
    html += '</td></tr>';
  }
  html += '</tbody></table>';
  wrap.innerHTML = html;

  document.querySelectorAll('button.run').forEach(b => b.onclick = async (e) => {
    const name = e.target.dataset.name;
    const port = prompt('Port to serve over HTTP (e.g. 8081):', '8081');
    if (!port) return;
    const r = await api('/api/run', {method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify({name, port})});
    alert(JSON.stringify(r));
    refresh();
  });

  document.querySelectorAll('button.stop').forEach(b => b.onclick = async (e) => {
    const name = e.target.dataset.name;
    const r = await api('/api/stop', {method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify({name})});
    alert(JSON.stringify(r));
    refresh();
  });

  document.querySelectorAll('button.inspect').forEach(b => b.onclick = async (e) => {
    const name = e.target.dataset.name;
    alert('Use mcpm inspect ' + name + ' in a terminal (interactive).');
  });
}

document.getElementById('refresh').onclick = refresh;
document.getElementById('call_do').onclick = async () => {
  const url = document.getElementById('call_url').value;
  const method = document.getElementById('call_method').value;
  const out = document.getElementById('call_out');
  out.innerText = 'Calling...';
  try {
    const r = await api('/api/call',{method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify({url, method})});
    out.innerText = JSON.stringify(r, null, 2);
  } catch (e) { out.innerText = String(e); }
};

refresh();
