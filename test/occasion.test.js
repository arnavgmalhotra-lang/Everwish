const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

test('scheduled occasions enforce dates and preserve legacy trees', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wishbough-test-'));
  fs.copyFileSync(path.join(__dirname, '../server.js'), path.join(dir, 'server.js'));
  fs.symlinkSync(path.join(__dirname, '../node_modules'), path.join(dir, 'node_modules'), 'dir');
  for (const k of ['UPSTASH_REDIS_REST_URL','UPSTASH_REDIS_REST_TOKEN','KV_REST_API_URL','KV_REST_API_TOKEN']) delete process.env[k];
  process.env.ADMIN_TOKEN = 'test-admin'; process.env.SHOW_WISHES_EARLY = '0';
  const { app, ensureReady, flushSaves } = require(path.join(dir, 'server.js'));
  await ensureReady();
  const server = await new Promise(resolve => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  const base = 'http://127.0.0.1:' + server.address().port;
  const req = (p, opts = {}) => fetch(base + p, opts);
  const post = (body, token = '') => ({ method: 'POST', headers: { 'content-type': 'application/json', 'x-deco-token': token }, body: JSON.stringify(body) });
  try {
    let r = await req('/api/trees', post({ name: 'Invalid', openDate: '2030-02-30' })); assert.equal(r.status, 400);
    r = await req('/api/trees', post({ name: 'Invalid', openDate: '2001-01-01' })); assert.equal(r.status, 400);
    r = await req('/api/trees', post({ name: 'Invalid', occasion: 'invalid' })); assert.equal(r.status, 400);
    const future = new Date(); future.setUTCFullYear(future.getUTCFullYear() + 1);
    const date = future.toISOString().slice(0, 10);
    r = await req('/api/trees', post({ name: 'Birthday', owner: 'Alex', ownerToken: 'owner-token', openDate: date, occasion: 'birthday', scene: 'aurora', pet: 'cat', note: 'For you' }));
    assert.equal(r.status, 201); const { code, tree } = await r.json();
    assert.equal(tree.openDate, date); assert.equal(tree.occasion, 'birthday'); assert.equal(tree.scheduledOpening, true);
    assert.equal(tree.scene, 'aurora'); assert.equal(tree.pet, 'cat'); assert.equal(tree.note, 'For you');
    const patch = (body, token) => ({ method: 'PATCH', headers: { 'content-type': 'application/json', 'x-deco-token': token }, body: JSON.stringify(body) });
    r = await req('/api/trees/' + code, patch({ pet: 'dog', note: 'Not mine' }, 'other-token')); assert.equal(r.status, 403);
    r = await req('/api/trees/' + code, patch({ scene: 'bad-value' }, 'owner-token')); assert.equal(r.status, 400);
    r = await req('/api/trees/' + code, patch({ pet: 'dog', scene: 'moonlight', note: 'Happy birthday' }, 'owner-token')); assert.equal(r.status, 200);
    r = await req('/api/trees/' + code); const decorated = (await r.json()).tree;
    assert.equal(decorated.pet, 'dog'); assert.equal(decorated.scene, 'moonlight'); assert.equal(decorated.note, 'Happy birthday');
    await flushSaves();
    const stored = JSON.parse(fs.readFileSync(path.join(dir, 'data', 'db.json'), 'utf8')).trees[code];
    assert.equal(stored.pet, 'dog'); assert.equal(stored.scene, 'moonlight');
    r = await req('/api/trees/' + code + '/wishes', post({ message: 'A secret!', public: true }, 'sender-token'));
    assert.equal(r.status, 201); const wish = (await r.json()).wish;
    for (const token of ['owner-token', 'someone-else']) {
      r = await req('/api/trees/' + code + '/wishes/' + wish.id, { headers: { 'x-deco-token': token } });
      assert.equal(r.status, 403);
      r = await req('/api/trees/' + code, { headers: { 'x-deco-token': token } });
      const result = await r.json(); assert.equal(result.open, false); assert.equal(result.wishes[0].opened, false); assert.equal(result.wishes[0].message, undefined);
    }
    r = await req('/api/trees/' + code + '/wishes/' + wish.id, { headers: { 'x-deco-token': 'sender-token' } }); assert.equal(r.status, 200);
    const responsePath = '/api/trees/' + code + '/wishes/' + wish.id + '/response';
    const reply = (body, token) => ({ method: 'PUT', headers: { 'content-type': 'application/json', 'x-deco-token': token }, body: JSON.stringify(body) });
    r = await req(responsePath, reply({ reaction: '❤️', message: 'Thank you!' }, 'owner-token')); assert.equal(r.status, 403);
    r = await req(responsePath, reply({ reaction: '❤️', message: 'I am not the owner' }, 'sender-token')); assert.equal(r.status, 403);
    r = await req('/api/trees/' + code + '/open', post({})); assert.equal(r.status, 403);
    r = await req('/api/admin/trees/' + code + '/open', { method: 'POST', headers: { 'x-admin-token': 'test-admin' } }); assert.equal(r.status, 200);
    r = await req('/api/trees/' + code + '/wishes/' + wish.id, { headers: { 'x-deco-token': 'owner-token' } }); assert.equal(r.status, 200);
    r = await req(responsePath, reply({ reaction: '<script>', message: 'Hi' }, 'owner-token')); assert.equal(r.status, 400);
    r = await req(responsePath, reply({ reaction: '❤️', message: 'x'.repeat(281) }, 'owner-token')); assert.equal(r.status, 400);
    r = await req(responsePath, reply({ reaction: '❤️', message: 'Thank you for the wish!' }, 'owner-token')); assert.equal(r.status, 200);
    await flushSaves();
    const replyDb = JSON.parse(fs.readFileSync(path.join(dir, 'data', 'db.json'), 'utf8'));
    assert.equal(replyDb.trees[code].wishes[0].response.message, 'Thank you for the wish!');
    for (const token of ['owner-token', 'sender-token']) {
      r = await req('/api/trees/' + code + '/wishes/' + wish.id, { headers: { 'x-deco-token': token } });
      const detail = (await r.json()).wish; assert.equal(detail.response.message, 'Thank you for the wish!');
      assert.equal(detail.canRespond, token === 'owner-token');
    }
    r = await req('/api/trees/' + code + '/wishes/' + wish.id, { headers: { 'x-deco-token': 'someone-else' } });
    const publicDetail = (await r.json()).wish; assert.equal(publicDetail.message, 'A secret!'); assert.equal(Object.hasOwn(publicDetail, 'response'), false);
    r = await req('/api/trees/' + code); const publicList = await r.json(); assert.equal(Object.hasOwn(publicList.wishes[0], 'response'), false);
    r = await req(responsePath, reply({ reaction: '', message: '' }, 'owner-token')); assert.equal(r.status, 200); assert.equal((await r.json()).response, null);
    r = await req('/api/trees/' + code + '/wishes/' + wish.id, { headers: { 'x-deco-token': 'sender-token' } }); assert.equal((await r.json()).wish.response, null);
    // A date that starts today in UTC has already reached its opening time.
    const today = new Date().toISOString().slice(0, 10);
    r = await req('/api/trees', post({ name: 'Opens today', ownerToken: 'today-owner', openDate: today, occasion: 'friendship' }));
    const todayTree = await r.json(); assert.equal(r.status, 201);
    r = await req('/api/trees/' + todayTree.code + '/wishes', post({ message: 'Today is the day' }, 'today-writer'));
    const todayWish = (await r.json()).wish;
    r = await req('/api/trees/' + todayTree.code, { headers: { 'x-deco-token': 'today-owner' } });
    const todayState = await r.json(); assert.equal(todayState.open, true); assert.equal(todayState.wishes[0].opened, true);
    r = await req('/api/trees/' + todayTree.code + '/wishes/' + todayWish.id, { headers: { 'x-deco-token': 'someone-else' } });
    assert.equal(r.status, 403); assert.equal((await r.json()).sealed, false);
    r = await req('/api/trees', post({ name: 'Legacy', ownerToken: 'legacy-owner' })); assert.equal(r.status, 201); const legacy = await r.json(); assert.equal(legacy.tree.scheduledOpening, false);
    r = await req('/api/trees/' + legacy.code + '/wishes', post({ message: 'Legacy wish' }, 'legacy-writer')); const legacyWish = (await r.json()).wish;
    r = await req('/api/trees/' + legacy.code + '/wishes/' + legacyWish.id, { headers: { 'x-deco-token': 'legacy-owner' } }); assert.equal(r.status, 200);
  } finally {
    await flushSaves(); await new Promise(resolve => server.close(resolve)); fs.rmSync(dir, { recursive: true, force: true });
  }
});
