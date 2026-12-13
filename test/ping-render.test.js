const test = require('node:test');
const assert = require('node:assert/strict');
const { healthUrl, ping } = require('../scripts/ping-render');

test('health URL allows only a Render HTTPS service root', () => {
  assert.equal(healthUrl(' https://wishbough-test.onrender.com/ '), 'https://wishbough-test.onrender.com/api/health');
  for (const url of ['', 'http://x.onrender.com', 'https://x.onrender.com.evil.test', 'https://user:password@x.onrender.com', 'https://x.onrender.com/path', 'https://x.onrender.com/?secret=value', 'https://x.onrender.com/#frag', 'https://127.0.0.1']) {
    assert.throws(() => healthUrl(url), /RENDER_SITE_URL/);
  }
});

test('ping checks status and health response without redirects', async () => {
  let requested, options;
  const fetcher = async (url, opts) => { requested = url; options = opts; return { ok: true, status: 200, json: async () => ({ ok: true }) }; };
  assert.deepEqual(await ping('https://example.onrender.com', fetcher), { status: 200 });
  assert.equal(requested, 'https://example.onrender.com/api/health'); assert.equal(options.redirect, 'error');
  await assert.rejects(ping('https://example.onrender.com', async () => ({ ok: false, status: 503 })), /503/);
  await assert.rejects(ping('https://example.onrender.com', async () => ({ ok: true, status: 200, json: async () => ({ ok: false }) })), /ok: true/);
  await assert.rejects(ping('https://example.onrender.com', async () => ({ ok: true, status: 200, json: async () => { throw Error('invalid'); } })), /valid JSON/);
});
