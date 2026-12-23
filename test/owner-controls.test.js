const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

// Each test gets its own copy of the server so the rate limiter, the database
// file and the attachment folders never leak between cases.
async function startServer() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wishbough-owner-'));
  fs.copyFileSync(path.join(__dirname, '../server.js'), path.join(dir, 'server.js'));
  fs.symlinkSync(path.join(__dirname, '../node_modules'), path.join(dir, 'node_modules'), 'dir');
  for (const k of ['UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN', 'KV_REST_API_URL', 'KV_REST_API_TOKEN', 'RENDER', 'NETLIFY', 'AWS_LAMBDA_FUNCTION_NAME']) delete process.env[k];
  process.env.ADMIN_TOKEN = 'test-admin'; process.env.SHOW_WISHES_EARLY = '0';
  const { app, ensureReady, flushSaves } = require(path.join(dir, 'server.js'));
  await ensureReady();
  const server = await new Promise(resolve => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  const base = 'http://127.0.0.1:' + server.address().port;
  const req = (p, opts = {}) => fetch(base + p, opts);
  const json = (method, body, token = '', extra = {}) => ({ method, headers: { 'content-type': 'application/json', 'x-deco-token': token, ...extra }, body: JSON.stringify(body) });
  const get = (token = '', extra = {}) => ({ headers: { 'x-deco-token': token, ...extra } });
  const upload = (body, token) => ({ method: 'PUT', headers: { 'x-deco-token': token, 'content-type': 'application/octet-stream' }, body });
  const future = () => { const d = new Date(); d.setUTCFullYear(d.getUTCFullYear() + 1); return d.toISOString().slice(0, 10); };
  const mediaPath = (kind, code, id) => path.join(dir, 'data', { photo: 'wish-photos', voice: 'wish-voices', video: 'wish-videos' }[kind], code + '_' + id + '.json');
  const stop = async () => { await flushSaves(); await new Promise(resolve => server.close(resolve)); fs.rmSync(dir, { recursive: true, force: true }); };
  return { dir, req, json, get, upload, future, mediaPath, flush: flushSaves, stop };
}

