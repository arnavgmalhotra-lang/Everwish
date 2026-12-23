const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const app = express();
// Behind Render / Netlify the socket address is the platform proxy, so the
// client IP (used only to rate-limit wrong passcodes) comes from one trusted
// X-Forwarded-For hop.
app.set('trust proxy', 1);
const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const PUBLIC = path.join(__dirname, 'public');
const NO_STORE = { 'Cache-Control': 'no-store' };

/* ------------------------------- config ---------------------------------- */

// Opening day. SHOW_WISHES_EARLY=1 previews everything without waiting.
const OPEN_MONTH = 12; // December
const OPEN_DAY = 25;
const FORCE_OPEN = process.env.SHOW_WISHES_EARLY === '1';

function isOpenNow() {
  if (FORCE_OPEN) return true;
  const now = new Date();
  return now.getMonth() + 1 > OPEN_MONTH || (now.getMonth() + 1 === OPEN_MONTH && now.getDate() >= OPEN_DAY);
}

/* ---------------------------------- db ----------------------------------- */
// Free hosting: if Upstash Redis env vars exist (Vercel KV / Neon / Upstash
// directly) the shop uses serverless Redis; otherwise a local JSON file.
//   UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN
//   (or KV_REST_API_URL / KV_REST_API_TOKEN — the Vercel KV names)
const KV_URL = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || '';
const KV_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || '';
const USE_KV = !!(KV_URL && KV_TOKEN);

let db = { trees: {} };
let saveTimer = null;

async function kvCommand(cmd) {
  const res = await fetch(KV_URL, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + KV_TOKEN, 'Content-Type': 'application/json' },
    body: JSON.stringify(cmd)
  });
  if (!res.ok) throw new Error('kv ' + res.status);
  return res.json();
}

async function loadFromKV() {
  try {
    const r = await kvCommand(['GET', 'deco:db']);
    if (r && r.result) {
      const parsed = JSON.parse(r.result);
      if (parsed && parsed.trees) return parsed;
    }
  } catch (e) { console.error('KV load failed, starting fresh:', e.message); }
  return { trees: {} };
}

// Pending writes. On a normal server the 250 ms debounce is invisible; in a
// serverless function the process can be frozen the moment the response is
// sent, so on Netlify we await flushSaves() before replying (see flushSaves).
const pendingSaves = new Set();
let dirty = false;

function writeNow() {
  const payload = JSON.stringify(db);
  if (USE_KV) {
    const p = kvCommand(['SET', 'deco:db', payload])
      .catch(e => { console.error('KV save failed:', e.message); });
    pendingSaves.add(p);
    p.finally(() => pendingSaves.delete(p));
    return p;
  }
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(DB_FILE, payload);
  } catch (e) { console.error('save failed', e); }
  return Promise.resolve();
}

function save() {
  dirty = true;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => { dirty = false; writeNow(); }, 250);
}

// Called by the serverless wrapper right before the response goes out, so no
// write is ever lost to a frozen container.
async function flushSaves() {
  if (dirty) {
    dirty = false;
    clearTimeout(saveTimer);
    await writeNow();
  }
  if (pendingSaves.size) await Promise.all([...pendingSaves]);
}

const code10 = () => crypto.randomBytes(8).toString('base64url').slice(0, 10);
const code6 = () => crypto.randomBytes(5).toString('base64url').slice(0, 6);

/* ------------------------- owner-controlled settings ---------------------- */
// Every tree carries a `settings` object (migrate() guarantees the shape):
//   passcode  { salt, hash } | null   private tree — visitors need the passcode
//   paused    boolean                 no new wishes
//   maxWishes 0..500 (0 = unlimited)  contributor limit
//   hideNames boolean                 sender names masked for other visitors
//   hideCount boolean                 wish count hidden, tree off the leaderboard
//   approve   boolean                 new wishes wait for the owner's approval
const PASSCODE_MIN = 4, PASSCODE_MAX = 40, WISH_LIMIT_MAX = 500;
const DEFAULT_SETTINGS = { passcode: null, paused: false, maxWishes: 0, hideNames: false, hideCount: false, approve: false };
function normalizeSettings(raw) {
  const s = raw && typeof raw === 'object' ? raw : {};
  const p = s.passcode && typeof s.passcode === 'object' && typeof s.passcode.salt === 'string' && typeof s.passcode.hash === 'string'
    ? { salt: s.passcode.salt, hash: s.passcode.hash } : null;
  return {
    passcode: p,
    paused: s.paused === true,
    maxWishes: Number.isInteger(s.maxWishes) && s.maxWishes > 0 && s.maxWishes <= WISH_LIMIT_MAX ? s.maxWishes : 0,
    hideNames: s.hideNames === true,
    hideCount: s.hideCount === true,
    approve: s.approve === true
  };
}
const settingsOf = t => (t && t.settings && typeof t.settings === 'object' ? t.settings : DEFAULT_SETTINGS);
const isPending = w => w.approved === false;
const approvedCount = t => t.wishes.reduce((n, w) => n + (isPending(w) ? 0 : 1), 0);

function hashPasscode(passcode, salt) {
  return crypto.scryptSync(passcode, Buffer.from(salt, 'hex'), 32).toString('hex');
}
function makePasscode(passcode) {
  const salt = crypto.randomBytes(16).toString('hex');
  return { salt, hash: hashPasscode(passcode, salt) };
}
function passcodeMatches(passcode, stored) {
  if (!stored || typeof passcode !== 'string') return false;
  const given = Buffer.from(hashPasscode(passcode, stored.salt), 'hex');
  const want = Buffer.from(stored.hash, 'hex');
  return given.length === want.length && crypto.timingSafeEqual(given, want);
}
// A visitor's unlock token is derived from the stored passcode hash, so it can
// be checked without keeping the passcode and stops working the moment the
// owner changes it. The token is never the passcode itself.
function accessTokenFor(tree) {
  const stored = settingsOf(tree).passcode;
  if (!stored) return '';
  return crypto.createHmac('sha256', Buffer.from(stored.hash, 'hex')).update('wishbough-access:' + tree.code).digest('hex').slice(0, 32);
}
function accessTokenOf(req) {
  return String(req.get('x-tree-access') || req.query.access || '').slice(0, 64);
}
function accessTokenValid(tree, token) {
  const want = accessTokenFor(tree);
  if (!want || typeof token !== 'string' || token.length !== want.length) return false;
  return crypto.timingSafeEqual(Buffer.from(token), Buffer.from(want));
}

function publicTree(t, isOwner) {
  const s = settingsOf(t);
  const hideCount = !!s.hideCount && !isOwner;
  return {
    code: t.code, name: t.name, style: t.style, topper: t.topper,
    owner: t.owner, note: t.note || '',
    wishCount: hideCount ? null : approvedCount(t),
    createdAt: t.createdAt,
    openDate: t.openDate, scheduledOpening: !!t.scheduledOpening, occasion: t.occasion || 'christmas',
    scene: SCENES.includes(t.scene) ? t.scene : 'classic', pet: PETS.includes(t.pet) ? t.pet : 'none',
    private: !!s.passcode, paused: !!s.paused, full: s.maxWishes > 0 && t.wishes.length >= s.maxWishes,
    hideNames: !!s.hideNames, hideCount: !!s.hideCount
  };
}
// A wish waiting for approval is visible only to its sender and the tree owner.
function wishVisible(w, viewerToken, tree) {
  if (!isPending(w)) return true;
  return !!viewerToken && (viewerToken === w.senderToken || isTreeOwner(tree, viewerToken));
}
function publicWish(w, viewerToken, tree) {
  const isWriter = !!viewerToken && viewerToken === w.senderToken;
  const isOwner = isTreeOwner(tree, viewerToken);
  const opened = treeGloballyOpen(tree);
  const pending = isPending(w);
  const visitorsCanRead = w.public && opened && !pending;
  // The owner must be able to read a wish that is waiting for their approval.
  const readable = isWriter || (isOwner && (!tree.scheduledOpening || opened || pending)) || visitorsCanRead;
  const hideName = w.anonymous || (settingsOf(tree).hideNames && !isOwner && !isWriter);
  const out = {
    id: w.id, from: hideName ? 'Anonymous' : w.from,
    ornament: w.ornament, createdAt: w.createdAt,
    opened: readable,
    preview: isWriter ? w.message.slice(0, 90) : null,
    readOnly: readable && !isWriter
  };
  if (pending) out.pending = true;
  return out;
}
// Trees created before owner tokens existed have no ownerToken — never call
// .replace() on undefined. This normaliser makes every comparison null-safe.
const normTok = t => String(t == null ? '' : t).replace(/^owner:/, '');

function isTreeOwner(tree, token) {
  return !!tree && !!token && normTok(tree.ownerToken) !== '' && normTok(token) === normTok(tree.ownerToken);
}
function tokenOf(req) {
  return String(req.get('x-deco-token') || req.query.token || '').slice(0, 64);
}
// The owner always gets in; a private tree additionally needs the unlock token.
function hasTreeAccess(tree, req) {
  if (isTreeOwner(tree, tokenOf(req))) return true;
  if (!settingsOf(tree).passcode) return true;
  return accessTokenValid(tree, accessTokenOf(req));
}
function denyLocked(res) {
  return res.status(403).json({ error: 'This tree is private. Enter its passcode to visit.', locked: true });
}
const clean = (s, max) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, max);
const STYLES = ['forest', 'ice', 'rose', 'midnight', 'candy', 'snow', 'gold', 'noel'];
const TOPPERS = ['star', 'northstar', 'bell', 'bow', 'crown', 'snowflake'];
const SCENES = ['classic', 'starry', 'hearth', 'snowglobe', 'aurora', 'moonlight'];
const PETS = ['none', 'cat', 'dog', 'owl', 'reindeer'];
const ORNAMENTS = ['bauble-red', 'bauble-blue', 'bell', 'candy-cane', 'snowflake', 'gingerbread',
  'snowman', 'santa', 'reindeer', 'penguin', 'stocking', 'gift', 'envelope', 'mittens',
  'bow', 'holly', 'pinecone', 'house', 'cocoa', 'horse'];

