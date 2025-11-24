import React, { useState, useEffect } from 'react';

const API_BASE = window.location.hostname === 'localhost' 
  ? 'http://localhost:8000/api'
  : `${window.location.protocol}//${window.location.hostname}:8000/api`;

async function api(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
});

function App() {
  const [servers, setServers] = useState([]);
  const [keys, setKeys] = useState([]);
  const [profiles, setProfiles] = useState([]);
  const [activeTab, setActiveTab] = useState('servers');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Fetch data on mount
  useEffect(() => {
    fetchAll();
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
      setError(err.message);
      console.error("Error fetching all data:", err); // Log error for debugging
    } finally {
      setLoading(false);
    }
  };

  const startServer = async (serverId) => {
    try {
      const res = await fetch(`${API_BASE}/servers/${serverId}/start`, { method: 'POST' });
      const data = await res.json();
      if (data.ok) {
        fetchAll();
      } else {
        setError(data.error || 'Failed to start server'); // Handle backend error message
      }
    } catch (err) {
      setError('Failed to start server: ' + err.message); // Set frontend error message
      console.error('Failed to start server:', err);
    }
  };

  const stopServer = async (serverId) => {
    try {
      const res = await fetch(`${API_BASE}/servers/${serverId}/stop`, { method: 'POST' });
      const data = await res.json();
      if (data.ok) {
        fetchAll();
      } else {
        setError(data.error || 'Failed to stop server'); // Handle backend error message
      }
    } catch (err) {
      setError('Failed to stop server: ' + err.message); // Set frontend error message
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
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <h1 className="text-3xl font-bold text-gray-900">MCP Manager</h1>
          <p className="mt-1 text-sm text-gray-600">LiveKit Agents MCP Server Management</p>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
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
                              <button className="text-gray-600 hover:text-gray-900" onClick={() => {/* Open Edit Server Modal/Form */}}>Edit</button>
                              <button className="text-red-600 hover:text-red-900" onClick={() => {/* Handle Delete Server */}}>Delete</button>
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
                              <button className="text-indigo-600 hover:text-indigo-900" onClick={() => {/* Open Edit Key Modal/Form */}}>Edit</button>
                              <button className="text-red-600 hover:text-red-900" onClick={() => {/* Handle Delete Key */}}>Delete</button>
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
          </>
        )}
      </main>
    </div>
  );
}

export default App;