test('private trees stay locked until the passcode is entered', async () => {
  const s = await startServer();
  try {
    let r = await s.req('/api/trees', s.json('POST', { name: 'Holly House', owner: 'Alex', ownerToken: 'owner-1', openDate: s.future() }));
    assert.equal(r.status, 201); const { code } = await r.json();
    r = await s.req('/api/trees/' + code + '/wishes', s.json('POST', { message: 'Secret holly message', from: 'Sam', public: true }, 'sender-1'));
    assert.equal(r.status, 201);
    const settings = '/api/trees/' + code + '/settings';
    r = await s.req(settings, s.json('PATCH', { passcode: 'holly' }, 'stranger')); assert.equal(r.status, 403);
    r = await s.req(settings, s.json('PATCH', { passcode: 'abc' }, 'owner-1')); assert.equal(r.status, 400);
    r = await s.req(settings, s.json('PATCH', { passcode: '   ' }, 'owner-1')); assert.equal(r.status, 400);
    r = await s.req(settings, s.json('PATCH', { passcode: 1234 }, 'owner-1')); assert.equal(r.status, 400);
    r = await s.req(settings, s.json('PATCH', { passcode: 'x'.repeat(41) }, 'owner-1')); assert.equal(r.status, 400);
    r = await s.req('/api/trees/' + code); assert.equal(r.status, 200); assert.equal((await r.json()).tree.private, false);
    r = await s.req(settings, s.json('PATCH', { passcode: ' holly ' }, 'owner-1')); assert.equal(r.status, 200);
    let d = await r.json(); assert.equal(d.settings.private, true); assert.equal(d.tree.private, true);

    // Without the passcode nothing but the lock is served.
    r = await s.req('/api/trees/' + code); assert.equal(r.status, 403); d = await r.json(); assert.equal(d.locked, true);
    r = await s.req('/api/trees/' + code, s.get('', { 'x-tree-access': 'not-the-token' })); assert.equal(r.status, 403);
    r = await s.req('/api/trees/' + code + '/wishes', s.json('POST', { message: 'Let me in' }, 'sender-2')); assert.equal(r.status, 403);
    assert.equal((await r.json()).locked, true);
    r = await s.req('/api/trees/' + code + '/open-state'); assert.equal(r.status, 403);
    const tree = await s.req('/api/trees/' + code, s.get('owner-1')).then(x => x.json());
    const wishId = tree.wishes[0].id;
    r = await s.req('/api/trees/' + code + '/wishes/' + wishId); assert.equal(r.status, 403); assert.equal((await r.json()).locked, true);
    r = await s.req('/api/trees/' + code + '/wishes/' + wishId + '/photo'); assert.equal(r.status, 403);
    const page = await s.req('/t/' + code).then(x => x.text());
    assert.match(page, /is-locked/); assert.match(page, /noindex/);
    assert.match(page, /Holly House/); assert.doesNotMatch(page, /Secret holly message/); assert.doesNotMatch(page, /"from":"Sam"/);
    r = await s.req('/api/top'); assert.deepEqual((await r.json()).trees, []);

    // The owner is never locked out of their own tree.
    r = await s.req('/api/trees/' + code, s.get('owner-1')); assert.equal(r.status, 200);
    assert.equal((await r.json()).tree.isOwner, true);
    assert.match(await s.req('/t/' + code + '?token=owner-1').then(x => x.text()), /"locked":false/);

    // Wrong passcodes are refused and rate-limited.
    r = await s.req('/api/trees/' + code + '/unlock', s.json('POST', { passcode: 'nope' })); assert.equal(r.status, 403);
    r = await s.req('/api/trees/' + code + '/unlock', s.json('POST', {})); assert.equal(r.status, 403);
    r = await s.req('/api/trees/' + code + '/unlock', s.json('POST', { passcode: 'holly' })); assert.equal(r.status, 200);
    const access = (await r.json()).access;
    assert.match(access, /^[0-9a-f]{32}$/); assert.notEqual(access, 'holly');

    const authed = { 'x-tree-access': access };
    r = await s.req('/api/trees/' + code, s.get('sender-2', authed)); assert.equal(r.status, 200);
    d = await r.json(); assert.equal(d.wishes.length, 1); assert.equal(d.wishes[0].from, 'Sam'); assert.equal(d.tree.isOwner, false);
    r = await s.req('/api/trees/' + code + '/wishes', s.json('POST', { message: 'I know the passcode', from: 'Jo' }, 'sender-2', authed)); assert.equal(r.status, 201);
    // The passcode opens the tree, not the sealed wishes: visitors still wait for opening day.
    r = await s.req('/api/trees/' + code + '/wishes/' + wishId, s.get('sender-2', authed)); assert.equal(r.status, 403);
    d = await r.json(); assert.equal(d.sealed, true); assert.equal(d.locked, undefined); assert.equal(d.from, 'Sam');
    r = await s.req('/api/trees/' + code + '/wishes/' + wishId, s.get('sender-1', authed)); assert.equal(r.status, 200);
    assert.equal((await r.json()).wish.message, 'Secret holly message');
    assert.match(await s.req('/t/' + code + '?access=' + access).then(x => x.text()), /"locked":false/);
    assert.match(await s.req('/t/' + code + '?access=' + access).then(x => x.text()), /"from":"Sam"/);

    // Changing the passcode invalidates every token issued for the old one.
    r = await s.req(settings, s.json('PATCH', { passcode: 'cedar' }, 'owner-1')); assert.equal(r.status, 200);
    r = await s.req('/api/trees/' + code, s.get('sender-2', authed)); assert.equal(r.status, 403);
    r = await s.req('/api/trees/' + code + '/unlock', s.json('POST', { passcode: 'holly' })); assert.equal(r.status, 403);
    r = await s.req('/api/trees/' + code + '/unlock', s.json('POST', { passcode: 'cedar' })); assert.equal(r.status, 200);
    const access2 = (await r.json()).access; assert.notEqual(access2, access);
    r = await s.req('/api/trees/' + code, s.get('sender-2', { 'x-tree-access': access2 })); assert.equal(r.status, 200);

    // Removing the passcode opens the tree to anyone with the link again.
    r = await s.req(settings, s.json('PATCH', { passcode: '' }, 'owner-1')); assert.equal(r.status, 200);
    assert.equal((await r.json()).settings.private, false);
    r = await s.req('/api/trees/' + code); assert.equal(r.status, 200);
    r = await s.req('/api/trees/' + code + '/unlock', s.json('POST', { passcode: 'cedar' })); assert.equal(r.status, 200);
    assert.equal((await r.json()).access, '');
    await s.stop();
  } catch (err) { await s.stop(); throw err; }
});

