#!/usr/bin/env node
/* Load the sample trees into your database.
 *
 *   LOCAL:   node seed.js
 *   UPSTASH: UPSTASH_REDIS_REST_URL=... UPSTASH_REDIS_REST_TOKEN=... node seed.js
 *
 * Safe by design: it refuses to overwrite a database that already has trees.
 * Add --force to overwrite anyway.
 */
const fs = require('fs');
const path = require('path');

const DEMO = path.join(__dirname, 'data', 'demo-db.json');
const KV_URL = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || '';
const KV_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || '';
const useKV = !!(KV_URL && KV_TOKEN);
const force = process.argv.includes('--force');

if (!fs.existsSync(DEMO)) {
  console.error('✗ data/demo-db.json not found — nothing to seed.');
  process.exit(1);
}

const demo = JSON.parse(fs.readFileSync(DEMO, 'utf8'));
const demoCount = Object.keys(demo.trees || {}).length;

async function kv(cmd) {
  const res = await fetch(KV_URL, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + KV_TOKEN, 'Content-Type': 'application/json' },
    body: JSON.stringify(cmd)
  });
  if (!res.ok) throw new Error('Upstash said ' + res.status);
  return res.json();
}

(async () => {
  if (useKV) {
    const current = await kv(['GET', 'deco:db']);
    let existing = 0;
    try { existing = Object.keys(JSON.parse(current.result).trees || {}).length; } catch (e) {}
    if (existing && !force) {
      console.log(`✗ Your Upstash database already holds ${existing} tree(s).`);
      console.log('  Refusing to overwrite. Re-run with --force if you really want to replace them.');
      process.exit(1);
    }
    await kv(['SET', 'deco:db', JSON.stringify(demo)]);
    console.log(`✓ Loaded ${demoCount} sample trees into Upstash Redis.`);
  } else {
    const target = path.join(__dirname, 'data', 'db.json');
    let existing = 0;
    try { existing = Object.keys(JSON.parse(fs.readFileSync(target, 'utf8')).trees || {}).length; } catch (e) {}
    if (existing && !force) {
      console.log(`✗ ${target} already holds ${existing} tree(s).`);
      console.log('  Refusing to overwrite. Re-run with --force if you really want to replace them.');
      process.exit(1);
    }
    fs.copyFileSync(DEMO, target);
    console.log(`✓ Loaded ${demoCount} sample trees into ${target}`);
  }
  console.log('  Start the server and open http://localhost:3000');
})().catch(e => { console.error('✗ ' + e.message); process.exit(1); });
