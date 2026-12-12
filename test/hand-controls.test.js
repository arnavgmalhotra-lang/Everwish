const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const context = { window: {} };
vm.runInNewContext(fs.readFileSync('public/js/hand-controls.js', 'utf8'), context);
const classify = context.window.HandControls.classify;
function hand(open, thumb = 'side') {
  const p = Array.from({ length: 21 }, () => ({ x: .5, y: .75 }));
  p[0] = { x: .5, y: .95 }; p[9] = { x: .5, y: .55 };
  [6, 10, 14, 18].forEach((joint, i) => {
    const x = .35 + i * .1;
    p[joint] = { x, y: .55 }; p[joint + 2] = { x, y: open[i] ? .25 : .72 };
  });
  p[5] = { x: .35, y: .65 }; p[3] = { x: .25, y: .7 };
  p[4] = thumb === 'up' ? { x: .2, y: .35 } : thumb === 'pinch' ? { ...p[8] } : { x: .15, y: .7 };
  return p;
}
test('recognizes five distinct hand controls', () => {
  assert.equal(classify(hand([1,1,1,1])).type, 'palm');
  assert.equal(classify(hand([1,1,1,1], 'pinch')).type, 'pinch');
  assert.equal(classify(hand([0,0,0,0])).type, 'fist');
  assert.equal(classify(hand([1,1,0,0])).type, 'peace');
  assert.equal(classify(hand([0,0,0,0], 'up')).type, 'thumbs-up');
  assert.equal(classify(null), null);
});
test('pinch has hysteresis to avoid jitter at the threshold', () => {
  const p = hand([1,1,1,1], 'pinch'); p[4] = { x: p[8].x + .3, y: p[8].y };
  assert.equal(classify(p).type, 'palm');
  assert.equal(classify(p, true).type, 'pinch');
});