test('wrong passcodes are rate-limited per client and per tree', async () => {
  const s = await startServer();
  try {
    let r = await s.req('/api/trees', s.json('POST', { name: 'Locked', ownerToken: 'owner' }));
    const { code } = await r.json();
    r = await s.req('/api/trees/' + code + '/settings', s.json('PATCH', { passcode: 'sleigh' }, 'owner')); assert.equal(r.status, 200);
    const tryPass = (passcode, ip) => s.req('/api/trees/' + code + '/unlock', s.json('POST', { passcode }, '', ip ? { 'x-forwarded-for': ip } : {}));
    for (let i = 0; i < 8; i++) assert.equal((await tryPass('wrong', '10.0.0.1')).status, 403);
    r = await tryPass('wrong', '10.0.0.1'); assert.equal(r.status, 429);
    r = await tryPass('sleigh', '10.0.0.1'); assert.equal(r.status, 429);
    // A different client is not blocked by the first client's mistakes…
    r = await tryPass('wrong', '10.0.0.2'); assert.equal(r.status, 403);
    // …but the tree itself stops accepting guesses once enough have piled up,
    // even from clients that are still well under their own limit.
    let treeBlocked = false;
    for (let n = 3; n <= 40 && !treeBlocked; n++) {
      for (let i = 0; i < 6; i++) {
        const status = (await tryPass('wrong', '10.0.0.' + n)).status;
        if (status === 429) { treeBlocked = true; break; }
        assert.equal(status, 403);
      }
    }
    assert.equal(treeBlocked, true);
    r = await tryPass('sleigh', '10.0.0.99'); assert.equal(r.status, 429);
    await s.stop();
  } catch (err) { await s.stop(); throw err; }
});