/* --------------------------------- api ---------------------------------- */

// Self-host the hand-tracking runtime and model installed by npm.
app.use('/vendor/mediapipe/hands', express.static(path.join(__dirname, 'node_modules/@mediapipe/hands'), { index: false, fallthrough: false }));
app.use(express.json({ limit: '64kb' }));
// `extensions: ['html']` would let /admin resolve to admin.html *before* the
// token gate below ever runs, making the gate dead code. Block the gated page
// from static resolution and let the route handler own it.
app.use((req, res, next) => {
  // /admin  -> gated by requireAdmin-style route below
  // /create -> the onboarding wizard (create.html is the old long form)
  if (/^\/(admin|admin\.html|create|new-tree)(\/|$)/i.test(req.path)) return next();
  express.static(PUBLIC, { index: false, extensions: ['html'] })(req, res, next);
});

app.get('/api/health', (req, res) => res.json({ ok: true, storage: USE_KV ? 'upstash' : 'file', open: isOpenNow() }));

app.get('/sitemap.xml', (req, res) => {
  const base = SITE;
  const pages = ['/', '/create', '/top', '/advent', '/wishlist', '/santa', '/gesture', '/gifts', '/feedback'];
  const rows = pages.map(function (p) { return '  <url><loc>' + base + p + '</loc></url>'; }).join('\n');
  res.set('Content-Type', 'application/xml');
  res.send('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + rows + '\n</urlset>');
});

// Scheduled trees open at midnight UTC on their selected calendar date.
// Older trees keep the original Christmas and early-open behavior.
const OCCASIONS = ['christmas', 'birthday', 'anniversary', 'graduation', 'friendship', 'other'];
function validOpeningDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = Date.parse(value + 'T00:00:00Z');
  if (!Number.isFinite(time) || new Date(time).toISOString().slice(0, 10) !== value) return false;
  const today = new Date().toISOString().slice(0, 10);
  const max = new Date(); max.setUTCFullYear(max.getUTCFullYear() + 10);
  return value >= today && time <= max.getTime();
}
function openingLabel(tree) {
  if (!tree || !tree.scheduledOpening) return 'Dec 25';
  return new Date(tree.openDate + 'T00:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }) + ' (UTC)';
}

app.post('/api/trees', (req, res) => {
  const b = req.body || {};
  const name = clean(b.name, 40);
  if (!name) return res.status(400).json({ error: 'Give your tree a name.' });
  if (b.openDate != null && !validOpeningDate(b.openDate)) return res.status(400).json({ error: 'Choose a valid opening date from today through the next 10 years (UTC).' });
  if (b.occasion != null && !OCCASIONS.includes(b.occasion)) return res.status(400).json({ error: 'Choose a valid occasion.' });
  if (b.scene != null && !SCENES.includes(b.scene)) return res.status(400).json({ error: 'Choose a valid background.' });
  if (b.pet != null && !PETS.includes(b.pet)) return res.status(400).json({ error: 'Choose a valid tree companion.' });
  let code = code10();
  while (db.trees[code]) code = code10();
  const rawTok = String(b.ownerToken || req.get('x-deco-token') || '').replace(/^owner:/, '').slice(0, 64);
  const ownerToken = 'owner:' + rawTok;
  const tree = {
    code, ownerToken, name,
    style: STYLES.includes(b.style) ? b.style : 'forest',
    topper: TOPPERS.includes(b.topper) ? b.topper : 'star',
    owner: clean(b.owner, 24) || 'Tree owner',
    note: clean(b.note, 140),
    scene: b.scene || 'classic', pet: b.pet || 'none',
    createdAt: Date.now(),
    openDate: b.openDate || '2026-12-25',
    scheduledOpening: b.openDate != null,
    occasion: b.occasion || 'christmas',
    settings: normalizeSettings(null),
    wishes: []
  };
  db.trees[code] = tree;
  save();
  res.status(201).json({ code, tree: publicTree(tree, true) });
});

// What a viewer may see: every approved wish, plus their own wish and (for the
// owner) anything waiting for approval.
function visibleWishes(t, tok) {
  return t.wishes.filter(w => wishVisible(w, tok, t)).map(w => publicWish(w, tok, t));
}

app.get('/api/trees/:code', (req, res) => {
  const t = db.trees[req.params.code];
  if (!t) return res.status(404).json({ error: 'Tree not found' });
  if (!hasTreeAccess(t, req)) return denyLocked(res);
  const tok = tokenOf(req);
  const isOwner = isTreeOwner(t, tok);
  const tree = publicTree(t, isOwner);
  tree.isOwner = isOwner;
  // Owner-only extras: what is waiting for approval and the full settings.
  if (isOwner) { tree.pendingCount = t.wishes.filter(isPending).length; tree.settings = ownerSettings(t); }
  res.set(NO_STORE).json({ tree, wishes: visibleWishes(t, tok), open: treeGloballyOpen(t), openDate: t.scheduledOpening ? t.openDate : `${OPEN_DAY} Dec` });
});

app.patch('/api/trees/:code', (req, res) => {
  const t = db.trees[req.params.code];
  if (!t) return res.status(404).json({ error: 'Tree not found' });
  const b = req.body || {};
  const owner = normTok(t.ownerToken);
  const requester = normTok(tokenOf(req));
  if ((owner && owner !== requester) || (!owner && (b.scene != null || b.pet != null || b.note != null))) {
    return res.status(403).json({ error: 'Only the tree owner can change these settings on their creating device.' });
  }
  if (b.scene != null && !SCENES.includes(b.scene)) return res.status(400).json({ error: 'Choose a valid background.' });
  if (b.pet != null && !PETS.includes(b.pet)) return res.status(400).json({ error: 'Choose a valid tree companion.' });
  if (b.scene != null) t.scene = b.scene;
  if (b.pet != null) t.pet = b.pet;
  if (b.note != null) t.note = clean(b.note, 140);
  if (b.name != null) {
    const n = clean(b.name, 40);
    if (n) t.name = n;
  }
  if (STYLES.includes(b.style)) t.style = b.style;
  if (TOPPERS.includes(b.topper)) t.topper = b.topper;
  save();
  res.json({ tree: publicTree(t, true) });
});

// Owner-only: privacy, contribution and visibility settings.
//   passcode: string (set/change), '' or null (remove), omitted (keep)
//   paused / hideNames / hideCount / approve: boolean
//   maxWishes: integer 0..500 (0 = unlimited)
function ownerSettings(t) {
  const s = settingsOf(t);
  return {
    private: !!s.passcode, paused: !!s.paused, maxWishes: s.maxWishes,
    hideNames: !!s.hideNames, hideCount: !!s.hideCount, approve: !!s.approve,
    pendingCount: t.wishes.filter(isPending).length
  };
}
app.patch('/api/trees/:code/settings', (req, res) => {
  const t = db.trees[req.params.code];
  if (!t) return res.status(404).json({ error: 'Tree not found' });
  if (!isTreeOwner(t, tokenOf(req))) return res.status(403).json({ error: 'Only the tree owner can change these settings on their creating device.' });
  const b = req.body || {};
  const next = Object.assign({}, settingsOf(t));
  if (b.passcode !== undefined) {
    if (b.passcode === null || b.passcode === '') next.passcode = null;
    else if (typeof b.passcode === 'string') {
      const passcode = b.passcode.trim();
      if (passcode.length < PASSCODE_MIN || passcode.length > PASSCODE_MAX) {
        return res.status(400).json({ error: `Choose a passcode of ${PASSCODE_MIN} to ${PASSCODE_MAX} characters.` });
      }
      next.passcode = makePasscode(passcode);
    } else return res.status(400).json({ error: 'The passcode must be text.' });
  }
  for (const key of ['paused', 'hideNames', 'hideCount', 'approve']) {
    if (b[key] === undefined) continue;
    if (typeof b[key] !== 'boolean') return res.status(400).json({ error: `The "${key}" setting must be true or false.` });
    next[key] = b[key];
  }
  if (b.maxWishes !== undefined) {
    if (!Number.isInteger(b.maxWishes) || b.maxWishes < 0 || b.maxWishes > WISH_LIMIT_MAX) {
      return res.status(400).json({ error: `The wish limit must be a whole number from 0 to ${WISH_LIMIT_MAX}.` });
    }
    next.maxWishes = b.maxWishes;
  }
  t.settings = normalizeSettings(next);
  save();
  res.set(NO_STORE).json({ tree: publicTree(t, true), settings: ownerSettings(t) });
});

// Private trees: trade the passcode for a derived access token. Wrong guesses
// are rate-limited per client and per tree so a short passcode cannot be
// brute-forced through the link.
const UNLOCK_WINDOW_MS = 10 * 60 * 1000;
const UNLOCK_MAX_PER_CLIENT = 8;
const UNLOCK_MAX_PER_TREE = 60;
const unlockFailures = new Map();
function recentFailures(key, now) {
  const list = (unlockFailures.get(key) || []).filter(ts => now - ts < UNLOCK_WINDOW_MS);
  if (list.length) unlockFailures.set(key, list); else unlockFailures.delete(key);
  return list.length;
}
function noteFailure(key, now) {
  const list = unlockFailures.get(key) || [];
  list.push(now);
  unlockFailures.set(key, list);
  if (unlockFailures.size > 5000) unlockFailures.clear();
}
app.post('/api/trees/:code/unlock', (req, res) => {
  const t = db.trees[req.params.code];
  if (!t) return res.status(404).json({ error: 'Tree not found' });
  const stored = settingsOf(t).passcode;
  if (!stored) return res.set(NO_STORE).json({ access: '', private: false });
  const clientKey = t.code + '|' + (req.ip || 'unknown'), treeKey = 'tree|' + t.code;
  const now = Date.now();
  if (recentFailures(clientKey, now) >= UNLOCK_MAX_PER_CLIENT || recentFailures(treeKey, now) >= UNLOCK_MAX_PER_TREE) {
    return res.status(429).json({ error: 'Too many wrong passcodes. Wait a few minutes and try again.' });
  }
  const passcode = req.body && typeof req.body.passcode === 'string' ? req.body.passcode.trim() : '';
  if (!passcodeMatches(passcode, stored)) {
    noteFailure(clientKey, now); noteFailure(treeKey, now);
    return res.status(403).json({ error: 'That passcode is not right. Check with the tree owner.', locked: true });
  }
  unlockFailures.delete(clientKey); unlockFailures.delete(treeKey);
  res.set(NO_STORE).json({ access: accessTokenFor(t), private: true });
});

app.post('/api/trees/:code/wishes', (req, res) => {
  const t = db.trees[req.params.code];
  if (!t) return res.status(404).json({ error: 'Tree not found' });
  if (!hasTreeAccess(t, req)) return denyLocked(res);
  const s = settingsOf(t);
  if (s.paused) return res.status(403).json({ error: 'This tree is paused — new wishes are closed.' });
  if (s.maxWishes > 0 && t.wishes.length >= s.maxWishes) return res.status(409).json({ error: 'This tree has reached its wish limit.' });
  const b = req.body || {};
  const message = String(b.message == null ? '' : b.message).trim().slice(0, 500);
  if (!message) return res.status(400).json({ error: 'Write a wish first.' });
  const senderToken = String(b.senderToken || tokenOf(req) || '').slice(0, 64);
  if (!senderToken) return res.status(400).json({ error: 'Missing sender token.' });
  if (t.wishes.some(w => w.senderToken === senderToken)) {
    return res.status(409).json({ error: 'You already hung a wish on this tree.' });
  }
  const w = {
    id: code6(),
    from: b.anonymous ? '' : (clean(b.from, 24) || 'A friend'),
    anonymous: !!b.anonymous,
    ornament: ORNAMENTS.includes(b.ornament) ? b.ornament : 'bauble-red',
    message,
    createdAt: Date.now(),
    senderToken,
    public: !!b.public,
    approved: !s.approve
  };
  t.wishes.push(w);
  save();
  res.status(201).json({ wish: { id: w.id, ornament: w.ornament, pending: !w.approved } });
});

// Attachments live separately from the tree database and are never static.
const PHOTO_LIMIT = 1024 * 1024;
const VOICE_LIMIT = 2 * 1024 * 1024;
const VIDEO_LIMIT = 3 * 1024 * 1024;
const mediaDir = kind => path.join(DATA_DIR, ({ photo: 'wish-photos', voice: 'wish-voices', video: 'wish-videos' })[kind]);
const mediaKey = (kind, code, id) => 'wishbough:' + kind + ':' + code + ':' + id;
function mediaFile(kind, code, id) {
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(code) || !/^[A-Za-z0-9_-]{1,64}$/.test(id)) throw new Error('Invalid attachment identifier');
  return path.join(mediaDir(kind), code + '_' + id + '.json');
}
async function mediaStore(kind, code, id, value) {
  if (USE_KV) {
    const key = mediaKey(kind, code, id);
    const r = await kvCommand(value ? ['SET', key, JSON.stringify(value)] : ['DEL', key]);
    if (r.error) throw new Error('Attachment storage failed');
    return;
  }
  const filename = mediaFile(kind, code, id);
  if (!value) { await fs.promises.rm(filename, { force: true }); return; }
  await fs.promises.mkdir(mediaDir(kind), { recursive: true });
  const temp = filename + '.' + crypto.randomBytes(8).toString('hex') + '.tmp';
  try {
    await fs.promises.writeFile(temp, JSON.stringify(value), { mode: 0o600 });
    await fs.promises.rename(temp, filename);
  } finally { await fs.promises.rm(temp, { force: true }); }
}
async function readMedia(kind, code, id) {
  if (USE_KV) {
    const r = await kvCommand(['GET', mediaKey(kind, code, id)]);
    if (r.error) throw new Error('Attachment storage failed');
    return r.result ? JSON.parse(r.result) : null;
  }
  try { return JSON.parse(await fs.promises.readFile(mediaFile(kind, code, id), 'utf8')); }
  catch (e) { if (e.code === 'ENOENT') return null; throw e; }
}
const photoStore = (code, id, value) => mediaStore('photo', code, id, value);
const readPhoto = (code, id) => readMedia('photo', code, id);
const MEDIA_KINDS = ['photo', 'voice', 'video'];
async function deleteWishMedia(tree, wish) {
  if (USE_KV) {
    const r = await kvCommand(['DEL', ...MEDIA_KINDS.map(kind => mediaKey(kind, tree.code, wish.id))]);
    if (r.error) throw new Error('Attachment cleanup failed');
    return;
  }
  for (const kind of MEDIA_KINDS) await mediaStore(kind, tree.code, wish.id, null);
}
async function deleteTreePhotos(tree) {
  if (USE_KV) {
    const keys = tree.wishes.flatMap(w => MEDIA_KINDS.map(kind => mediaKey(kind, tree.code, w.id)));
    for (let i = 0; i < keys.length; i += 100) {
      const r = await kvCommand(['DEL', ...keys.slice(i, i + 100)]);
      if (r.error) throw new Error('Attachment cleanup failed');
    }
  } else {
    for (const w of tree.wishes) for (const kind of MEDIA_KINDS) await mediaStore(kind, tree.code, w.id, null);
  }
}
function photoType(data) {
  if (!Buffer.isBuffer(data)) return null;
  if (data.length >= 8 && data.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) return 'image/png';
  if (data.length >= 3 && data[0] === 255 && data[1] === 216 && data[2] === 255) return 'image/jpeg';
  if (data.length >= 12 && data.toString('ascii', 0, 4) === 'RIFF' && data.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}
function voiceType(data) {
  if (!Buffer.isBuffer(data) || data.length < 12) return null;
  if (data.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]))) return 'audio/webm';
  if (data.toString('ascii', 0, 4) === 'OggS') return 'audio/ogg';
  if (data.toString('ascii', 0, 4) === 'RIFF' && data.toString('ascii', 8, 12) === 'WAVE') return 'audio/wav';
  if (data.toString('ascii', 4, 8) === 'ftyp') return 'audio/mp4';
  if (data.toString('ascii', 0, 3) === 'ID3' || (data[0] === 255 && (data[1] & 0xe0) === 0xe0)) return 'audio/mpeg';
  return null;
}
// Check the container signature only; codecs and video streams are not validated.
function videoType(data) {
  if (!Buffer.isBuffer(data) || data.length < 12) return null;
  if (data.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]))) return 'video/webm';
  if (data.toString('ascii', 4, 8) === 'ftyp') return 'video/mp4';
  return null;
}
const asyncRoute = fn => (req, res, next) => Promise.resolve(fn(req, res)).catch(next);
function photoWish(req, res, next) {
  const tree = db.trees[req.params.code];
  if (!tree) return res.status(404).json({ error: 'Tree not found.' });
  if (!hasTreeAccess(tree, req)) return denyLocked(res);
  const wish = tree.wishes.find(w => w.id === req.params.wid);
  if (!wish) return res.status(404).json({ error: 'Wish not found.' });
  req.photoTree = tree; req.photoWish = wish;
  next();
}
function canReadWish(tree, wish, token) {
  const writer = !!token && token === wish.senderToken;
  const owner = isTreeOwner(tree, token);
  const opened = treeGloballyOpen(tree);
  return writer || (owner && (!tree.scheduledOpening || opened || isPending(wish))) || (wish.public && opened && !isPending(wish));
}
function photoWriter(req, res, next) {
  const token = tokenOf(req);
  if (!token || token !== req.photoWish.senderToken) return res.status(403).json({ error: 'Only the wish sender can change its attachments.' });
  next();
}
app.get('/api/trees/:code/wishes/:wid/photo', photoWish, asyncRoute(async (req, res) => {
  if (!canReadWish(req.photoTree, req.photoWish, tokenOf(req))) return res.status(403).json({ error: 'This wish photo is private or still sealed.' });
  const photo = await readPhoto(req.params.code, req.params.wid);
  if (!photo) return res.status(404).json({ error: 'No photo attached.' });
  res.set({ 'Content-Type': photo.type, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff', 'Content-Disposition': 'inline' });
  res.send(Buffer.from(photo.data, 'base64'));
}));
app.put('/api/trees/:code/wishes/:wid/photo', photoWish, photoWriter, express.raw({ type: 'application/octet-stream', limit: PHOTO_LIMIT }), asyncRoute(async (req, res) => {
  if (!USE_KV && (process.env.RENDER || process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME)) return res.status(503).json({ error: 'Photo uploads need Upstash configured so they survive restarts.' });
  const type = photoType(req.body);
  if (!type) return res.status(400).json({ error: 'Choose a JPEG, PNG, or WebP photo.' });
  await photoStore(req.params.code, req.params.wid, { type, data: req.body.toString('base64') });
  if (db.trees[req.params.code] !== req.photoTree || !req.photoTree.wishes.includes(req.photoWish)) {
    await photoStore(req.params.code, req.params.wid, null);
    return res.status(404).json({ error: 'This tree was deleted.' });
  }
  res.set(NO_STORE).json({ ok: true });
}));
app.delete('/api/trees/:code/wishes/:wid/photo', photoWish, photoWriter, asyncRoute(async (req, res) => {
  await photoStore(req.params.code, req.params.wid, null);
  res.set(NO_STORE).json({ ok: true });
}));

app.get('/api/trees/:code/wishes/:wid/voice', photoWish, asyncRoute(async (req, res) => {
  if (!canReadWish(req.photoTree, req.photoWish, tokenOf(req))) return res.status(403).json({ error: 'This voice wish is private or still sealed.' });
  const voice = await readMedia('voice', req.params.code, req.params.wid);
  if (!voice) return res.status(404).json({ error: 'No voice wish attached.' });
  res.set({ 'Content-Type': voice.type, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff', 'Content-Disposition': 'inline' });
  res.send(Buffer.from(voice.data, 'base64'));
}));
app.put('/api/trees/:code/wishes/:wid/voice', photoWish, photoWriter, express.raw({ type: 'application/octet-stream', limit: VOICE_LIMIT }), asyncRoute(async (req, res) => {
  if (!USE_KV && (process.env.RENDER || process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME)) return res.status(503).json({ error: 'Voice uploads need Upstash configured so they survive restarts.' });
  const type = voiceType(req.body);
  if (!type) return res.status(400).json({ error: 'Choose a supported audio file: WebM, Ogg, MP3, M4A, or WAV.' });
  await mediaStore('voice', req.params.code, req.params.wid, { type, data: req.body.toString('base64') });
  if (db.trees[req.params.code] !== req.photoTree || !req.photoTree.wishes.includes(req.photoWish)) {
    await mediaStore('voice', req.params.code, req.params.wid, null);
    return res.status(404).json({ error: 'This tree was deleted.' });
  }
  res.set(NO_STORE).json({ ok: true });
}));
app.delete('/api/trees/:code/wishes/:wid/voice', photoWish, photoWriter, asyncRoute(async (req, res) => {
  await mediaStore('voice', req.params.code, req.params.wid, null);
  res.set(NO_STORE).json({ ok: true });
}));

app.get('/api/trees/:code/wishes/:wid/video', photoWish, asyncRoute(async (req, res) => {
  if (!canReadWish(req.photoTree, req.photoWish, tokenOf(req))) return res.status(403).json({ error: 'This video wish is private or still sealed.' });
  const video = await readMedia('video', req.params.code, req.params.wid);
  if (!video) return res.status(404).json({ error: 'No video wish attached.' });
  res.set({ 'Content-Type': video.type, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff', 'Content-Disposition': 'inline' });
  res.send(Buffer.from(video.data, 'base64'));
}));
app.put('/api/trees/:code/wishes/:wid/video', photoWish, photoWriter, express.raw({ type: 'application/octet-stream', limit: VIDEO_LIMIT }), asyncRoute(async (req, res) => {
  if (!USE_KV && (process.env.RENDER || process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME)) return res.status(503).json({ error: 'Video uploads need Upstash configured so they survive restarts.' });
  const type = videoType(req.body);
  if (!type) return res.status(400).json({ error: 'Choose an MP4 or WebM video file.' });
  await mediaStore('video', req.params.code, req.params.wid, { type, data: req.body.toString('base64') });
  if (db.trees[req.params.code] !== req.photoTree || !req.photoTree.wishes.includes(req.photoWish)) {
    await mediaStore('video', req.params.code, req.params.wid, null);
    return res.status(404).json({ error: 'This tree was deleted.' });
  }
  res.set(NO_STORE).json({ ok: true });
}));
app.delete('/api/trees/:code/wishes/:wid/video', photoWish, photoWriter, asyncRoute(async (req, res) => {
  await mediaStore('video', req.params.code, req.params.wid, null);
  res.set(NO_STORE).json({ ok: true });
}));

app.get('/api/trees/:code/wishes/:wid', asyncRoute(async (req, res) => {
  const t = db.trees[req.params.code];
  if (!t) return res.status(404).json({ error: 'Tree not found' });
  if (!hasTreeAccess(t, req)) return denyLocked(res);
  const w = t.wishes.find(x => x.id === req.params.wid);
  if (!w) return res.status(404).json({ error: 'Wish not found' });
  const tok = tokenOf(req);
  if (!wishVisible(w, tok, t)) return res.status(404).json({ error: 'Wish not found' });
  const isWriter = !!tok && tok === w.senderToken;
  const isOwner = isTreeOwner(t, tok);
  const opened = treeGloballyOpen(t);
  const pending = isPending(w);
  const visitorsCanRead = w.public && opened && !pending;
  const ownerCanRead = isOwner && (!t.scheduledOpening || opened || pending);
  const shownFrom = w.anonymous || (settingsOf(t).hideNames && !isOwner && !isWriter) ? 'Anonymous' : w.from;
  if (!isWriter && !ownerCanRead && !visitorsCanRead) {
    return res.status(403).json({
      error: opened ? 'This wish is private.' : 'This wish is still sealed.',
      sealed: !opened,
      opensOn: openingLabel(t),
      from: shownFrom
    });
  }
  const wish = {
    id: w.id, from: shownFrom,
    ornament: w.ornament, message: w.message,
    createdAt: w.createdAt, opened: true, transcript: typeof w.transcript === 'string' ? w.transcript : '',
    pending
  };
  // A reply is private even when the original wish was made public.
  if (isWriter || isOwner) {
    wish.response = w.response || null;
    wish.canRespond = isOwner && opened && !pending;
  }
  wish.canDelete = isWriter || isOwner;
  wish.canApprove = isOwner && pending;
  wish.canReport = !isWriter && !pending;
  wish.canManagePhoto = isWriter;
  wish.canManageVoice = isWriter;
  wish.canManageVideo = isWriter;
  try { wish.hasVideo = !!(await readMedia('video', t.code, w.id)); }
  catch (err) { wish.videoUnavailable = true; console.error('Video lookup failed:', err.message); }
  try { wish.hasVoice = !!(await readMedia('voice', t.code, w.id)); }
  catch (err) { wish.voiceUnavailable = true; console.error('Voice lookup failed:', err.message); }
  try { wish.hasPhoto = !!(await readPhoto(t.code, w.id)); }
  catch (err) { wish.photoUnavailable = true; console.error('Photo lookup failed:', err.message); }
  res.set(NO_STORE).json({ wish });
}));

// Optional manually written accessibility transcript shares the wish's privacy.
app.put('/api/trees/:code/wishes/:wid/transcript', photoWish, photoWriter, (req, res) => {
  const text = req.body && req.body.transcript;
  if (typeof text !== 'string' || text.length > 2000) return res.status(400).json({ error: 'Transcript must be text of at most 2000 characters.' });
  const transcript = text.trim();
  if (transcript) req.photoWish.transcript = transcript;
  else delete req.photoWish.transcript;
  save();
  res.set(NO_STORE).json({ transcript });
});

const WISH_REACTIONS = ['', '❤️', '💛', '✨', '😊', '🥹'];
app.put('/api/trees/:code/wishes/:wid/response', (req, res) => {
  const t = db.trees[req.params.code];
  if (!t) return res.status(404).json({ error: 'Tree not found' });
  const w = t.wishes.find(x => x.id === req.params.wid);
  if (!w) return res.status(404).json({ error: 'Wish not found' });
  if (!isTreeOwner(t, tokenOf(req))) return res.status(403).json({ error: 'Only the tree owner can reply.' });
  if (!treeGloballyOpen(t)) return res.status(403).json({ error: 'You can reply once the tree has opened.' });
  if (isPending(w)) return res.status(409).json({ error: 'Approve this wish before replying to it.' });
  const body = req.body || {};
  if (typeof body.message !== 'string' || typeof body.reaction !== 'string' || !WISH_REACTIONS.includes(body.reaction) || body.message.length > 280) {
    return res.status(400).json({ error: 'Choose a valid reaction and a reply of up to 280 characters.' });
  }
  const message = body.message.trim();
  if (!message && !body.reaction) delete w.response;
  else w.response = { message, reaction: body.reaction, updatedAt: Date.now() };
  save();
  res.set(NO_STORE).json({ response: w.response || null });
});

/* ---------------------- moderation, deletion, reports ---------------------- */

// Owner: put a wish that was waiting for approval onto the tree.
app.post('/api/trees/:code/wishes/:wid/approve', (req, res) => {
  const t = db.trees[req.params.code];
  if (!t) return res.status(404).json({ error: 'Tree not found' });
  if (!isTreeOwner(t, tokenOf(req))) return res.status(403).json({ error: 'Only the tree owner can approve wishes.' });
  const w = t.wishes.find(x => x.id === req.params.wid);
  if (!w) return res.status(404).json({ error: 'Wish not found' });
  w.approved = true;
  save();
  res.set(NO_STORE).json({ ok: true, wish: { id: w.id, pending: false } });
});

function dropReports(treeCode, wishId) {
  if (!Array.isArray(db.reports) || !db.reports.length) return;
  db.reports = db.reports.filter(r => !(r.treeCode === treeCode && (wishId == null || r.wishId === wishId)));
}
async function removeWish(t, w) {
  await deleteWishMedia(t, w);
  const i = t.wishes.indexOf(w);
  if (i >= 0) t.wishes.splice(i, 1);
  dropReports(t.code, w.id);
  save();
}

// The tree owner may remove any wish; a sender may always withdraw their own,
// even if the tree has since been locked with a passcode.
app.delete('/api/trees/:code/wishes/:wid', asyncRoute(async (req, res) => {
  const t = db.trees[req.params.code];
  if (!t) return res.status(404).json({ error: 'Tree not found' });
  const w = t.wishes.find(x => x.id === req.params.wid);
  if (!w) return res.status(404).json({ error: 'Wish not found' });
  const tok = tokenOf(req);
  if (!isTreeOwner(t, tok) && !(tok && tok === w.senderToken)) {
    return res.status(403).json({ error: 'Only the tree owner or the person who sent this wish can delete it.' });
  }
  await removeWish(t, w);
  res.set(NO_STORE).json({ ok: true });
}));

// Owner self-service: delete the tree, its wishes, attachments and reports.
app.delete('/api/trees/:code', asyncRoute(async (req, res) => {
  const t = db.trees[req.params.code];
  if (!t) return res.status(404).json({ error: 'Tree not found' });
  if (!isTreeOwner(t, tokenOf(req))) return res.status(403).json({ error: 'Only the tree owner can delete this tree on their creating device.' });
  await deleteTreePhotos(t);
  delete db.trees[req.params.code];
  dropReports(t.code, null);
  save();
  res.set(NO_STORE).json({ ok: true });
}));

// Anyone who can see a wish may flag it for the site admin. Sealed wishes can
// be flagged too (for example for an unwelcome sender name).
const REPORT_REASONS = ['harassment', 'personal-info', 'spam', 'sexual', 'other'];
const REPORT_LIMIT = 2000;
app.post('/api/trees/:code/wishes/:wid/report', (req, res) => {
  const t = db.trees[req.params.code];
  if (!t) return res.status(404).json({ error: 'Tree not found' });
  if (!hasTreeAccess(t, req)) return denyLocked(res);
  const w = t.wishes.find(x => x.id === req.params.wid);
  if (!w || !wishVisible(w, tokenOf(req), t)) return res.status(404).json({ error: 'Wish not found' });
  const b = req.body || {};
  if (typeof b.reason !== 'string' || !REPORT_REASONS.includes(b.reason)) return res.status(400).json({ error: 'Choose a reason for the report.' });
  if (b.details != null && typeof b.details !== 'string') return res.status(400).json({ error: 'Report details must be text.' });
  const details = String(b.details || '').trim().slice(0, 300);
  const reporter = crypto.createHash('sha256').update(tokenOf(req) || 'no-token').digest('hex').slice(0, 16);
  if (!Array.isArray(db.reports)) db.reports = [];
  if (db.reports.some(r => r.treeCode === t.code && r.wishId === w.id && r.reporter === reporter)) {
    return res.set(NO_STORE).json({ ok: true, already: true });
  }
  db.reports.push({ id: code6(), treeCode: t.code, wishId: w.id, reason: b.reason, details, reporter, createdAt: Date.now() });
  if (db.reports.length > REPORT_LIMIT) db.reports.splice(0, db.reports.length - REPORT_LIMIT);
  save();
  res.status(201).set(NO_STORE).json({ ok: true });
});

// Owner data export. Sealed wishes are listed without their text so an export
// can never be used to peek before opening. Attachments are not included.
app.get('/api/trees/:code/export', asyncRoute(async (req, res) => {
  const t = db.trees[req.params.code];
  if (!t) return res.status(404).json({ error: 'Tree not found' });
  if (!isTreeOwner(t, tokenOf(req))) return res.status(403).json({ error: 'Only the tree owner can export this tree on their creating device.' });
  const s = settingsOf(t);
  const opened = treeGloballyOpen(t);
  const wishes = [];
  for (const w of t.wishes) {
    // A wish waiting for approval is readable by the owner, like on the tree.
    const ownerCanRead = !t.scheduledOpening || opened || isPending(w);
    const row = {
      id: w.id, from: w.anonymous ? 'Anonymous' : w.from, anonymous: !!w.anonymous, public: !!w.public,
      ornament: w.ornament, createdAt: w.createdAt, pending: isPending(w), sealed: !ownerCanRead
    };
    if (ownerCanRead) {
      row.message = w.message;
      if (typeof w.transcript === 'string' && w.transcript) row.transcript = w.transcript;
      if (w.response) row.response = w.response;
      const attachments = {};
      for (const kind of MEDIA_KINDS) {
        try { if (await readMedia(kind, t.code, w.id)) attachments[kind] = true; }
        catch (err) { attachments[kind + 'Unavailable'] = true; console.error('Export lookup failed:', err.message); }
      }
      row.attachments = attachments;
    }
    wishes.push(row);
  }
  const payload = {
    app: 'Wishbough', format: 1, exportedAt: new Date().toISOString(),
    note: 'Text only. Photos, voice and video attachments are not included; open each wish on the tree to download them.',
    tree: {
      code: t.code, name: t.name, owner: t.owner, note: t.note || '', occasion: t.occasion || 'christmas',
      openDate: t.openDate, scheduledOpening: !!t.scheduledOpening, opensOn: openingLabel(t), opened, createdAt: t.createdAt,
      settings: { private: !!s.passcode, paused: !!s.paused, maxWishes: s.maxWishes, hideNames: !!s.hideNames, hideCount: !!s.hideCount, approve: !!s.approve }
    },
    wishes
  };
  res.set({
    'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store',
    'Content-Disposition': 'attachment; filename="wishbough-tree-' + String(t.code).replace(/[^A-Za-z0-9_-]/g, '') + '.json"'
  });
  res.send(JSON.stringify(payload, null, 2));
}));

/* ------------------------------ santa ------------------------------ */
app.post('/api/santa', (req, res) => {
  const b = req.body || {};
  const giver = clean(b.giver, 30), receiver = clean(b.receiver, 30);
  if (!giver || !receiver) return res.status(400).json({ error: 'Missing giver or receiver.' });
  const code = code10();
  db.santa = db.santa || {};
  db.santa[code] = { giver, receiver, createdAt: Date.now() };
  save();
  res.status(201).json({ code });
});

app.get('/api/santa/:code', (req, res) => {
  const s = (db.santa || {})[req.params.code];
  if (!s) return res.status(404).json({ error: 'Secret Santa link not found.' });
  res.set(NO_STORE).json({ giver: s.giver, receiver: s.receiver });
});

/* ---------------------------- wish lists ---------------------------- */
app.post('/api/wishlists', (req, res) => {
  const b = req.body || {};
  const owner = clean(b.owner, 24) || 'A friend';
  const items = Array.isArray(b.items) ? b.items.slice(0, 20).map(it => ({
    name: clean(it.name, 60), note: clean(it.note, 80), price: clean(it.price, 16), claimed: false
  })).filter(it => it.name) : [];
  const code = code10();
  db.wishlists = db.wishlists || {};
  db.wishlists[code] = { code, owner, items, createdAt: Date.now() };
  save();
  res.status(201).json({ code });
});

app.get('/api/wishlists/:code', (req, res) => {
  const w = (db.wishlists || {})[req.params.code];
  if (!w) return res.status(404).json({ error: 'Wish list not found.' });
  res.set(NO_STORE).json({ owner: w.owner, items: w.items.map((it, i) => ({ i, name: it.name, note: it.note, price: it.price, claimed: it.claimed })) });
});

app.post('/api/wishlists/:code/claim', (req, res) => {
  const w = (db.wishlists || {})[req.params.code];
  if (!w) return res.status(404).json({ error: 'Wish list not found.' });
  const i = Number((req.body || {}).index);
  if (!(i >= 0 && i < w.items.length)) return res.status(400).json({ error: 'Bad index' });
  w.items[i].claimed = !w.items[i].claimed;
  save();
  res.json({ claimed: w.items[i].claimed });
});

/* ----------------------------- feedback ----------------------------- */
app.post('/api/feedback', (req, res) => {
  const b = req.body || {};
  const message = String(b.message || '').trim().slice(0, 1200);
  if (!message) return res.status(400).json({ error: 'Write a message first.' });
  db.feedback = db.feedback || [];
  db.feedback.push({
    id: code6(), name: clean(b.name, 30), email: clean(b.email, 80),
    kind: clean(b.kind, 20) || 'Idea', message, createdAt: Date.now()
  });
  save();
  res.status(201).json({ ok: true });
});

/* --------------------------- gift notes ----------------------------- */
app.post('/api/gifts', (req, res) => {
  const b = req.body || {};
  const to = clean(b.to, 24), from = clean(b.from, 24), note = String(b.note || '').trim().slice(0, 400);
  const gift = clean(b.gift, 20) || 'cozy';
  if (!to) return res.status(400).json({ error: 'Who is this gift for?' });
  const code = code10();
  db.gifts = db.gifts || {};
  db.gifts[code] = { to, from: from || 'Anonymous', note, gift, createdAt: Date.now() };
  save();
  res.status(201).json({ code });
});

app.get('/api/gifts/:code', (req, res) => {
  const g = (db.gifts || {})[req.params.code];
  if (!g) return res.status(404).json({ error: 'Gift not found.' });
  res.set(NO_STORE).json({ to: g.to, from: g.from, note: g.note, gift: g.gift });
});

/* --------------------------- wishlist & gift pages -------------------------- */
app.get(['/admin', '/admin.html'], (req, res) => {
  if (!ADMIN_TOKEN) {
    return res.status(503).send(
      '<!doctype html><meta name="robots" content="noindex"><title>Admin is switched off</title>' +
      '<body style="font:16px/1.6 system-ui;background:#0b1220;color:#e8eefc;padding:48px;max-width:640px;margin:auto">' +
      '<h1 style="font-size:22px">Admin is switched off</h1>' +
      '<p>No <code>ADMIN_TOKEN</code> environment variable is set, so there is nothing to unlock yet.</p>' +
      '<p>Add it in your host\'s dashboard (Render → your service → <b>Environment</b>), save, wait for the redeploy, then reload this page.</p>' +
      '<p><a href="/" style="color:#7dd3a0">← Back to the tree</a></p></body>'
    );
  }
  res.sendFile(path.join(PUBLIC, 'admin.html'));
});

app.get('/new-tree', (req, res) => res.sendFile(path.join(PUBLIC, 'wizard.html')));

app.get('/w/:code', (req, res) => res.sendFile(path.join(PUBLIC, 'wishlist-friend.html')));
app.get('/g/:code', (req, res) => res.sendFile(path.join(PUBLIC, 'gift.html')));

// The public leaderboard lists approved wishes only, and leaves out private
// trees and trees whose owner chose to hide the wish count.
app.get('/api/top', (req, res) => {
  const list = Object.values(db.trees)
    .filter(t => approvedCount(t) > 0 && !settingsOf(t).passcode && !settingsOf(t).hideCount)
    .sort((a, b) => approvedCount(b) - approvedCount(a))
    .slice(0, 50)
    .map((t, i) => ({ rank: i + 1, ...publicTree(t, false) }));
  res.set(NO_STORE).json({ trees: list });
});

// "When too many people decorate at once, we open the tree" — set the threshold
// in tree settings; once unique tokens pass it, wishes on that tree unlock.
const AUTO_OPEN_AT = Number(process.env.AUTO_OPEN_WISHES || 30);
app.post('/api/trees/:code/open', (req, res) => {
  const t = db.trees[req.params.code];
  if (!t) return res.status(404).json({ error: 'Tree not found' });
  if (t.scheduledOpening) return res.status(403).json({ error: 'Scheduled trees open on their selected date.' });
  t.autoOpen = true;
  save();
  res.json({ ok: true, open: true });
});

function treeGloballyOpen(t) {
  if (t.scheduledOpening) return FORCE_OPEN || !!t.autoOpen || Date.now() >= Date.parse(t.openDate + 'T00:00:00Z');
  if (isOpenNow() || t.autoOpen) return true;
  const unique = new Set(t.wishes.map(w => w.senderToken)).size;
  if (unique >= AUTO_OPEN_AT) { t.autoOpen = true; save(); return true; }
  return false;
}

app.get('/api/stats', (req, res) => {
  const trees = Object.values(db.trees);
  const wishes = trees.reduce((n, t) => n + t.wishes.length, 0);
  res.set(NO_STORE).json({ trees: trees.length, wishes });
});

/* --------------------------------- admin --------------------------------- */
// Protected by ADMIN_TOKEN. If it is not set, the admin page is disabled
// (returns 404) so a public deployment never leaks anyone's data.
const ADMIN_TOKEN = process.env.ADMIN_TOKEN || '';
function adminOK(req) {
  if (!ADMIN_TOKEN) return false;
  const given = String(req.get('x-admin-token') || req.query.token || '');
  if (given.length !== ADMIN_TOKEN.length) return false;
  return crypto.timingSafeEqual(Buffer.from(given), Buffer.from(ADMIN_TOKEN));
}
function requireAdmin(req, res, next) {
  if (adminOK(req)) return next();
  if (!ADMIN_TOKEN) return res.status(503).json({ error: 'Admin is switched off — set the ADMIN_TOKEN environment variable.' });
  res.status(401).json({ error: 'Admin token required.' });
}

// Music is kept separately from the tree database so uploads do not bloat backups
// or rewrite all tree data. On Render, Upstash is needed to survive deploys.
const MUSIC_FILE = path.join(DATA_DIR, 'music.json');
const MUSIC_LIMIT = 7 * 1024 * 1024;
async function readMusic() {
  if (USE_KV) {
    const result = await kvCommand(['GET', 'deco:music:track']);
    if (result.error) throw new Error(result.error);
    return result.result ? JSON.parse(result.result) : null;
  }
  try { return JSON.parse(await fs.promises.readFile(MUSIC_FILE, 'utf8')); }
  catch (e) { if (e.code === 'ENOENT') return null; throw e; }
}
async function writeMusic(track) {
  if (USE_KV) {
    const result = await kvCommand(track ? ['SET', 'deco:music:track', JSON.stringify(track)] : ['DEL', 'deco:music:track']);
    if (result.error) throw new Error(result.error);
  } else {
    await fs.promises.mkdir(DATA_DIR, { recursive: true });
    if (track) await fs.promises.writeFile(MUSIC_FILE, JSON.stringify(track));
    else await fs.promises.rm(MUSIC_FILE, { force: true });
  }
}
const musicInfo = track => track ? { custom: true, name: track.name, volume: track.volume, loop: track.loop, version: track.version } : { custom: false };
const musicRoute = fn => (req, res, next) => Promise.resolve(fn(req, res)).catch(next);
app.get('/api/music', musicRoute(async (req, res) => {
  const track = await readMusic();
  res.set(NO_STORE).json(musicInfo(track));
}));
app.get('/api/music/audio', musicRoute(async (req, res) => {
  const track = await readMusic();
  if (!track) return res.sendStatus(404);
  res.set({ 'Content-Type': 'audio/mpeg', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  res.send(Buffer.from(track.audio, 'base64'));
}));
app.get('/api/admin/music', requireAdmin, musicRoute(async (req, res) => {
  res.set(NO_STORE).json({ ...musicInfo(await readMusic()), storage: USE_KV ? 'upstash' : 'file' });
}));
app.put('/api/admin/music', requireAdmin, express.raw({ type: 'application/octet-stream', limit: MUSIC_LIMIT }), musicRoute(async (req, res) => {
  const audio = req.body;
  if (!Buffer.isBuffer(audio) || audio.length < 4 || !(audio.toString('ascii', 0, 3) === 'ID3' || (audio[0] === 0xff && (audio[1] & 0xe0) === 0xe0))) {
    return res.status(400).json({ error: 'Please select a valid MP3 file.' });
  }
  const old = await readMusic();
  const track = { audio: audio.toString('base64'), name: clean(decodeURIComponent((req.get('x-music-name') || 'Track.mp3').replace(/%(?![0-9a-f]{2})/gi, '%25')), 100), volume: old ? old.volume : 0.3, loop: old ? old.loop : true, version: crypto.randomBytes(8).toString('hex') };
  await writeMusic(track);
  res.json(musicInfo(track));
}));
app.patch('/api/admin/music', requireAdmin, musicRoute(async (req, res) => {
  const track = await readMusic();
  if (!track) return res.status(404).json({ error: 'Upload an MP3 first.' });
  const { volume, loop } = req.body || {};
  if (typeof volume !== 'number' || !Number.isFinite(volume) || volume < 0 || volume > 1 || typeof loop !== 'boolean') return res.status(400).json({ error: 'Invalid music settings.' });
  track.volume = volume; track.loop = loop;
  await writeMusic(track);
  res.json(musicInfo(track));
}));
app.delete('/api/admin/music', requireAdmin, musicRoute(async (req, res) => {
  await writeMusic(null);
  res.json({ custom: false });
}));

app.get('/api/admin/overview', requireAdmin, (req, res) => {
  const trees = Object.values(db.trees);
  const wishes = trees.reduce((n, t) => n + t.wishes.length, 0);
  const openTrees = trees.filter(t => treeGloballyOpen(t)).length;
  res.set(NO_STORE).json({
    stats: {
      trees: trees.length, wishes, feedback: (db.feedback || []).length,
      gifts: Object.keys(db.gifts || {}).length, santa: Object.keys(db.santa || {}).length,
      wishlists: Object.keys(db.wishlists || {}).length, openTrees,
      reports: (db.reports || []).length,
      storage: USE_KV ? 'upstash' : 'file', openNow: isOpenNow()
    },
    trees: trees
      .sort((a, b) => b.createdAt - a.createdAt)
      .map(t => {
        const s = settingsOf(t);
        return {
          code: t.code, name: t.name, owner: t.owner, style: t.style, topper: t.topper,
          wishes: t.wishes.length, pending: t.wishes.filter(isPending).length,
          createdAt: t.createdAt, autoOpen: !!t.autoOpen,
          hasOwner: !!t.ownerToken,
          private: !!s.passcode, paused: !!s.paused, moderated: !!s.approve
        };
      })
  });
});

app.get('/api/admin/full', requireAdmin, (req, res) => {
  res.set(NO_STORE).json(db);
});

app.get('/api/admin/feedback', requireAdmin, (req, res) => {
  res.set(NO_STORE).json({ feedback: (db.feedback || []).slice().reverse() });
});

app.get('/api/admin/trees/:code/wishes', requireAdmin, (req, res) => {
  const t = db.trees[req.params.code];
  if (!t) return res.status(404).json({ error: 'Tree not found' });
  res.set(NO_STORE).json({
    tree: publicTree(t, true),
    wishes: t.wishes.map(w => ({
      id: w.id, from: w.anonymous ? 'Anonymous' : w.from, anonymous: !!w.anonymous,
      public: !!w.public, pending: isPending(w), ornament: w.ornament, message: w.message, createdAt: w.createdAt
    }))
  });
});

// Wish reports from visitors, newest first.
app.get('/api/admin/reports', requireAdmin, (req, res) => {
  const reports = (db.reports || []).slice().reverse().map(r => {
    const t = db.trees[r.treeCode];
    const w = t && t.wishes.find(x => x.id === r.wishId);
    return {
      id: r.id, treeCode: r.treeCode, treeName: t ? t.name : '', treeExists: !!t,
      wishId: r.wishId, wishExists: !!w,
      from: w ? (w.anonymous ? 'Anonymous' : w.from) : '',
      message: w ? w.message : '',
      reason: r.reason, details: r.details || '', createdAt: r.createdAt
    };
  });
  res.set(NO_STORE).json({ reports });
});

app.delete('/api/admin/reports/:id', requireAdmin, (req, res) => {
  const reports = db.reports || [];
  const kept = reports.filter(r => r.id !== req.params.id);
  if (kept.length === reports.length) return res.status(404).json({ error: 'Report not found' });
  db.reports = kept;
  save();
  res.json({ ok: true });
});

app.delete('/api/admin/trees/:code/wishes/:wid', requireAdmin, asyncRoute(async (req, res) => {
  const t = db.trees[req.params.code];
  if (!t) return res.status(404).json({ error: 'Tree not found' });
  const w = t.wishes.find(x => x.id === req.params.wid);
  if (!w) return res.status(404).json({ error: 'Wish not found' });
  await removeWish(t, w);
  res.json({ ok: true });
}));

app.post('/api/admin/trees/:code/open', requireAdmin, (req, res) => {
  const t = db.trees[req.params.code];
  if (!t) return res.status(404).json({ error: 'Tree not found' });
  t.autoOpen = !t.autoOpen;
  save();
  res.json({ ok: true, autoOpen: t.autoOpen });
});

app.delete('/api/admin/trees/:code', requireAdmin, asyncRoute(async (req, res) => {
  const tree = db.trees[req.params.code];
  if (!tree) return res.status(404).json({ error: 'Tree not found' });
  await deleteTreePhotos(tree);
  delete db.trees[req.params.code];
  dropReports(tree.code, null);
  save();
  res.json({ ok: true });
}));

app.get('/api/admin/export', (req, res, next) => requireAdmin(req, res, next), (req, res) => {
  res.set('Content-Type', 'application/json');
  res.set('Content-Disposition', 'attachment; filename="deco-my-tree-backup.json"');
  res.send(JSON.stringify(db, null, 2));
});

/* ------------------------------- tree page ------------------------------- */

const SITE = process.env.SITE_URL || 'http://localhost:3000';
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function pageHead(title, desc, url, opts) {
  return `<!doctype html>
<html lang="en" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
${opts && opts.noindex ? '<meta name="robots" content="noindex, nofollow">\n' : ''}<meta property="og:type" content="website">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${esc(url)}">
<meta name="twitter:card" content="summary">
<link rel="icon" href="/img/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/css/app.css">
<script>try{var t=localStorage.getItem('deco:theme');if(t)document.documentElement.setAttribute('data-theme',t);}catch(e){}</script>
</head>`;
}

const FALLBACK_TREE = {
  code: '', name: 'This tree', style: 'forest', topper: 'star', owner: 'Tree owner', note: '', wishCount: 0
};

// A locked page carries no wish data at all: only the tree's name and owner
// are shown so a visitor knows they have the right link, then the browser
// asks for the passcode.
function renderTreePage(tree, wishes, openNow, locked) {
  const url = `${SITE}/t/${tree.code}`;
  const occasionNames = { birthday: 'birthday', anniversary: 'anniversary', graduation: 'graduation', friendship: 'friendship', other: 'celebration', christmas: 'Christmas' };
  const occasionName = occasionNames[tree.occasion] || 'Christmas';
  const title = locked ? `${tree.name} — private tree · Wishbough` : tree.code ? `${tree.name} — a tree by ${tree.owner} · Wishbough` : 'Tree not found · Wishbough';
  const waiting = tree.wishCount == null ? 'Wishes are waiting' : `${tree.wishCount} ${tree.wishCount === 1 ? 'wish is' : 'wishes are'} waiting`;
  const desc = locked
    ? 'This tree is private. Enter the passcode shared with you to visit.'
    : tree.code
      ? `${waiting} on this tree. Hang an ornament with a wish. Opens ${openingLabel(tree)}.`
      : 'This tree could not be found.';
  return `${pageHead(title, desc, url, { noindex: !!locked })}
<body class="tree-page${locked ? ' is-locked' : ''}" data-code="${esc(tree.code)}" data-known="${tree.code ? '1' : '0'}" data-name="${esc(tree.name)}" data-owner="${esc(tree.owner)}">
<div class="snow-layer" aria-hidden="true"></div>
<header class="topbar"></header>
<main class="tree-main">
  <section class="tree-hero">
    <p class="eyebrow" id="treeEyebrow">${locked ? '🔒 Private tree' : tree.code ? `A ${esc(occasionName)} tree by ${esc(tree.owner)}` : 'Oops'}</p>
    <h1 class="tree-title" id="treeTitle">${tree.code ? esc(tree.name) : 'This tree drifted away'}</h1>
    <p class="tree-sub" id="treeSub">${locked
      ? 'Enter the passcode shared with you to visit this tree.'
      : tree.code
        ? (openNow
          ? `Wishes are <strong>open</strong> — tap any ornament to read it.`
          : `Hang an ornament with a wish. Every wish on this tree stays sealed until <strong>${esc(openingLabel(tree))}</strong>.`)
        : 'The link may be mistyped, or the tree was never planted. Why not start your own?'}</p>
    ${tree.note ? `<p class="tree-note" id="treeNote">“${esc(tree.note)}”</p>` : `<p class="tree-note" id="treeNote" hidden></p>`}
  </section>
  <section class="tree-stage">
    <div class="counters">
      <span class="pill" id="wishCount">${tree.wishCount == null ? 'Wishes' : `${tree.wishCount} ${tree.wishCount === 1 ? 'wish' : 'wishes'}`}</span>
      <span class="pill pill-muted" id="openPill">${openNow ? 'wishes open' : 'opens ' + esc(openingLabel(tree))}</span>
    </div>
    <p class="tree-countdown" id="treeCountdown" aria-live="polite" hidden></p>
    <div class="view-toggle" id="viewToggle" hidden>
      <button class="tab active" data-view="3d">3D tree</button>
      <button class="tab" data-view="art">View ornaments</button>
      <button class="tab" data-view="constellation">Wish constellation</button>
    </div>
    <div class="tree-area" id="treeArea"></div>
    <div class="camera-controls" id="cameraControls" role="group" aria-label="3D tree view controls" hidden>
  <span class="small muted camera-controls-label">3D view controls</span>
  <button type="button" class="chip-btn" data-camera-action="left" aria-label="Turn tree left">← Turn</button>
  <button type="button" class="chip-btn" data-camera-action="right" aria-label="Turn tree right">Turn →</button>
  <button type="button" class="chip-btn" data-camera-action="up" aria-label="Tilt view up">↑ Tilt</button>
  <button type="button" class="chip-btn" data-camera-action="down" aria-label="Tilt view down">↓ Tilt</button>
  <button type="button" class="chip-btn" data-camera-action="in" aria-label="Zoom in">+ Zoom</button>
  <button type="button" class="chip-btn" data-camera-action="out" aria-label="Zoom out">− Zoom</button>
  <button type="button" class="chip-btn" data-camera-action="reset">Reset view</button>
</div>
    <div class="tree-tools" id="treeTools" hidden>
      <button class="btn btn-primary" id="hangBtn">Hang a wish</button>
      <button class="btn btn-gold" id="revealWishes" hidden>Open wishes one by one</button>
      <button class="btn btn-gold" id="reviewBtn" hidden>Review wishes</button>
      <button class="btn btn-ghost" id="openingCalendar" hidden>Add opening to calendar</button>
      <button class="btn btn-ghost" id="shareBtn">Invite friends</button>
      <button class="btn btn-ghost" id="giftBtn">Send a gift</button>
      <button class="btn btn-ghost" id="favBtn" aria-pressed="false">☆ Save tree</button>
      <button class="btn btn-ghost" id="privacyBtn">Privacy</button>
      <button class="btn btn-ghost" id="redecorateBtn" hidden>Redecorate</button>
      <button class="btn btn-ghost" id="manageBtn" hidden>Manage tree</button>
    </div>
  </section>
  <section class="sealed-strip">
    <h2>Wishes on this tree</h2>
    <p class="muted" id="sealedHint">Sealed until ${esc(openingLabel(tree))} — you can see who sent each one, not what it says.</p>
    <div class="wish-finder" ${tree.code ? '' : 'hidden'}>
      <label class="field"><span class="label">Find a sender</span><input type="search" id="wishSearch" maxlength="100" placeholder="Search visible sender names" autocomplete="off"></label>
      <label class="field"><span class="label">Show wishes</span><select id="wishFilter"><option value="all">All wishes</option><option value="readable">Available to me</option><option value="mine">My wish</option></select></label>
      <label class="field"><span class="label">Order</span><select id="wishSort"><option value="oldest">Original order</option><option value="newest">Newest first</option></select></label>
    </div>
    <p class="small muted" id="wishResults" aria-live="polite"></p>
    <ul class="sealed-list" id="sealedList"></ul>
  </section>
  ${tree.code ? '' : '<a class="btn btn-primary" href="/create">Create my tree</a>'}
</main>
<footer class="site-footer"></footer>
<script>window.__TREE__ = ${JSON.stringify({ tree, wishes, open: !!openNow, locked: !!locked }).replace(/</g, '\\u003c')};</script>
<script src="/js/tree-art.js"></script>
<script src="/js/gl3d.js"></script>
<script src="/js/app.js"></script>
<script src="/js/chrome.js"></script>
<script src="/js/wish-prompts.js"></script>
<script src="/js/wish-drafts.js"></script>
<script src="/js/wish-finder.js"></script>
<script src="/js/wish-preview.js"></script>
<script src="/js/wish-keepsake.js"></script>
<script src="/js/voice-recorder.js"></script>
<script src="/js/tree-sharing.js"></script>
<script src="/js/tree-manage.js"></script>
<script src="/js/dialog-focus.js"></script>
<script src="/js/tree-view-controls.js"></script>
<script src="/js/wish-constellation.js"></script>
<script src="/js/tree-page.js"></script>
</body>
</html>`;
}

app.get('/t/:code', (req, res) => {
  const t = db.trees[req.params.code];
  if (!t) {
    return res.status(404).send(renderTreePage({ ...FALLBACK_TREE }, []));
  }
  const tok = tokenOf(req);
  if (!hasTreeAccess(t, req)) {
    const lockedTree = {
      code: t.code, name: t.name, owner: t.owner, style: 'forest', topper: 'star', note: '', wishCount: 0,
      createdAt: t.createdAt, openDate: t.openDate, scheduledOpening: !!t.scheduledOpening, occasion: t.occasion || 'christmas',
      scene: 'classic', pet: 'none', private: true, paused: true, full: false, hideNames: false, hideCount: false, isOwner: false
    };
    return res.set(NO_STORE).send(renderTreePage(lockedTree, [], false, true));
  }
  const isOwner = isTreeOwner(t, tok);
  const tree = publicTree(t, isOwner);
  tree.isOwner = isOwner;
  if (isOwner) { tree.pendingCount = t.wishes.filter(isPending).length; tree.settings = ownerSettings(t); }
  const open = treeGloballyOpen(t);
  res.set(NO_STORE).send(renderTreePage(tree, visibleWishes(t, tok), open));
});

// lightweight re-validation used after hanging a wish (keeps the tree fresh)
app.get('/api/trees/:code/open-state', (req, res) => {
  const t = db.trees[req.params.code];
  if (!t) return res.status(404).json({ error: 'Tree not found' });
  if (!hasTreeAccess(t, req)) return denyLocked(res);
  res.set(NO_STORE).json({ open: treeGloballyOpen(t), wishes: visibleWishes(t, tokenOf(req)) });
});

/* ---------------------------- santa reveal page ---------------------------- */

app.get('/santa/s/:code', (req, res) => {
  const s = (db.santa || {})[req.params.code];
  const title = s ? 'Your Secret Santa match · Wishbough' : 'Secret Santa · Wishbough';
  const desc = s ? 'Open your private link to see who you are gifting this year.' : 'This link has drifted away.';
  res.status( s ? 200 : 404 ).set(NO_STORE).send(`${pageHead(title, desc, `${SITE}/santa/s/${req.params.code}`)}
<body class="santa-reveal" data-santa="${esc(req.params.code)}" data-found="${s ? '1' : '0'}">
<div class="snow-layer" aria-hidden="true"></div>
<header class="topbar"></header>
<main class="page-main">
  <div class="page-head">
    <p class="eyebrow"><span aria-hidden="true">✦</span> For your eyes only</p>
    <h1>${s ? 'Your secret match' : 'This link has drifted away'}</h1>
    <p>${s ? 'Keep it to yourself until the unwrapping is done.' : 'Ask the person who organised Secret Santa for a fresh link.'}</p>
  </div>
  <div class="panel">
    <div class="santa-result" id="santaReveal">
      ${s ? `<div class="hat">🎅</div>
        <p class="muted small" style="margin:0">${esc(s.giver)}, you are gifting</p>
        <div class="target">${esc(s.receiver)}</div>
        <p class="muted small" style="margin:0 0 14px">A little hint: hang a wish on their tree, anonymously, before the 25th.</p>
        <a class="btn btn-primary" href="/create">Make a tree for them</a>` :
        '<div class="hat">🎄</div><p class="muted">Nothing here — try the Secret Santa page to run a fresh draw.</p>'}
    </div>
  </div>
</main>
<footer class="site-footer"></footer>
<script src="/js/tree-art.js"></script>
<script src="/js/app.js"></script>
<script src="/js/chrome.js"></script>
<script>DMChrome.mount({});</script>
</body>
</html>`);
});

/* -------------------------------- pages --------------------------------- */

const pages = ['/', '/create', '/top', '/me', '/favorites', '/advent', '/wishlist', '/santa', '/gesture', '/feedback', '/gifts'];
pages.forEach(p => {
  if (p === '/create') return app.get('/create', (req, res) => res.sendFile(path.join(PUBLIC, 'wizard.html')));
  app.get(p, (req, res) => res.sendFile(path.join(PUBLIC, 'index.html')));
});

// JSON-safe error handler: an unexpected failure returns a readable message
// instead of an HTML stack trace (which used to look like a "broken tree").
app.use((err, req, res, next) => {
  console.error('route error:', req.method, req.path, '-', err && err.message);
  if (res.headersSent) return next(err);
  if (req.path.startsWith('/api/')) {
    if (err.type === 'entity.too.large') return res.status(413).json({ error: req.path.endsWith('/photo') ? 'Photo must be 1 MB or smaller.' : req.path.endsWith('/voice') ? 'Voice clip must be 2 MB or smaller.' : req.path.endsWith('/video') ? 'Video must be 3 MB or smaller.' : 'MP3 must be 7 MB or smaller.' });
    return res.status(500).json({ error: 'Something went wrong on our side. Try again in a moment.' });
  }
  res.status(500).send('<h1>Something went wrong</h1><p><a href="/">Back to the tree</a></p>');
});

// Unknown URLs: send people (and crawlers) to the real home page instead of a
// 404 HTML that looks like the app but with no data.
app.use((req, res) => {
  if (req.method === 'GET' && !req.path.includes('.')) return res.redirect(302, '/');
  res.status(404).sendFile(path.join(PUBLIC, 'index.html'));
});

/* ------------------------------ migration -------------------------------- */
// Make every record safe, even data written by older versions of the app.
function migrate(dbIn) {
  if (!dbIn.trees) dbIn.trees = {};
  if (!Array.isArray(dbIn.reports)) dbIn.reports = [];
  let fixed = 0;
  Object.values(dbIn.trees).forEach(t => {
    if (typeof t.ownerToken !== 'string' || !t.ownerToken) { t.ownerToken = ''; fixed++; }
    if (!Array.isArray(t.wishes)) { t.wishes = []; fixed++; }
    t.wishes.forEach(w => {
      if (typeof w.senderToken !== 'string') { w.senderToken = ''; fixed++; }
      if (typeof w.public !== 'boolean') { w.public = false; fixed++; }
      if (typeof w.anonymous !== 'boolean') { w.anonymous = false; fixed++; }
      // Wishes stored before moderation existed are approved by definition.
      if (typeof w.approved !== 'boolean') w.approved = true;
    });
    if (!t.style) t.style = 'forest';
    if (!t.topper) t.topper = 'star';
    // Trees stored before owner settings existed get the open defaults.
    t.settings = normalizeSettings(t.settings);
  });
  if (fixed) console.log(`migration: repaired ${fixed} field(s) in stored data`);
  return dbIn;
}

/* --------------------------------- boot ---------------------------------- */
// On a plain server the database is loaded once, then `app` starts listening.
// On Netlify this same file is imported by a function instead (see netlify/functions/api.js):
// the function awaits ensureReady() per request, so a cold start loads the
// trees exactly once and warm invocations skip straight through.
let readyPromise = null;

async function ensureReady() {
  if (readyPromise) return readyPromise;
  readyPromise = (async () => {
    if (USE_KV) {
      db = migrate(await loadFromKV());
      console.log('storage: Upstash Redis (' + (db.trees ? Object.keys(db.trees).length : 0) + ' trees loaded)');
    } else {
      try {
        db = migrate(JSON.parse(fs.readFileSync(DB_FILE, 'utf8')));
        console.log('storage: local data/db.json');
      } catch (e) {
        db = migrate({ trees: {} });
        console.log('storage: local data/db.json (new)');
      }
    }
    return db;
  })();
  return readyPromise;
}

function startListening() {
  ensureReady().then(() => {
    app.listen(PORT, '0.0.0.0', () => {
      console.log(`Wishbough on http://0.0.0.0:${PORT} · opening ${FORCE_OPEN ? 'NOW (preview mode)' : OPEN_DAY + ' Dec'}`);
    });
  });
}

// Only listen when executed directly (`node server.js`); stay silent when required.
if (require.main === module) startListening();

module.exports = { app, ensureReady, flushSaves };
