const test = require('node:test');
const assert = require('node:assert/strict');
const { find } = require('../public/js/wish-finder');
const wishes = [
  { id: '1', from: 'Anonymous', opened: false, preview: null },
  { id: '2', from: 'Sam', opened: true, preview: null },
  { id: '3', from: 'Actual name', opened: true, preview: '' }
];
test('finder uses displayed sender names only and preserves tree order', () => {
  assert.deepEqual(find(wishes, ' sAm ', 'all', 'oldest').map(w => w.id), ['2']);
  assert.deepEqual(find(wishes, 'actual name', 'all', 'oldest'), []);
  assert.deepEqual(find(wishes, 'you', 'all', 'oldest').map(w => w.id), ['3']);
  assert.deepEqual(find(wishes, '', 'readable', 'newest').map(w => w.id), ['3', '2']);
  assert.deepEqual(find(wishes, '', 'mine', 'oldest').map(w => w.id), ['3']);
  assert.deepEqual(wishes.map(w => w.id), ['1', '2', '3']);
  assert.deepEqual(find(wishes, 'no match', 'all', 'oldest'), []);
});