test('owners can pause, limit and hide what visitors see', async () => {
  const s = await startServer();
  try {
    const make = async (name, owner) => (await s.req('/api/trees', s.json('POST', { name, ownerToken: owner }))).json();
    const mine = await make('Mine', 'owner-2');
    const other = await make('Other', 'owner-3');
    const settings = '/api/trees/' + mine.code + '/settings';
    let r = await s.req('/api/trees/' + other.code + '/wishes', s.json('POST', { message: 'On the other tree', from: 'Pat' }, 'pat'));
    assert.equal(r.status, 201);

    for (const bad of [{ paused: 'yes' }, { hideNames: 1 }, { hideCount: null }, { approve: 'true' }, { maxWishes: -1 }, { maxWishes: 1.5 }, { maxWishes: '3' }, { maxWishes: 501 }]) {
      r = await s.req(settings, s.json('PATCH', bad, 'owner-2')); assert.equal(r.status, 400, JSON.stringify(bad));
    }
    r = await s.req(settings, s.json('PATCH', { paused: true }, 'owner-2')); assert.equal(r.status, 200);
    assert.equal((await r.json()).tree.paused, true);
    r = await s.req('/api/trees/' + mine.code + '/wishes', s.json('POST', { message: 'Too late' }, 'sam')); assert.equal(r.status, 403);
    assert.match((await r.json()).error, /paused/);

    r = await s.req(settings, s.json('PATCH', { paused: false, maxWishes: 1 }, 'owner-2')); assert.equal(r.status, 200);
    assert.equal((await s.req('/api/trees/' + mine.code).then(x => x.json())).tree.full, false);
    r = await s.req('/api/trees/' + mine.code + '/wishes', s.json('POST', { message: 'First in line', from: 'Sam' }, 'sam')); assert.equal(r.status, 201);
    const wishId = (await r.json()).wish.id;
    r = await s.req('/api/trees/' + mine.code + '/wishes', s.json('POST', { message: 'No room' }, 'jo')); assert.equal(r.status, 409);
    assert.match((await r.json()).error, /limit/);
    assert.equal((await s.req('/api/trees/' + mine.code).then(x => x.json())).tree.full, true);
    r = await s.req(settings, s.json('PATCH', { maxWishes: 0 }, 'owner-2')); assert.equal(r.status, 200);
    r = await s.req('/api/trees/' + mine.code + '/wishes', s.json('POST', { message: 'Room for me', from: 'Jo' }, 'jo')); assert.equal(r.status, 201);

    r = await s.req(settings, s.json('PATCH', { hideNames: true }, 'owner-2')); assert.equal(r.status, 200);
    let view = await s.req('/api/trees/' + mine.code, s.get('stranger')).then(x => x.json());
    assert.deepEqual(view.wishes.map(w => w.from), ['Anonymous', 'Anonymous']);
    view = await s.req('/api/trees/' + mine.code, s.get('sam')).then(x => x.json());
    assert.equal(view.wishes[0].from, 'Sam');
    view = await s.req('/api/trees/' + mine.code, s.get('owner-2')).then(x => x.json());
    assert.deepEqual(view.wishes.map(w => w.from), ['Sam', 'Jo']);
    r = await s.req('/api/trees/' + mine.code + '/wishes/' + wishId, s.get('stranger')); assert.equal(r.status, 403);
    assert.equal((await r.json()).from, 'Anonymous');
    // A sealed, name-hidden wish cannot be found by searching for the sender.
    view = await s.req('/api/trees/' + mine.code, s.get('stranger')).then(x => x.json());
    assert.ok(view.wishes.every(w => w.preview == null));

    r = await s.req(settings, s.json('PATCH', { hideCount: true }, 'owner-2')); assert.equal(r.status, 200);
    view = await s.req('/api/trees/' + mine.code, s.get('stranger')).then(x => x.json());
    assert.equal(view.tree.wishCount, null); assert.equal(view.tree.hideCount, true);
    view = await s.req('/api/trees/' + mine.code, s.get('owner-2')).then(x => x.json());
    assert.equal(view.tree.wishCount, 2);
    assert.match(await s.req('/t/' + mine.code).then(x => x.text()), /<span class="pill" id="wishCount">Wishes<\/span>/);
    r = await s.req('/api/top'); const top = (await r.json()).trees;
    assert.deepEqual(top.map(t => t.code), [other.code]);
    r = await s.req(settings, s.json('PATCH', { hideCount: false }, 'owner-2')); assert.equal(r.status, 200);
    r = await s.req('/api/top'); assert.deepEqual((await r.json()).trees.map(t => t.code).sort(), [mine.code, other.code].sort());
    await s.stop();
  } catch (err) { await s.stop(); throw err; }
});

