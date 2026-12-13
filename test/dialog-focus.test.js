const test = require('node:test');
const assert = require('node:assert/strict');
const { attach } = require('../public/js/dialog-focus');
function fixture() {
  const doc = { activeElement: null, addEventListener(_, fn) { this.listener = fn; }, removeEventListener(_, fn) { if (this.listener === fn) this.listener = null; } };
  function element() { return { tabIndex: 0, isConnected: true, disabled: false, closest: () => null, getClientRects: () => [1], focus() { doc.activeElement = this; } }; }
  const opener = element(), first = element(), last = element(), hidden = element(); hidden.closest = () => ({});
  const dialog = { querySelectorAll: () => [first, hidden, last], contains: el => [first, hidden, last].includes(el), focus() { doc.activeElement = this; } };
  opener.focus(); let closed = 0;
  const dispose = attach(dialog, doc, () => closed++, opener);
  function key(key, shiftKey = false) { const event = { key, shiftKey, prevented: false, preventDefault() { this.prevented = true; } }; doc.listener(event); return event; }
  return { doc, opener, first, last, dialog, dispose, key, closed: () => closed };
}
test('dialog traps focus in both directions and restores opener', () => {
  const f = fixture(); assert.equal(f.doc.activeElement, f.first);
  assert.equal(f.key('Tab', true).prevented, true); assert.equal(f.doc.activeElement, f.last);
  assert.equal(f.key('Tab').prevented, true); assert.equal(f.doc.activeElement, f.first);
  f.key('Escape'); assert.equal(f.closed(), 1);
  f.dispose(true); assert.equal(f.doc.activeElement, f.opener); assert.equal(f.doc.listener, null);
});
test('replacement removes old handler without restoring focus', () => {
  const f = fixture(); f.dispose(false); assert.equal(f.doc.activeElement, f.first); assert.equal(f.doc.listener, null);
});
