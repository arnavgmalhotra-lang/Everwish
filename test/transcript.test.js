const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

test('transcripts follow wish privacy and only sender can edit or clear them', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wishbough-transcript-'));
  fs.copyFileSync(path.join(__dirname, '../server.js'), path.join(dir, 'server.js'));
  fs.symlinkSync(path.join(__dirname, '../node_modules'), path.join(dir, 'node_modules'), 'dir');
  for (const key of ['UPSTASH_REDIS_REST_URL','UPSTASH_REDIS_REST_TOKEN','KV_REST_API_URL','KV_REST_API_TOKEN']) delete process.env[key];
  process.env.ADMIN_TOKEN = 'test-admin'; process.env.SHOW_WISHES_EARLY = '0';
  const { app, ensureReady, flushSaves } = require(path.join(dir, 'server.js'));
  await ensureReady(); const server = await new Promise(resolve => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  const base = 'http://127.0.0.1:' + server.address().port;
  const request = (url, options) => fetch(base + url, options);
  const json = (method, body, token) => ({ method, headers: { 'content-type': 'application/json', 'x-deco-token': token }, body: JSON.stringify(body) });
  const get = token => ({ headers: { 'x-deco-token': token } });
  try {
    const future = new Date(); future.setUTCFullYear(future.getUTCFullYear() + 1);
    let r = await request('/api/trees', json('POST', { name: 'Tree', ownerToken: 'owner', openDate: future.toISOString().slice(0, 10) }, ''));
    const { code } = await r.json();
    r = await request(`/api/trees/${code}/wishes`, json('POST', { message: 'Hi', public: true }, 'sender'));
    const wish = (await r.json()).wish, detail = `/api/trees/${code}/wishes/${wish.id}`;
    r = await request(detail + '/transcript', json('PUT', { transcript: 'wrong' }, 'owner')); assert.equal(r.status, 403);
    r = await request(detail + '/transcript', json('PUT', { transcript: 'x'.repeat(2001) }, 'sender')); assert.equal(r.status, 400);
    r = await request(detail + '/transcript', json('PUT', { transcript: 5 }, 'sender')); assert.equal(r.status, 400);
    const content = 'First line\n<script>unsafe</script>';
    r = await request(detail + '/transcript', json('PUT', { transcript: content }, 'sender')); assert.equal(r.status, 200);
    r = await request(detail, get('sender')); assert.equal((await r.json()).wish.transcript, content);
    for (const who of ['owner', 'stranger']) { r = await request(detail, get(who)); assert.equal(r.status, 403); assert.ok(!(await r.text()).includes(content)); }
    r = await request(`/api/trees/${code}`, get('stranger')); assert.equal((await r.json()).wishes[0].transcript, undefined);
    await flushSaves(); assert.equal(JSON.parse(fs.readFileSync(path.join(dir, 'data', 'db.json'), 'utf8')).trees[code].wishes[0].transcript, content);
    r = await request(`/api/admin/trees/${code}/open`, { method: 'POST', headers: { 'x-admin-token': 'test-admin' } }); assert.equal(r.status, 200);
    for (const who of ['owner', 'stranger']) { r = await request(detail, get(who)); assert.equal((await r.json()).wish.transcript, content); }
    r = await request(detail + '/transcript', json('PUT', { transcript: '' }, 'sender')); assert.equal(r.status, 200);
    r = await request(detail, get('sender')); assert.equal((await r.json()).wish.transcript, '');
    r = await request(`/api/trees/${code}/wishes`, json('POST', { message: 'private', public: false }, 'private-sender'));
    const privateDetail = `/api/trees/${code}/wishes/${(await r.json()).wish.id}`;
    await request(privateDetail + '/transcript', json('PUT', { transcript: 'secret transcript' }, 'private-sender'));
    r = await request(privateDetail, get('stranger')); assert.equal(r.status, 403);
    r = await request(privateDetail, get('owner')); assert.equal((await r.json()).wish.transcript, 'secret transcript');
  } finally { await flushSaves(); await new Promise(resolve => server.close(resolve)); fs.rmSync(dir, { recursive: true, force: true }); }
});