test('wishes can wait for the owner to approve them', async () => {
  const s = await startServer();
  try {
    let r = await s.req('/api/trees', s.json('POST', { name: 'Moderated', ownerToken: 'owner-4', openDate: s.future() }));
    const { code } = await r.json();
    const tree = '/api/trees/' + code;
    r = await s.req(tree + '/settings', s.json('PATCH', { approve: true }, 'owner-4')); assert.equal(r.status, 200);
    assert.equal((await r.json()).settings.pendingCount, 0);

    r = await s.req(tree + '/wishes', s.json('POST', { message: 'May I join the tree?', from: 'Sam', public: true }, 'sam'));
    assert.equal(r.status, 201); const first = (await r.json()).wish; assert.equal(first.pending, true);
    r = await s.req(tree + '/wishes', s.json('POST', { message: 'Second try', from: 'Sam' }, 'sam')); assert.equal(r.status, 409);

    let view = await s.req(tree, s.get('stranger')).then(x => x.json());
    assert.equal(view.wishes.length, 0); assert.equal(view.tree.wishCount, 0);
    assert.equal((await s.req(tree + '/wishes/' + first.id, s.get('stranger'))).status, 404);
    view = await s.req(tree, s.get('sam')).then(x => x.json());
    assert.equal(view.wishes.length, 1); assert.equal(view.wishes[0].pending, true); assert.equal(view.wishes[0].preview, 'May I join the tree?');
    view = await s.req(tree, s.get('owner-4')).then(x => x.json());
    assert.equal(view.wishes.length, 1); assert.equal(view.tree.pendingCount, 1); assert.equal(view.tree.wishCount, 0);
    r = await s.req(tree + '/wishes/' + first.id, s.get('owner-4')); assert.equal(r.status, 200);
    let d = (await r.json()).wish;
    assert.equal(d.pending, true); assert.equal(d.message, 'May I join the tree?'); assert.equal(d.canApprove, true); assert.equal(d.canRespond, false);

    r = await s.req(tree + '/wishes/' + first.id + '/approve', s.json('POST', {}, 'sam')); assert.equal(r.status, 403);
    r = await s.req(tree + '/wishes/' + first.id + '/approve', s.json('POST', {}, 'owner-4')); assert.equal(r.status, 200);
    view = await s.req(tree, s.get('stranger')).then(x => x.json());
    assert.equal(view.wishes.length, 1); assert.equal(view.wishes[0].pending, undefined); assert.equal(view.tree.wishCount, 1);
    view = await s.req(tree, s.get('owner-4')).then(x => x.json());
    assert.equal(view.tree.pendingCount, 0);
    r = await s.req(tree + '/wishes/' + first.id + '/approve', s.json('POST', {}, 'owner-4')); assert.equal(r.status, 200);

    // Rejecting removes the wish and its attachments, and frees the sender to try again.
    r = await s.req(tree + '/wishes', s.json('POST', { message: 'Not this one', from: 'Jo' }, 'jo')); assert.equal(r.status, 201);
    const second = (await r.json()).wish;
    r = await s.req(tree + '/wishes/' + second.id + '/voice', s.upload(Buffer.from('OggS00000000'), 'jo')); assert.equal(r.status, 200);
    assert.equal(fs.existsSync(s.mediaPath('voice', code, second.id)), true);
    r = await s.req(tree + '/wishes/' + second.id, { method: 'DELETE', headers: { 'x-deco-token': 'owner-4' } }); assert.equal(r.status, 200);
    assert.equal(fs.existsSync(s.mediaPath('voice', code, second.id)), false);
    assert.equal((await s.req(tree + '/wishes/' + second.id, s.get('jo'))).status, 404);
    r = await s.req(tree + '/wishes', s.json('POST', { message: 'A better wish', from: 'Jo' }, 'jo')); assert.equal(r.status, 201);
    await s.stop();
  } catch (err) { await s.stop(); throw err; }
});

