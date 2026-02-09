/**
 * Backend proxy for creator-requests respond.
 * Used for cancel-out: browser → this server → Supabase Edge Function.
 * If this path returns 200 but browser → Supabase returns 401, fault is browser→gateway.
 *
 * Usage:
 *   VITE_SUPABASE_URL=... VITE_SUPABASE_ANON_KEY=... node server/proxy.js
 *   Then POST http://localhost:3001/api/creator-respond
 *   Body: { itemId, payload, accessToken }
 *
 * CORS: allows origin * so the Vite dev server (port 3000) can call this.
 */

const http = require('http');

const PORT = process.env.PORT || 3001;

function loadEnv() {
  try {
    const fs = require('fs');
    const path = require('path');
    const envPath = path.join(__dirname, '..', '.env');
    if (!fs.existsSync(envPath)) return {};
    const text = fs.readFileSync(envPath, 'utf8');
    const out = {};
    for (const line of text.split('\n')) {
      const m = line.match(/^\s*([^#=]+)=(.*)$/);
      if (m) out[m[1].trim()] = m[2].trim().replace(/^["']|["']$/g, '');
    }
    return out;
  } catch (_) {
    return {};
  }
}

const env = { ...process.env, ...loadEnv() };
const supabaseUrl = (env.VITE_SUPABASE_URL || env.SUPABASE_URL || '').replace(/\/$/, '');
const anonKey = env.VITE_SUPABASE_ANON_KEY || env.SUPABASE_ANON_KEY;

function cors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

async function proxyRespond(itemId, payload, accessToken) {
  const url = `${supabaseUrl}/functions/v1/make-server-8061e72e/creator-requests/${itemId}/respond`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
      apikey: anonKey,
    },
    body: JSON.stringify(payload),
  });
  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch (_) {
    data = { error: text };
  }
  return { status: res.status, data };
}

const server = http.createServer(async (req, res) => {
  cors(res);
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }
  if (req.method !== 'POST' || req.url !== '/api/creator-respond') {
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Not found' }));
    return;
  }
  let body = '';
  for await (const chunk of req) body += chunk;
  let parsed;
  try {
    parsed = JSON.parse(body);
  } catch (_) {
    res.writeHead(400, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Invalid JSON body' }));
    return;
  }
  const { itemId, payload, accessToken } = parsed;
  if (!itemId || !payload || !accessToken) {
    res.writeHead(400, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Missing itemId, payload, or accessToken' }));
    return;
  }
  if (!supabaseUrl || !anonKey) {
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Server: VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY not set' }));
    return;
  }
  try {
    const { status, data } = await proxyRespond(itemId, payload, accessToken);
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(data));
  } catch (e) {
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: e.message || 'Proxy error' }));
  }
});

server.listen(PORT, () => {
  console.log(`Respond proxy: http://localhost:${PORT}/api/creator-respond`);
  if (!supabaseUrl || !anonKey) console.warn('Warn: VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY missing');
});
