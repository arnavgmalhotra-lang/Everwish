const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

test('wish videos respect sender, owner, opening and deletion permissions', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wishbough-video-'));
  fs.copyFileSync(path.join(__dirname, '../server.js'), path.join(dir, 'server.js'));
  fs.symlinkSync(path.join(__dirname, '../node_modules'), path.join(dir, 'node_modules'), 'dir');
  for (const key of ['UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN', 'KV_REST_API_URL', 'KV_REST_API_TOKEN', 'RENDER', 'NETLIFY', 'AWS_LAMBDA_FUNCTION_NAME']) delete process.env[key];
  process.env.ADMIN_TOKEN = 'test-admin'; process.env.SHOW_WISHES_EARLY = '0';
  const { app, ensureReady, flushSaves } = require(path.join(dir, 'server.js'));
  await ensureReady();
  const server = await new Promise(resolve => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  const base = 'http://127.0.0.1:' + server.address().port;
  const request = (url, options) => fetch(base + url, options);
  const post = (data, token = '') => ({ method: 'POST', headers: { 'content-type': 'application/json', 'x-deco-token': token }, body: JSON.stringify(data) });
  const token = value => ({ headers: { 'x-deco-token': value } });
  const future = new Date(); future.setUTCFullYear(future.getUTCFullYear() + 1);
  const clip = Buffer.from('0000ftypmp42');
  try {
    let r = await request('/api/trees', post({ name: 'Video tree', ownerToken: 'owner', openDate: future.toISOString().slice(0, 10) }));
    const { code } = await r.json();
    r = await request('/api/trees/' + code + '/wishes', post({ message: 'A memory', public: true }, 'sender'));
    const { wish } = await r.json();
    r = await request('/api/trees/' + code + '/wishes', post({ message: 'A private memory', public: false }, 'private-sender'));
    const privateWish = (await r.json()).wish;
    const privateVideo = '/api/trees/' + code + '/wishes/' + privateWish.id + '/video';
    const detail = '/api/trees/' + code + '/wishes/' + wish.id;
    const video = detail + '/video';
    const upload = (body, who) => ({ method: 'PUT', headers: { 'x-deco-token': who, 'content-type': 'application/octet-stream' }, body });
    r = await request(video, upload(clip, 'stranger')); assert.equal(r.status, 403);
    r = await request(video, upload(Buffer.from('<svg onload="alert(1)">'), 'sender')); assert.equal(r.status, 400);
    r = await request(video, upload(Buffer.alloc(3 * 1024 * 1024 + 1), 'sender')); assert.equal(r.status, 413); assert.match((await r.json()).error, /3 MB/);
    process.env.RENDER = 'true';
    r = await request(video, upload(clip, 'sender')); assert.equal(r.status, 503); delete process.env.RENDER;
    r = await request(video, upload(clip, 'sender')); assert.equal(r.status, 200);
    r = await request(privateVideo, upload(clip, 'private-sender')); assert.equal(r.status, 200);
    assert.equal(fs.existsSync(path.join(dir, 'data', 'wish-videos', code + '_' + wish.id + '.json')), true);
    r = await request(detail, token('sender')); let d = await r.json(); assert.equal(d.wish.hasVideo, true); assert.equal(d.wish.canManageVideo, true);
    for (const who of ['owner', 'stranger']) { r = await request(video, token(who)); assert.equal(r.status, 403); }
    r = await request(video, token('sender')); assert.equal(r.status, 200); assert.equal(r.headers.get('content-type'), 'video/mp4'); assert.equal(r.headers.get('x-content-type-options'), 'nosniff'); assert.deepEqual(Buffer.from(await r.arrayBuffer()), clip);
    r = await request(video, { method: 'DELETE', ...token('stranger') }); assert.equal(r.status, 403);
    r = await request('/api/admin/trees/' + code + '/open', { method: 'POST', headers: { 'x-admin-token': 'test-admin' } }); assert.equal(r.status, 200);
    r = await request(video, token('owner')); assert.equal(r.status, 200);
    r = await request(video, token('stranger')); assert.equal(r.status, 200); // explicitly public wish
    r = await request(privateVideo, token('stranger')); assert.equal(r.status, 403);
    r = await request(privateVideo, token('owner')); assert.equal(r.status, 200);
    r = await request(video, { method: 'DELETE', ...token('sender') }); assert.equal(r.status, 200);
    r = await request(video, token('sender')); assert.equal(r.status, 404);
    r = await request(video, upload(clip, 'sender')); assert.equal(r.status, 200);
    r = await request('/api/admin/trees/' + code, { method: 'DELETE', headers: { 'x-admin-token': 'test-admin' } }); assert.equal(r.status, 200);
    assert.equal(fs.existsSync(path.join(dir, 'data', 'wish-videos', code + '_' + wish.id + '.json')), false);
    assert.equal(fs.existsSync(path.join(dir, 'data', 'wish-videos', code + '_' + privateWish.id + '.json')), false);
  } finally {
    await flushSaves(); await new Promise(resolve => server.close(resolve)); fs.rmSync(dir, { recursive: true, force: true });
  }
});