test('owners and senders can delete wishes, and owners can delete their tree', async () => {
  const s = await startServer();
  try {
    let r = await s.req('/api/trees', s.json('POST', { name: 'Tidy up', ownerToken: 'owner-5', openDate: s.future() }));
    const { code } = await r.json();
    const tree = '/api/trees/' + code;
    r = await s.req(tree + '/wishes', s.json('POST', { message: 'Mine to withdraw', from: 'Sam' }, 'sam'));
    const own = (await r.json()).wish.id;
    r = await s.req(tree + '/wishes', s.json('POST', { message: 'Owner removes this', from: 'Jo' }, 'jo'));
    const theirs = (await r.json()).wish.id;
    r = await s.req(tree + '/wishes/' + own + '/photo', s.upload(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0]), 'sam')); assert.equal(r.status, 200);
    r = await s.req(tree + '/wishes/' + theirs + '/video', s.upload(Buffer.concat([Buffer.from('0000ftyp'), Buffer.alloc(8)]), 'jo')); assert.equal(r.status, 200);
    r = await s.req(tree + '/wishes/' + theirs + '/report', s.json('POST', { reason: 'spam' }, 'stranger')); assert.equal(r.status, 201);

    const del = (p, token) => s.req(p, { method: 'DELETE', headers: { 'x-deco-token': token } });
    assert.equal((await del(tree + '/wishes/' + own, 'stranger')).status, 403);
    assert.equal((await del(tree + '/wishes/' + own, 'jo')).status, 403);
    assert.equal((await del(tree + '/wishes/nosuch', 'owner-5')).status, 404);
    // A sender may withdraw their own wish, even after the tree was locked.
    r = await s.req(tree + '/settings', s.json('PATCH', { passcode: 'pinecone' }, 'owner-5')); assert.equal(r.status, 200);
    assert.equal((await s.req(tree + '/wishes/' + own, s.get('sam'))).status, 403);
    r = await del(tree + '/wishes/' + own, 'sam'); assert.equal(r.status, 200);
    assert.equal(fs.existsSync(s.mediaPath('photo', code, own)), false);
    // Locked out of the tree now, so the sender cannot even tell it is gone.
    assert.equal((await s.req(tree + '/wishes/' + own, s.get('sam'))).status, 403);
    r = await s.req(tree + '/wishes', s.json('POST', { message: 'A fresh start', from: 'Sam' }, 'sam')); assert.equal(r.status, 403);

    r = await del(tree + '/wishes/' + theirs, 'owner-5'); assert.equal(r.status, 200);
    assert.equal(fs.existsSync(s.mediaPath('video', code, theirs)), false);
    let view = await s.req(tree, s.get('owner-5')).then(x => x.json());
    assert.equal(view.wishes.length, 0);
    r = await s.req('/api/admin/reports', { headers: { 'x-admin-token': 'test-admin' } });
    assert.equal((await r.json()).reports.length, 0);

    assert.equal((await del(tree, 'stranger')).status, 403);
    assert.equal((await del(tree, '')).status, 403);
    r = await del(tree, 'owner-5'); assert.equal(r.status, 200);
    assert.equal((await s.req(tree)).status, 404);
    assert.equal((await s.req('/t/' + code)).status, 404);
    await s.stop();
  } catch (err) { await s.stop(); throw err; }
});

test('reports reach the admin console without exposing the reporter', async () => {
  const s = await startServer();
  try {
    let r = await s.req('/api/trees', s.json('POST', { name: 'Report tree', ownerToken: 'owner-6' }));
    const { code } = await r.json();
    const tree = '/api/trees/' + code;
    r = await s.req(tree + '/wishes', s.json('POST', { message: 'An unkind wish', from: 'Jo' }, 'jo'));
    const wishId = (await r.json()).wish.id;
    const report = tree + '/wishes/' + wishId + '/report';
    r = await s.req(report, s.json('POST', { reason: 'made-up' }, 'stranger')); assert.equal(r.status, 400);
    r = await s.req(report, s.json('POST', { reason: 'harassment', details: 'x'.repeat(500) }, 'stranger')); assert.equal(r.status, 201);
    r = await s.req(report, s.json('POST', { reason: 'spam' }, 'stranger')); assert.equal(r.status, 200); assert.equal((await r.json()).already, true);
    r = await s.req(report, s.json('POST', { reason: 'other', details: 'From a second device' }, 'another')); assert.equal(r.status, 201);
    r = await s.req(report, s.json('POST', { reason: 'harassment' }, 'jo')); assert.equal(r.status, 201);
    assert.equal((await s.req(tree + '/wishes/nosuch/report', s.json('POST', { reason: 'spam' }, 'stranger'))).status, 404);

    r = await s.req('/api/admin/reports'); assert.equal(r.status, 401);
    r = await s.req('/api/admin/reports', { headers: { 'x-admin-token': 'test-admin' } }); assert.equal(r.status, 200);
    const reports = (await r.json()).reports;
    assert.equal(reports.length, 3);
    const first = reports.find(x => x.details.startsWith('x'));
    assert.equal(first.details.length, 300); assert.equal(first.reason, 'harassment');
    assert.equal(first.treeName, 'Report tree'); assert.equal(first.message, 'An unkind wish'); assert.equal(first.from, 'Jo');
    r = await s.req('/api/admin/overview', { headers: { 'x-admin-token': 'test-admin' } });
    assert.equal((await r.json()).stats.reports, 3);
    await s.flush();
    const stored = JSON.stringify(JSON.parse(fs.readFileSync(path.join(s.dir, 'data', 'db.json'), 'utf8')).reports);
    // Reporters are stored only as a short hash, never as their device token.
    assert.doesNotMatch(stored, /"stranger"|"another"|"jo"/);

    r = await s.req('/api/admin/reports/' + first.id, { method: 'DELETE', headers: { 'x-admin-token': 'test-admin' } }); assert.equal(r.status, 200);
    r = await s.req('/api/admin/reports/' + first.id, { method: 'DELETE', headers: { 'x-admin-token': 'test-admin' } }); assert.equal(r.status, 404);
    r = await s.req('/api/admin/trees/' + code + '/wishes/' + wishId, { method: 'DELETE', headers: { 'x-admin-token': 'test-admin' } }); assert.equal(r.status, 200);
    r = await s.req('/api/admin/reports', { headers: { 'x-admin-token': 'test-admin' } });
    assert.equal((await r.json()).reports.length, 0);
    assert.equal((await s.req(tree + '/wishes/' + wishId, s.get('jo'))).status, 404);

    // Reports on a private tree need the passcode first.
    r = await s.req(tree + '/wishes', s.json('POST', { message: 'Behind the lock', from: 'Pat' }, 'pat')); assert.equal(r.status, 201);
    const hidden = (await r.json()).wish.id;
    r = await s.req(tree + '/settings', s.json('PATCH', { passcode: 'yule' }, 'owner-6')); assert.equal(r.status, 200);
    r = await s.req(tree + '/wishes/' + hidden + '/report', s.json('POST', { reason: 'spam' }, 'stranger')); assert.equal(r.status, 403);
    assert.equal((await r.json()).locked, true);
    await s.stop();
  } catch (err) { await s.stop(); throw err; }
});

