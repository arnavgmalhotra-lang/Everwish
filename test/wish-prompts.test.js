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

test('occasion collections can be switched without changing a draft', () => {
  const { collections } = require('../public/js/wish-prompts.js');
  const button = { addEventListener(type, fn) { this.click = fn; } };
  const output = { textContent: '' };
  const select = { value: '', addEventListener(type, fn) { this.change = fn; } };
  const draft = { value: 'My own words' };
  attach(button, output, { select, occasion: 'birthday' });
  assert.equal(select.value, 'birthday'); button.click(); assert.equal(output.textContent, collections.birthday[0]);
  select.value = 'graduation'; select.change(); button.click(); assert.equal(output.textContent, collections.graduation[0]);
  select.value = '__proto__'; select.change(); button.click(); assert.equal(output.textContent, collections.general[0]);
  assert.equal(draft.value, 'My own words');
  for (const occasion of ['birthday', 'anniversary', 'graduation', 'friendship', 'christmas', 'other']) assert.ok(collections[occasion].length >= 4);
});
