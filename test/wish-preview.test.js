const test = require('node:test');
const assert = require('node:assert/strict');
const { details } = require('../public/js/wish-preview');
test('preview represents sender, text and privacy without interpreting HTML', () => {
  const d = details({ from: '  Alex   Smith  ', message: '  <img onerror=bad>\nhello  ', anonymous: false, public: false });
  assert.equal(d.from, 'Alex Smith'); assert.equal(d.message, '<img onerror=bad>\nhello');
  assert.match(d.visibility, /Other visitors cannot read/);
  const anon = details({ from: 'secret', message: '', anonymous: true, public: true });
  assert.equal(anon.from, 'Anonymous'); assert.match(anon.visibility, /after the tree opens/);
  assert.equal(details({}).from, 'A friend');
});
