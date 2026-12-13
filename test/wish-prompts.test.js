const test = require('node:test');
const assert = require('node:assert/strict');
const { attach, prompts } = require('../public/js/wish-prompts.js');

test('writing prompts cycle without modifying the visitor’s draft', () => {
  const button = { addEventListener(type, fn) { this.click = fn; }, textContent: '' };
  const output = { textContent: '' };
  const draft = { value: 'A personal message' };
  attach(button, output);
  button.click(); assert.equal(output.textContent, prompts[0]);
  button.click(); assert.equal(output.textContent, prompts[1]);
  assert.equal(button.textContent, 'Show another prompt');
  assert.equal(draft.value, 'A personal message');
  for (let i = 2; i <= prompts.length; i++) button.click();
  assert.equal(output.textContent, prompts[0]);
});
