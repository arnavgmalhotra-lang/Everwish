const test = require('node:test');
const assert = require('node:assert/strict');
const manage = require('../public/js/tree-manage');

test('settings payload only sends a passcode when it is valid', () => {
  const base = { isPrivate: false, passcode: '', hasPasscode: false, paused: false, maxWishes: '', hideNames: false, hideCount: false, approve: false };
  assert.deepEqual(manage.settingsPayload(base), { body: { paused: false, hideNames: false, hideCount: false, approve: false, passcode: '', maxWishes: 0 } });
  assert.match(manage.settingsPayload({ ...base, isPrivate: true }).error, /Enter a passcode/);
  assert.match(manage.settingsPayload({ ...base, isPrivate: true, passcode: 'abc' }).error, /4 to 40/);
  assert.match(manage.settingsPayload({ ...base, isPrivate: true, passcode: 'x'.repeat(41) }).error, /4 to 40/);
  // An existing passcode is kept when the field is left blank.
  const kept = manage.settingsPayload({ ...base, isPrivate: true, hasPasscode: true });
  assert.equal(kept.body.passcode, undefined);
  assert.equal(manage.settingsPayload({ ...base, isPrivate: true, passcode: '  holly  ' }).body.passcode, 'holly');
  // Unchecking "private" always removes the passcode, even if one was typed.
  assert.equal(manage.settingsPayload({ ...base, hasPasscode: true, passcode: 'holly' }).body.passcode, '');
  for (const maxWishes of ['-1', '1.5', '501', 'many']) assert.match(manage.settingsPayload({ ...base, maxWishes }).error, /wish limit/);
  assert.equal(manage.settingsPayload({ ...base, maxWishes: '12' }).body.maxWishes, 12);
  assert.equal(manage.settingsPayload({ ...base, maxWishes: 0 }).body.maxWishes, 0);
  const all = manage.settingsPayload({ isPrivate: true, passcode: 'cedar', hasPasscode: false, paused: true, maxWishes: 30, hideNames: true, hideCount: true, approve: true });
  assert.deepEqual(all.body, { paused: true, hideNames: true, hideCount: true, approve: true, passcode: 'cedar', maxWishes: 30 });
});

test('hang button and wish list wording follow the tree state', () => {
  assert.deepEqual(manage.hangState({}, false, false), { disabled: false, label: 'Hang a wish', title: '' });
  assert.equal(manage.hangState({}, false, true).label, 'Hang a wish on your own tree');
  assert.equal(manage.hangState({}, true, false).label, 'You hung your wish ✓');
  assert.equal(manage.hangState({ paused: true }, false, false).disabled, true);
  assert.match(manage.hangState({ paused: true }, false, true).title, /Manage tree/);
  assert.match(manage.hangState({ full: true }, false, false).title, /wish limit/);

  assert.deepEqual(manage.wishStatus({ preview: 'x' }, false, 'Dec 25'), { lock: 'your wish', title: 'Your wish' });
  assert.equal(manage.wishStatus({ opened: true }, true, 'Dec 25').lock, 'open · read it');
  assert.equal(manage.wishStatus({}, true, 'Dec 25').lock, 'private');
  assert.deepEqual(manage.wishStatus({}, false, 'Dec 25 (UTC)'), { lock: 'sealed', title: 'Sealed until Dec 25 (UTC)' });
  assert.match(manage.wishStatus({ preview: 'x', pending: true }, false, 'Dec 25').lock, /waiting for approval/);
  assert.match(manage.wishStatus({ pending: true }, false, 'Dec 25').lock, /your approval/);
});

test('report options escape their labels and mark the selection', () => {
  const html = manage.reportOptions('spam');
  assert.match(html, /<option value="spam" selected>Spam or advertising<\/option>/);
  assert.equal((html.match(/<option /g) || []).length, manage.REPORT_REASONS.length);
  assert.deepEqual(manage.REPORT_REASONS.map(r => r[0]), ['harassment', 'personal-info', 'spam', 'sexual', 'other']);
});

test('keepsake book includes readable wishes and never a sealed one', () => {
  const book = manage.keepsakeBook({
    exportedAt: '2026-12-25T10:00:00.000Z',
    tree: { name: 'Alex\'s\nCozy Corner', owner: 'Alex', opened: true },
    wishes: [
      { id: 'a', from: 'Sam', message: 'First line\nSecond line', createdAt: 1797000000000, attachments: { photo: true, voice: true } },
      { id: 'b', from: 'Jo', message: 'Thank you for everything', createdAt: 1797000100000, transcript: 'A spoken memory', response: { reaction: '❤️', message: 'Thanks!' }, pending: true },
      { id: 'c', from: 'Pat', sealed: true, createdAt: 1797000200000 }
    ]
  });
  assert.match(book, /^A Wishbough keepsake book/);
  assert.match(book, /Tree: Alex's Cozy Corner\n/);
  assert.match(book, /Exported: 2026-12-25\n/);
  assert.match(book, /1\. From Sam · 2026-12-11\n\n   First line\n   Second line\n/);
  assert.match(book, /Attachments on the tree: photo, voice message/);
  assert.match(book, /Media transcript\n   A spoken memory/);
  assert.match(book, /Reply from the tree owner ❤️\n   Thanks!/);
  assert.match(book, /Waiting for approval/);
  assert.match(book, /1 wish is still sealed and not included\./);
  assert.doesNotMatch(book, /Pat/);

  const empty = manage.keepsakeBook({ tree: { opened: false, opensOn: 'Dec 25 (UTC)' }, wishes: [] });
  assert.match(empty, /Wishes open Dec 25 \(UTC\)\./);
  assert.match(empty, /No readable wishes yet\./);
  assert.match(manage.keepsakeBook(null), /Untitled tree/);
  assert.equal(manage.slug('Alex\'s Cozy Corner!!'), 'alex-s-cozy-corner');
  assert.equal(manage.slug('   '), 'tree');
  assert.equal(manage.slug('x'.repeat(80)).length, 40);
});
