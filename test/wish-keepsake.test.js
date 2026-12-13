const test = require('node:test');
const assert = require('node:assert/strict');
const { build } = require('../public/js/wish-keepsake');
test('keepsake contains only explicitly selected readable text', () => {
  const wish = { from: 'Anonymous', message: 'Hello\r\nthere', transcript: 'Spoken words', senderToken: 'secret-token', response: { message: 'private reply' }, video: 'binary data' };
  const basic = build(wish, false);
  assert.match(basic, /From: Anonymous/); assert.match(basic, /Hello\nthere/);
  assert.doesNotMatch(basic, /Spoken words|secret-token|private reply|binary data/);
  const withTranscript = build(wish, true);
  assert.match(withTranscript, /Media transcript\nSpoken words/);
  assert.doesNotMatch(withTranscript, /secret-token|private reply|binary data/);
  assert.doesNotMatch(build({ from: 'Sam\nForged', message: '' }, true), /Sam\nForged/);
});
