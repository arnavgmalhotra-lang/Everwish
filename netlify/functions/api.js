/* Deco My Tree — Netlify Function entry point.
 *
 * Netlify does not run a long-lived Node server: it calls this function for
 * every request. serverless-http translates Netlify's event into an Express
 * request and back, so the whole site keeps working exactly as it does locally.
 *
 * Two Netlify-specific details that matter:
 *  1. `config.path` (below) sends EVERY url here, including assets. Netlify's
 *     own static handling would strip the url prefix and break /css/app.css.
 *  2. Netlify freezes the function as soon as the response is written, so any
 *     queued database write must be flushed BEFORE replying — hence flushSaves().
 */
const serverless = require('serverless-http');
const { app, ensureReady, flushSaves } = require('../../server.js');

const handler = serverless(app, {
  // Give Express the original url, not the /.netlify/functions/api one.
  request: (req, event) => {
    const raw = event.rawUrl || event.rawQuery || '';
    const qs = event.rawQuery ? '?' + event.rawQuery : '';
    req.url = req.originalUrl = (raw ? new URL(raw).pathname : event.path) + qs;
  }
});

exports.handler = async (event, context) => {
  context.callbackWaitsForEmptyEventLoop = false;
  await ensureReady();
  const response = await handler(event, context);
  // Persist before the container can be frozen.
  await flushSaves();
  return response;
};

exports.config = {
  path: '/*'
};
