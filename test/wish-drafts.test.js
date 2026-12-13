const test = require('node:test');
const assert = require('node:assert/strict');
const drafts = require('../public/js/wish-drafts');
function store() { const m = new Map(); return { getItem: k => m.get(k) || null, setItem: (k,v) => m.set(k,v), removeItem: k => m.delete(k), data: m }; }
test('drafts are explicitly saved per tree, restored and discarded locally', () => {
  const storage = store(), d = { message: 'A secret', from: 'Alex', ornament: 'bell', anonymous: true, public: false, token: 'must not persist' };
  assert.equal(drafts.read(storage, 'one', ['bell']).draft, null);
  assert.equal(drafts.save(storage, 'one', d), true);
  assert.deepEqual(drafts.read(storage, 'one', ['bell']).draft, { message: 'A secret', from: 'Alex', ornament: 'bell', anonymous: true, public: false });
  assert.equal([...storage.data.values()][0].includes('must not persist'), false);
  assert.equal(drafts.read(storage, 'two', ['bell']).draft, null);
  assert.match(drafts.read(storage, 'one', ['star']).error, /could not be read/);
  assert.equal(drafts.discard(storage, 'one'), true);
  assert.equal(drafts.read(storage, 'one', ['bell']).draft, null);
});
test('blocked and corrupt storage fail safely', () => {
  assert.equal(drafts.save(null, 'x', {}), false);
  assert.equal(drafts.discard(null, 'x'), false);
  assert.match(drafts.read(null, 'x', []).error, /unavailable/);
  const storage = store(); storage.setItem('wishbough:draft:v1:x', '{');
  assert.match(drafts.read(storage, 'x', []).error, /invalid/);
});
