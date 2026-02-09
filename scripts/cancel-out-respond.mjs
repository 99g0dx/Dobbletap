#!/usr/bin/env node
/**
 * Cancel-out diagnostic: call the creator-requests respond Edge Function
 * with different auth methods to pinpoint where 401 comes from.
 *
 * Usage:
 *   node scripts/cancel-out-respond.mjs <request_item_id>
 *   # Or with env: VITE_SUPABASE_URL VITE_SUPABASE_ANON_KEY (and optionally SUPABASE_SERVICE_ROLE_KEY)
 *
 * Get request_item_id from creator_request_items (e.g. a pending item for your user).
 */

import { readFileSync, existsSync } from 'fs';
import { createInterface } from 'readline';

function loadEnv() {
  const path = new URL('../.env', import.meta.url);
  if (!existsSync(path)) return {};
  const text = readFileSync(path, 'utf8');
  const out = {};
  for (const line of text.split('\n')) {
    const m = line.match(/^\s*([^#=]+)=(.*)$/);
    if (m) out[m[1].trim()] = m[2].trim().replace(/^["']|["']$/g, '');
  }
  return out;
}

function ask(question) {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve((answer || '').trim());
    });
  });
}

async function callRespond(url, headers, body) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  let data = {};
  try {
    data = JSON.parse(text);
  } catch (_) {}
  return { status: res.status, data, text: text.slice(0, 120) };
}

async function main() {
  const env = { ...process.env, ...loadEnv() };
  const baseUrl = env.VITE_SUPABASE_URL || env.SUPABASE_URL;
  const anonKey = env.VITE_SUPABASE_ANON_KEY || env.SUPABASE_ANON_KEY;
  const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY;
  const itemId = process.argv[2];

  if (!baseUrl || !anonKey) {
    console.error('Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY (e.g. in .env)');
    process.exit(1);
  }
  if (!itemId) {
    console.error('Usage: node scripts/cancel-out-respond.mjs <request_item_id>');
    process.exit(1);
  }

  const url = `${baseUrl.replace(/\/$/, '')}/functions/v1/make-server-8061e72e/creator-requests/${itemId}/respond`;
  const body = { status: 'accepted', quoted_amount: 50000, response_message: 'Cancel-out test' };

  console.log('\n--- Cancel-out: creator-requests respond ---');
  console.log('URL:', url);
  console.log('');

  const results = [];

  // A: apikey only (no Authorization)
  const resA = await callRespond(url, { apikey: anonKey }, body);
  results.push({ test: 'A', auth: 'apikey only', status: resA.status, detail: resA.data?.error || resA.text });

  // B: apikey + Authorization: Bearer <anon_key>
  const resB = await callRespond(url, { apikey: anonKey, Authorization: `Bearer ${anonKey}` }, body);
  results.push({ test: 'B', auth: 'Bearer anon_key', status: resB.status, detail: resB.data?.error || resB.text });

  // C: apikey + Authorization: Bearer <user_jwt>
  let userJwt = env.TEST_USER_JWT;
  if (!userJwt) {
    userJwt = await ask('Paste user JWT (from browser DevTools → Application → localStorage sb-*-auth-token, or Enter to skip): ');
  }
  if (userJwt) {
    const resC = await callRespond(url, { apikey: anonKey, Authorization: `Bearer ${userJwt}` }, body);
    results.push({ test: 'C', auth: 'Bearer user_jwt', status: resC.status, detail: resC.data?.error || resC.text });
  } else {
    results.push({ test: 'C', auth: 'Bearer user_jwt', status: '-', detail: 'skipped (no JWT)' });
  }

  // D: apikey + Authorization: Bearer <service_role_key>
  if (serviceKey) {
    const resD = await callRespond(url, { apikey: anonKey, Authorization: `Bearer ${serviceKey}` }, body);
    results.push({ test: 'D', auth: 'Bearer service_role', status: resD.status, detail: resD.data?.error || resD.text });
  } else {
    results.push({ test: 'D', auth: 'Bearer service_role', status: '-', detail: 'skipped (no SUPABASE_SERVICE_ROLE_KEY)' });
  }

  console.log('Test | Auth              | Status | Detail');
  console.log('-----|-------------------|-------|--------');
  for (const r of results) {
    console.log(`${r.test}    | ${r.auth.padEnd(17)} | ${String(r.status).padEnd(5)} | ${(r.detail || '').slice(0, 50)}`);
  }
  console.log('');

  const who401 = results.filter((r) => r.status === 401);
  const who200 = results.filter((r) => r.status === 200);
  if (who200.length) {
    console.log('→ Gateway accepts:', who200.map((r) => r.auth).join(', '));
  }
  if (who401.length) {
    console.log('→ Gateway returns 401 for:', who401.map((r) => r.auth).join(', '));
  }
  if (who200.length === 0) {
    console.log('→ All calls got non-200: check Edge Function config (verify_jwt) and project JWT settings.');
  }
  if (who200.some((r) => r.auth.includes('user_jwt'))) {
    console.log('→ User JWT works from Node; if browser still gets 401, fault is browser → gateway (CORS, cookie, or token not sent).');
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
