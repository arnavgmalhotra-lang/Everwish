const test = require('node:test');
const assert = require('node:assert/strict');
const { attach } = require('../public/js/tree-view-controls');
test('view controls operate the active camera and hide for fallback', () => {
  const names = ['left', 'right', 'up', 'down', 'in', 'out', 'reset'];
  const buttons = names.map(name => ({ dataset: { cameraAction: name }, addEventListener(_, fn) { this.click = fn; }, removeEventListener(_, fn) { if (this.click === fn) this.click = null; } }));
  const group = { hidden: true, querySelectorAll: () => buttons };
  const calls = []; let tree = { orbit: (...args) => calls.push(['orbit', ...args]), zoom: (...args) => calls.push(['zoom', ...args]), reset: () => calls.push(['reset']) };
  const controls = attach(group, () => tree); controls.update(); assert.equal(group.hidden, false);
  buttons.forEach(button => button.click());
  assert.deepEqual(calls, [['orbit', -.18, 0], ['orbit', .18, 0], ['orbit', 0, .1], ['orbit', 0, -.1], ['zoom', -.55], ['zoom', .55], ['reset']]);
  tree = { fallback: true }; controls.update(); assert.equal(group.hidden, true); buttons[0].click(); assert.equal(calls.length, 7);
  tree = null; controls.update(); assert.equal(group.hidden, true);
  controls.destroy(); assert.ok(buttons.every(button => button.click === null));
});
