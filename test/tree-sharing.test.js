const test = require('node:test');
const assert = require('node:assert/strict');
const sharing = require('../public/js/tree-sharing');
test('invitations contain only intended public information and a clean link', () => {
  const tree = { name: 'Birthday tree', senderToken: 'secret', wishes: [{ message: 'private wish' }] };
  assert.equal(sharing.link('https://example.com', 'a/b'), 'https://example.com/t/a%2Fb');
  const text = sharing.invitation(tree, false, 'Dec 25 (UTC)');
  assert.match(text, /Birthday tree/); assert.match(text, /Dec 25 \(UTC\)/);
  assert.doesNotMatch(text, /secret|private wish/);
  assert.match(sharing.invitation(tree, true, 'later'), /open now/);
  assert.equal(sharing.message(' Hello ', 'https://example.com/t/a'), 'Hello\n\nhttps://example.com/t/a');
  assert.equal(sharing.message('  ', 'https://example.com/t/a'), 'https://example.com/t/a');
});
