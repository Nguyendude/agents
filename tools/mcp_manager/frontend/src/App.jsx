import React, { useState, useEffect, useRef } from 'react';

// Use Vite proxy in development to avoid CORS issues (serves `/api` -> backend)
const API_BASE = (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.DEV)
  ? '/api'
  : (window.location.hostname === 'localhost'
      ? 'http://localhost:8000/api'
      : `${window.location.protocol}//${window.location.hostname}:8000/api`);

async function api(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, options);
  return res;
}
function App() {
  const [servers, setServers] = useState([]);
  const [keys, setKeys] = useState([]);
  const [profiles, setProfiles] = useState([]);
  const [activeTab, setActiveTab] = useState('servers');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showAddServer, setShowAddServer] = useState(false);
  const [addServerData, setAddServerData] = useState({ name: '', endpoint: '', server_type: 'http' });
  const [showAddKey, setShowAddKey] = useState(false);
  const [addKeyData, setAddKeyData] = useState({ name: '', service: '', value: '' });
  const [showCreateProfile, setShowCreateProfile] = useState(false);
  const [profileData, setProfileData] = useState({ name: '', description: '' });
  const [viewingServer, setViewingServer] = useState(null);
  const [toasts, setToasts] = useState([]);
  const toastId = useRef(1);
  const addServerNameRef = useRef(null);
  const addKeyNameRef = useRef(null);
  const profileNameRef = useRef(null);
  const serverModalRef = useRef(null);
  const keyModalRef = useRef(null);
  const profileModalRef = useRef(null);
  const viewModalRef = useRef(null);
  const [liveMessage, setLiveMessage] = useState('');
  const [livePriority, setLivePriority] = useState('polite');

  const addToast = (type, message, ttl = 4000) => {
    const id = toastId.current++;
    const t = { id, type, message, leaving: false };
    setToasts(s => [...s, t]);
    // update ARIA live region for screen readers
    setLiveMessage(message);
    setLivePriority(type === 'error' ? 'assertive' : 'polite');
    if (ttl > 0) setTimeout(() => removeToast(id), ttl);
  };

  const removeToast = (id) => {
    // mark leaving to trigger CSS transition, then remove
    setToasts(s => s.map(t => t.id === id ? { ...t, leaving: true } : t));
    setTimeout(() => setToasts(s => s.filter(x => x.id !== id)), 220);
  };

  // Fetch data on mount
  useEffect(() => {
    fetchAll();
  }, []);

  // Autofocus inputs when modals open
  useEffect(() => {
    if (showAddServer && addServerNameRef.current) {
      addServerNameRef.current.focus();
    }
  }, [showAddServer]);

  useEffect(() => {
    if (showAddKey && addKeyNameRef.current) {
      addKeyNameRef.current.focus();
    }
  }, [showAddKey]);

  useEffect(() => {
    if (showCreateProfile && profileNameRef.current) {
      profileNameRef.current.focus();
    }
  }, [showCreateProfile]);

  // Close modals on Escape
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setShowAddServer(false);
        setShowAddKey(false);
        setShowCreateProfile(false);
        setViewingServer(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Focus trap for modals
  useEffect(() => {
    const trap = (modalRef) => {
      if (!modalRef || !modalRef.current) return null;
      const el = modalRef.current;
      const onKey = (e) => {
        if (e.key !== 'Tab') return;
        const focusable = Array.from(el.querySelectorAll('a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])')).filter(x => !x.hasAttribute('disabled'));
        if (focusable.length === 0) return;
        const idx = focusable.indexOf(document.activeElement);
        if (e.shiftKey) {
          if (idx === 0 || document.activeElement === el) {
            e.preventDefault();
            focusable[focusable.length - 1].focus();
          }
        } else {
          if (idx === focusable.length - 1) {
            e.preventDefault();
            focusable[0].focus();
          }
        }
      };
      el.addEventListener('keydown', onKey);
      return () => el.removeEventListener('keydown', onKey);
    };

    let cleanup = [];
    if (showAddServer && serverModalRef.current) cleanup.push(trap(serverModalRef));
    if (showAddKey && keyModalRef.current) cleanup.push(trap(keyModalRef));
    if (showCreateProfile && profileModalRef.current) cleanup.push(trap(profileModalRef));
    if (viewingServer && viewModalRef.current) cleanup.push(trap(viewModalRef));

    return () => cleanup.forEach(fn => { if (fn) fn(); });
  }, [showAddServer, showAddKey, showCreateProfile, viewingServer]);

  // WebSocket for live updates
  useEffect(() => {
    let ws;
    let reconnectTimeout = null;
    const host = window.location.hostname === 'localhost' ? 'localhost:8000' : `${window.location.hostname}:8000`;
    const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws';
    const wsUrl = `${protocol}://${host}/ws/status`;

    function connect() {
      ws = new WebSocket(wsUrl);
      ws.onopen = () => console.log('ws connected', wsUrl);
      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data);
          if (msg.type === 'servers' && Array.isArray(msg.servers)) {
            setServers(msg.servers);
          }
          if (msg.type === 'keys' && Array.isArray(msg.keys)) {
            setKeys(msg.keys);
          }
          if (msg.type === 'profiles' && Array.isArray(msg.profiles)) {
            setProfiles(msg.profiles);
          }
        } catch (e) {
          console.error('ws parse', e);
        }
      };
      ws.onclose = () => {
        console.log('ws closed, reconnecting');
        reconnectTimeout = setTimeout(connect, 1000);
      };
      ws.onerror = (err) => {
        console.error('ws error', err);
        try { ws.close(); } catch(e){}
      };
    }

    connect();
    return () => {
      if (reconnectTimeout) clearTimeout(reconnectTimeout);
      try { ws && ws.close(); } catch(e){}
    };
  }, []);

  const fetchAll = async () => {
    try {
      setLoading(true);
      const [serversRes, keysRes, profilesRes] = await Promise.all([
        fetch(`${API_BASE}/servers`).then(r => r.json()),
        fetch(`${API_BASE}/keys`).then(r => r.json()),
        fetch(`${API_BASE}/profiles`).then(r => r.json()),
      ]);

      // Backend returns { ok: true, servers/keys/profiles: [...] }
      if (serversRes.ok) setServers(serversRes.servers);
      if (keysRes.ok) setKeys(keysRes.keys);
      if (profilesRes.ok) setProfiles(profilesRes.profiles);
      setError(null);
    } catch (err) {
      const msg = err && err.message ? err.message : String(err);
      setError(msg);
      addToast('error', 'Failed to fetch data: ' + msg);
      console.error("Error fetching all data:", err); // Log error for debugging
    } finally {
      setLoading(false);
    }
  };

  // Stats
  const totalServers = servers.length;
  const runningServers = servers.filter(s => s.status === 'running').length;

  // Add server handler
  const handleAddServer = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch(`${API_BASE}/servers`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: addServerData.name, endpoint: addServerData.endpoint, config: {} }),
      });
      const data = await res.json();
      if (data.ok) {
        // show toast first, then close modal after a short delay so animation is visible
        addToast('success', 'Server added');
        setAddServerData({ name: '', endpoint: '', server_type: 'http' });
        fetchAll();
        setTimeout(() => setShowAddServer(false), 320);
      } else {
        const m = data.detail || 'Failed to add server';
        setError(m);
        addToast('error', m);
      }
    } catch (err) {
      const m = 'Failed to add server: ' + (err && err.message ? err.message : String(err));
      setError(m);
      addToast('error', m);
    }
  };

  const handleAddKey = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch(`${API_BASE}/keys`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: addKeyData.name, service: addKeyData.service, value: addKeyData.value }),
      });
      const data = await res.json();
      if (data.ok) {
        addToast('success', 'API key added');
        setAddKeyData({ name: '', service: '', value: '' });
        fetchAll();
        setTimeout(() => setShowAddKey(false), 320);
      } else {
        const m = data.detail || 'Failed to add key';
        setError(m);
        addToast('error', m);
      }
    } catch (err) {
      const m = 'Failed to add key: ' + (err && err.message ? err.message : String(err));
      setError(m);
      addToast('error', m);
    }
  };

  const handleCreateProfile = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch(`${API_BASE}/profiles`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: profileData.name, description: profileData.description, server_ids: [] }),
      });
      const data = await res.json();
      if (data.ok) {
        addToast('success', 'Profile created');
        setProfileData({ name: '', description: '' });
        fetchAll();
        setTimeout(() => setShowCreateProfile(false), 320);
      } else {
        const m = data.detail || 'Failed to create profile';
        setError(m);
        addToast('error', m);
      }
    } catch (err) {
      const m = 'Failed to create profile: ' + (err && err.message ? err.message : String(err));
      setError(m);
      addToast('error', m);
    }
  };

  const startServer = async (serverId) => {
    try {
      const res = await fetch(`${API_BASE}/servers/${serverId}/start`, { method: 'POST' });
      const data = await res.json();
      if (data.ok) {
        fetchAll();
        addToast('success', 'Server started');
      } else {
        const m = data.error || 'Failed to start server';
        setError(m);
        addToast('error', m);
      }
    } catch (err) {
      const m = 'Failed to start server: ' + (err && err.message ? err.message : String(err));
      setError(m); // Set frontend error message
      addToast('error', m);
      console.error('Failed to start server:', err);
    }
  };

  const stopServer = async (serverId) => {
    try {
      const res = await fetch(`${API_BASE}/servers/${serverId}/stop`, { method: 'POST' });
      const data = await res.json();
      if (data.ok) {
        fetchAll();
        addToast('success', 'Server stopped');
      } else {
        const m = data.error || 'Failed to stop server';
        setError(m);
        addToast('error', m);
      }
    } catch (err) {
      const m = 'Failed to stop server: ' + (err && err.message ? err.message : String(err));
      setError(m); // Set frontend error message
      addToast('error', m);
      console.error('Failed to stop server:', err);
    }
  };

  // Placeholder for addServer, addKey, createProfile functions
  const addServer = async (serverData) => {
    try {
      const res = await fetch(`${API_BASE}/servers`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(serverData),
      });
      const data = await res.json();
      if (data.ok) {
        fetchAll();
      } else {
        setError(data.error || 'Failed to add server');
      }
    } catch (err) {
      setError('Failed to add server: ' + err.message);
      console.error('Failed to add server:', err);
    }
  };

  const addKey = async (keyData) => {
    try {
      const res = await fetch(`${API_BASE}/keys`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(keyData),
      });
      const data = await res.json();
      if (data.ok) {
        fetchAll();
      } else {
        setError(data.error || 'Failed to add API key');
      }
    } catch (err) {
      setError('Failed to add API key: ' + err.message);
      console.error('Failed to add API key:', err);
    }
  };

  const createProfile = async (profileData) => {
    try {
      const res = await fetch(`${API_BASE}/profiles`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(profileData),
      });
      const data = await res.json();
      if (data.ok) {
        fetchAll();
      } else {
        setError(data.error || 'Failed to create profile');
      }
    } catch (err) {
      setError('Failed to create profile: ' + err.message);
      console.error('Failed to create profile:', err);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 flex items-center">
              MCP Manager
              {/* Connected indicator - blink when any server running */}
              {runningServers > 0 && (
                <span className="ml-3 relative">
                  <span className="absolute inline-flex h-3 w-3 rounded-full bg-green-400 opacity-75 animate-ping"></span>
                  <span className="relative inline-flex h-3 w-3 rounded-full bg-green-500"></span>
                </span>
              )}
            </h1>
            <p className="mt-1 text-sm text-gray-600">LiveKit Agents MCP Server Management</p>
          </div>
          <div className="text-sm text-gray-500">Dynamic • Interactive • Live</div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Top menu & stats */}
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <nav className="space-x-2">
              <button onClick={() => setActiveTab('servers')} className={`px-3 py-1 rounded ${activeTab==='servers'?'bg-indigo-600 text-white':'text-gray-700'}`}>Servers</button>
              <button onClick={() => setActiveTab('keys')} className={`px-3 py-1 rounded ${activeTab==='keys'?'bg-indigo-600 text-white':'text-gray-700'}`}>Keys</button>
              <button onClick={() => setActiveTab('profiles')} className={`px-3 py-1 rounded ${activeTab==='profiles'?'bg-indigo-600 text-white':'text-gray-700'}`}>Profiles</button>
            </nav>
            <div className="text-sm text-gray-600">Total: <strong className="text-gray-900">{totalServers}</strong> • Running: <strong className="text-gray-900">{runningServers}</strong></div>
          </div>
          <div>
            <button onClick={() => setShowAddServer(true)} className="bg-indigo-600 text-white px-3 py-1 rounded mr-2">+ Add Server</button>
            <button onClick={() => setShowAddKey(true)} className="bg-gray-800 text-white px-3 py-1 rounded mr-2">+ Add Key</button>
            <button onClick={() => setShowCreateProfile(true)} className="bg-green-600 text-white px-3 py-1 rounded">+ Profile</button>
          </div>
        </div>

        {/* Tabs */}
        <div className="mb-6 border-b border-gray-200">
          <nav className="-mb-px flex space-x-8">
            {['servers', 'keys', 'profiles'].map(tab => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`${
                  activeTab === tab
                    ? 'border-indigo-500 text-indigo-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                } whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm capitalize`}
              >
                {tab}
              </button>
            ))}
          </nav>
        </div>

        {error && (
          <div className="mb-4 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded">
            {error}
          </div>
        )}

        {loading ? (
          <div className="text-center py-12">
            <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
            <p className="mt-2 text-gray-600">Loading...</p>
          </div>
        ) : (
          <>
            {/* Servers Tab */}
            {activeTab === 'servers' && (
              <div>
                <div className="mb-4 flex justify-between items-center">
                  <h2 className="text-2xl font-semibold text-gray-900">MCP Servers</h2>
                  <button 
                    onClick={() => {/* Open Add Server Modal/Form */}} 
                    className="bg-indigo-600 text-white px-4 py-2 rounded hover:bg-indigo-700"
                  >
                    + Add Server
                  </button>
                </div>
                <div className="bg-white shadow overflow-hidden sm:rounded-lg">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Name</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Type</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Endpoint</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {servers.length === 0 ? (
                        <tr>
                          <td colSpan="5" className="px-6 py-4 text-center text-gray-500">
                            No servers configured. Click "Add Server" to get started.
                          </td>
                        </tr>
                      ) : (
                        servers.map(server => (
                          <tr key={server.id}>
                            <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{server.name}</td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{server.server_type}</td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{server.endpoint}</td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${
                                server.status === 'running' ? 'bg-green-100 text-green-800' :
                                server.status === 'stopped' ? 'bg-gray-100 text-gray-800' :
                                'bg-red-100 text-red-800'
                              }`}>
                                {server.status}
                              </span>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm font-medium space-x-2">
                              {server.status === 'running' ? (
                                <button
                                  onClick={() => stopServer(server.id)}
                                  className="text-red-600 hover:text-red-900"
                                >
                                  Stop
                                </button>
                              ) : (
                                <button
                                  onClick={() => startServer(server.id)}
                                  className="text-indigo-600 hover:text-indigo-900"
                                >
                                  Start
                                </button>
                              )}
                              <button className="text-gray-600 hover:text-gray-900" onClick={() => { setViewingServer(server); setActiveTab('serverDetails'); }}>View</button>
                              <button className="text-red-600 hover:text-red-900" onClick={async () => { if (confirm('Delete server?')) { await fetch(`${API_BASE}/servers/${server.id}`, { method: 'DELETE' }); await fetchAll(); addToast('success', 'Server deleted'); } }}>Delete</button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Keys Tab */}
            {activeTab === 'keys' && (
              <div>
                <div className="mb-4 flex justify-between items-center">
                  <h2 className="text-2xl font-semibold text-gray-900">API Keys</h2>
                  <button 
                    onClick={() => {/* Open Add API Key Modal/Form */}} 
                    className="bg-indigo-600 text-white px-4 py-2 rounded hover:bg-indigo-700"
                  >
                    + Add API Key
                  </button>
                </div>
                <div className="bg-white shadow overflow-hidden sm:rounded-lg">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Name</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Service</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {keys.length === 0 ? (
                        <tr>
                          <td colSpan="4" className="px-6 py-4 text-center text-gray-500">
                            No API keys configured. Click "Add API Key" to get started.
                          </td>
                        </tr>
                      ) : (
                        keys.map(key => (
                          <tr key={key.id}>
                            <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{key.name}</td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{key.service}</td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${
                                key.enabled ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'
                              }`}>
                                {key.enabled ? 'Enabled' : 'Disabled'}
                              </span>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm font-medium space-x-2">
                              <button className="text-indigo-600 hover:text-indigo-900" onClick={() => alert('Edit key not implemented')}>Edit</button>
                              <button className="text-red-600 hover:text-red-900" onClick={async () => { if (confirm('Delete key?')) { await fetch(`${API_BASE}/keys/${key.name}`, { method: 'DELETE' }); await fetchAll(); addToast('success', 'API key deleted'); } }}>Delete</button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Profiles Tab */}
            {activeTab === 'profiles' && (
              <div>
                <div className="mb-4 flex justify-between items-center">
                  <h2 className="text-2xl font-semibold text-gray-900">Server Profiles</h2>
                  <button 
                    onClick={() => {/* Open Create Profile Modal/Form */}} 
                    className="bg-indigo-600 text-white px-4 py-2 rounded hover:bg-indigo-700"
                  >
                    + Create Profile
                  </button>
                </div>
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {profiles.length === 0 ? (
                    <div className="col-span-full text-center py-12 bg-white rounded-lg shadow">
                      <p className="text-gray-500">No profiles configured. Click "Create Profile" to get started.</p>
                    </div>
                  ) : (
                    profiles.map(profile => (
                      <div key={profile.id} className="bg-white p-6 rounded-lg shadow">
                        <div className="flex justify-between items-start mb-2">
                          <h3 className="text-lg font-semibold text-gray-900">{profile.name}</h3>
                          {profile.is_active && (
                            <span className="px-2 py-1 bg-green-100 text-green-800 text-xs font-semibold rounded">
                              Active
                            </span>
                          )}
                        </div>
                        <p className="text-sm text-gray-600 mb-4">{profile.description || 'No description'}</p>
                        <div className="text-sm text-gray-500">
                          {profile.server_ids.length} server(s)
                        </div>
                        <div className="mt-4 flex space-x-2">
                          <button className="text-indigo-600 hover:text-indigo-900 text-sm" onClick={() => {/* Open Edit Profile Modal/Form */}}>Edit</button>
                          <button className="text-red-600 hover:text-red-900 text-sm" onClick={() => {/* Handle Delete Profile */}}>Delete</button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
            {/* Server Details Tab */}
            {activeTab === 'serverDetails' && viewingServer && (
              <div>
                <div className="mb-4 flex justify-between items-center">
                  <h2 className="text-2xl font-semibold text-gray-900">Server Details</h2>
                  <div>
                    <button onClick={() => { setActiveTab('servers'); setViewingServer(null); }} className="px-3 py-1 border rounded">Back</button>
                  </div>
                </div>

                <div className="bg-white shadow sm:rounded-lg p-6">
                      {viewingServer.status === 'running' && (
                        <div className="mb-4 rounded-md bg-green-50 p-3 border border-green-100">
                          <div className="flex items-start space-x-3">
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-green-600" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8.0 8a1 1 0 01-1.414 0l-4.0-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd"/></svg>
                            <div className="text-sm text-green-800 font-medium">Server is running</div>
                          </div>
                        </div>
                      )}
                  <h3 className="text-lg font-semibold">{viewingServer.name}</h3>
                  <p className="text-sm text-gray-600">{viewingServer.description}</p>
                  <div className="mt-4 grid grid-cols-2 gap-4">
                    <div>
                      <div className="text-xs text-gray-500">Endpoint</div>
                      <div className="text-sm text-gray-900">{viewingServer.endpoint}</div>
                    </div>
                    <div>
                      <div className="text-xs text-gray-500">Type</div>
                      <div className="text-sm text-gray-900">{viewingServer.server_type}</div>
                    </div>
                    <div>
                      <div className="text-xs text-gray-500">Status</div>
                      <div className="text-sm text-gray-900">{viewingServer.status}</div>
                    </div>
                    <div>
                      <div className="text-xs text-gray-500">Config</div>
                      <div className="text-sm text-gray-900">{JSON.stringify(viewingServer.config)}</div>
                    </div>
                  </div>

                  <div className="mt-6">
                    <h4 className="text-sm font-medium text-gray-700">Live Metrics</h4>
                    <p className="text-xs text-gray-500">(Live metrics will appear here when MCP servers send status updates.)</p>
                    {/* Placeholder metrics — backend can be extended to provide real metrics */}
                    <div className="mt-2 text-sm text-gray-700">Connections: —</div>
                    <div className="mt-1 text-sm text-gray-700">Last heartbeat: —</div>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </main>

      {/* Add Server Modal */}
      {showAddServer && (
        <div ref={serverModalRef} role="dialog" aria-modal="true" aria-labelledby="add-server-title" className="fixed inset-0 bg-black bg-opacity-30 flex items-center justify-center">
          <form onSubmit={handleAddServer} className="bg-white p-6 rounded shadow-lg w-full max-w-md">
            <h3 id="add-server-title" className="text-lg font-semibold mb-4">Add MCP Server</h3>
            <label className="block text-sm">Name</label>
            <input ref={addServerNameRef} required value={addServerData.name} onChange={e => setAddServerData({...addServerData, name: e.target.value})} className="w-full mb-2 border px-2 py-1" />
            <label className="block text-sm">Endpoint</label>
            <input required value={addServerData.endpoint} onChange={e => setAddServerData({...addServerData, endpoint: e.target.value})} className="w-full mb-2 border px-2 py-1" />
            <div className="flex justify-end space-x-2 mt-4">
              <button type="button" onClick={() => setShowAddServer(false)} className="px-3 py-1">Cancel</button>
              <button type="submit" className="px-3 py-1 bg-indigo-600 text-white rounded">Add</button>
            </div>
          </form>
        </div>
      )}

      {/* Add Key Modal */}
      {showAddKey && (
        <div ref={keyModalRef} role="dialog" aria-modal="true" aria-labelledby="add-key-title" className="fixed inset-0 bg-black bg-opacity-30 flex items-center justify-center">
          <form onSubmit={handleAddKey} className="bg-white p-6 rounded shadow-lg w-full max-w-md">
            <h3 id="add-key-title" className="text-lg font-semibold mb-4">Add API Key</h3>
            <label className="block text-sm">Name</label>
            <input ref={addKeyNameRef} required value={addKeyData.name} onChange={e => setAddKeyData({...addKeyData, name: e.target.value})} className="w-full mb-2 border px-2 py-1" />
            <label className="block text-sm">Service</label>
            <input value={addKeyData.service} onChange={e => setAddKeyData({...addKeyData, service: e.target.value})} className="w-full mb-2 border px-2 py-1" />
            <label className="block text-sm">Value</label>
            <input required value={addKeyData.value} onChange={e => setAddKeyData({...addKeyData, value: e.target.value})} className="w-full mb-2 border px-2 py-1" />
            <div className="flex justify-end space-x-2 mt-4">
              <button type="button" onClick={() => setShowAddKey(false)} className="px-3 py-1">Cancel</button>
              <button type="submit" className="px-3 py-1 bg-indigo-600 text-white rounded">Add Key</button>
            </div>
          </form>
        </div>
      )}

      {/* Create Profile Modal */}
      {showCreateProfile && (
        <div ref={profileModalRef} role="dialog" aria-modal="true" aria-labelledby="create-profile-title" className="fixed inset-0 bg-black bg-opacity-30 flex items-center justify-center">
          <form onSubmit={handleCreateProfile} className="bg-white p-6 rounded shadow-lg w-full max-w-md">
            <h3 id="create-profile-title" className="text-lg font-semibold mb-4">Create Profile</h3>
            <label className="block text-sm">Name</label>
            <input ref={profileNameRef} required value={profileData.name} onChange={e => setProfileData({...profileData, name: e.target.value})} className="w-full mb-2 border px-2 py-1" />
            <label className="block text-sm">Description</label>
            <input value={profileData.description} onChange={e => setProfileData({...profileData, description: e.target.value})} className="w-full mb-2 border px-2 py-1" />
            <div className="flex justify-end space-x-2 mt-4">
              <button type="button" onClick={() => setShowCreateProfile(false)} className="px-3 py-1">Cancel</button>
              <button type="submit" className="px-3 py-1 bg-green-600 text-white rounded">Create</button>
            </div>
          </form>
        </div>
      )}

      {/* View Server Modal */}
      {viewingServer && (
        <div ref={viewModalRef} role="dialog" aria-modal="true" aria-labelledby="view-server-title" className="fixed inset-0 bg-black bg-opacity-30 flex items-center justify-center">
          <div className="bg-white p-6 rounded shadow-lg w-full max-w-md">
            <h3 id="view-server-title" className="text-lg font-semibold mb-4">Server: {viewingServer.name}</h3>
            <p><strong>Endpoint:</strong> {viewingServer.endpoint}</p>
            <p><strong>Type:</strong> {viewingServer.server_type}</p>
            <p><strong>Status:</strong> {viewingServer.status}</p>
            <div className="flex justify-end mt-4">
              <button onClick={() => setViewingServer(null)} className="px-3 py-1">Close</button>
            </div>
          </div>
        </div>
      )}

      {/* Toasts */}
      <div>
        {/* ARIA live region for screen readers (polite for info/success, assertive for errors) */}
        <div aria-live={livePriority} aria-atomic="true" className="sr-only">{liveMessage}</div>
        <div className="fixed top-4 right-4 z-50 flex flex-col space-y-2">
          {toasts.map(t => (
            <div
              key={t.id}
              className={`max-w-sm w-full px-3 py-2 rounded shadow-lg flex items-start justify-between space-x-3 transition transform duration-200 ${t.leaving ? 'opacity-0 translate-y-2' : 'opacity-100 translate-y-0'} ${t.type === 'success' ? 'bg-green-500 text-white' : t.type === 'error' ? 'bg-red-500 text-white' : 'bg-blue-500 text-white'}`}>
              <div className="flex items-center space-x-3">
                <span className="flex-shrink-0">
                  {t.type === 'success' ? (
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8.0 8a1 1 0 01-1.414 0l-4.0-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd"/></svg>
                  ) : t.type === 'error' ? (
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm-1-9V6a1 1 0 112 0v3a1 1 0 11-2 0zm0 4a1 1 0 112 0 1 1 0 01-2 0z" clipRule="evenodd"/></svg>
                  ) : (
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path d="M9 2a7 7 0 100 14A7 7 0 009 2zM8 7h2v5H8V7zm0 6h2v2H8v-2z"/></svg>
                  )}
                </span>
                <div className="text-sm">{t.message}</div>
              </div>
              <button onClick={() => removeToast(t.id)} className="ml-2 font-bold">×</button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default App;