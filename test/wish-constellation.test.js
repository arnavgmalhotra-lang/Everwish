const test = require('node:test');
const assert = require('node:assert/strict');
const { points, render } = require('../public/js/wish-constellation');
function fakeDom() {
  const doc = { createElement: node, createElementNS: (_, tag) => node(tag) };
  function node(tag) { return { tag, children: [], attributes: {}, style: {}, ownerDocument: doc, classList: { add() {} }, setAttribute(k, v) { this.attributes[k] = v; }, appendChild(el) { this.children.push(el); }, append(...els) { this.children.push(...els); }, replaceChildren(...els) { this.children = els; }, addEventListener(k, fn) { this[k] = fn; } }; }
  return node('div');
}
test('constellation caps and positions stars without mutating wishes', () => {
  const wishes = Array.from({ length: 15 }, (_, i) => ({ id: String(i) }));
  const result = points(wishes); assert.equal(result.length, 12); assert.equal(wishes.length, 15);
  assert.equal(new Set(result.map(p => `${p.x},${p.y}`)).size, 12);
  assert.ok(result.every(p => p.x >= 0 && p.x <= 100 && p.y >= 0 && p.y <= 100));
});
test('constellation renders names as text, hides messages and selects by id', () => {
  const host = fakeDom(); let chosen;
  render(host, [{ id: 'a', from: '<script>', message: 'secret message', opened: false, preview: null }, { id: 'b', from: 'Real name', opened: true, preview: 'mine' }], id => chosen = id);
  const sky = host.children[0], buttons = sky.children.filter(c => c.tag === 'button');
  assert.equal(buttons.length, 2); assert.equal(buttons[0].children[1].textContent, '<script>');
  assert.match(buttons[0].attributes['aria-label'], /sealed or private/);
  assert.equal(buttons[1].children[1].textContent, 'You');
  assert.ok(!JSON.stringify(sky).includes('secret message'));
  buttons[0].click(); assert.equal(chosen, 'a');
});
test('empty sky has an understandable message', () => {
  const host = fakeDom(); render(host, [], () => {});
  assert.match(host.children[0].children[1].textContent, /first wish/);
});