test('owner exports never reveal a sealed wish', async () => {
  const s = await startServer();
  try {
    let r = await s.req('/api/trees', s.json('POST', { name: 'Keepsakes', owner: 'Alex', ownerToken: 'owner-7', openDate: s.future() }));
    const { code } = await r.json();
    const tree = '/api/trees/' + code;
    r = await s.req(tree + '/wishes', s.json('POST', { message: 'A sealed surprise', from: 'Sam', public: true }, 'sam')); assert.equal(r.status, 201);
    const wishId = (await r.json()).wish.id;
    r = await s.req(tree + '/wishes/' + wishId + '/voice', s.upload(Buffer.from('OggS00000000'), 'sam')); assert.equal(r.status, 200);
    r = await s.req(tree + '/wishes/' + wishId + '/transcript', s.json('PUT', { transcript: 'A spoken memory' }, 'sam')); assert.equal(r.status, 200);

    assert.equal((await s.req(tree + '/export')).status, 403);
    assert.equal((await s.req(tree + '/export', s.get('sam'))).status, 403);
    r = await s.req(tree + '/export', s.get('owner-7')); assert.equal(r.status, 200);
    assert.match(r.headers.get('content-disposition'), /wishbough-tree-/);
    let d = await r.json();
    assert.equal(d.tree.name, 'Keepsakes'); assert.equal(d.tree.opened, false);
    assert.equal(d.wishes.length, 1);
    assert.deepEqual(d.wishes[0], { id: wishId, from: 'Sam', anonymous: false, public: true, ornament: 'bauble-red', createdAt: d.wishes[0].createdAt, pending: false, sealed: true });
    assert.doesNotMatch(JSON.stringify(d), /sealed surprise|spoken memory/);

    r = await s.req('/api/admin/trees/' + code + '/open', { method: 'POST', headers: { 'x-admin-token': 'test-admin' } }); assert.equal(r.status, 200);
    r = await s.req(tree + '/wishes/' + wishId + '/response', s.json('PUT', { reaction: '❤️', message: 'Thank you!' }, 'owner-7')); assert.equal(r.status, 200);
    r = await s.req(tree + '/export', s.get('owner-7')); d = await r.json();
    assert.equal(d.tree.opened, true);
    assert.equal(d.wishes[0].sealed, false);
    assert.equal(d.wishes[0].message, 'A sealed surprise');
    assert.equal(d.wishes[0].transcript, 'A spoken memory');
    assert.equal(d.wishes[0].response.message, 'Thank you!');
    assert.deepEqual(d.wishes[0].attachments, { voice: true });
    await s.stop();
  } catch (err) { await s.stop(); throw err; }
});
