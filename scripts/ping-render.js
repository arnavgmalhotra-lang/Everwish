'use strict';

// Restrict the configurable destination to a Render web service. Never put
// credentials in a URL or follow redirects to a different host.
function healthUrl(site) {
  let parsed;
  try { parsed = new URL(String(site || '').trim()); }
  catch (err) { throw new Error('Set RENDER_SITE_URL to your HTTPS Render site address.'); }
  if (parsed.protocol !== 'https:' || !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.onrender\.com$/i.test(parsed.hostname) || parsed.username || parsed.password || parsed.port || !['', '/'].includes(parsed.pathname) || parsed.search || parsed.hash) {
    throw new Error('RENDER_SITE_URL must be an HTTPS root URL such as https://your-app.onrender.com (no path, query, or credentials).');
  }
  return new URL('/api/health', parsed.origin).href;
}

async function ping(site, fetcher = fetch) {
  const url = healthUrl(site);
  const response = await fetcher(url, { redirect: 'error', signal: AbortSignal.timeout(120000), headers: { 'user-agent': 'Wishbough-health-check/1.0' } });
  if (!response.ok) throw new Error(`Health check returned HTTP ${response.status}.`);
  let body;
  try { body = await response.json(); } catch (err) { throw new Error('Health check did not return valid JSON.'); }
  if (!body || body.ok !== true) throw new Error('Health check response did not report ok: true.');
  return { status: response.status };
}

if (require.main === module) {
  ping(process.env.RENDER_SITE_URL)
    .then(result => console.log(`Wishbough health check succeeded (HTTP ${result.status}).`))
    .catch(err => { console.error('Wishbough health check failed:', err.message); process.exitCode = 1; });
}
module.exports = { healthUrl, ping };
