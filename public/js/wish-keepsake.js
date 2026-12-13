/* Construct a plain-text keepsake only from an already-authorized wish. */
(function (root) {
  'use strict';
  function build(wish, includeTranscript) {
    const name = String(wish.from || 'A friend').replace(/[\r\n]+/g, ' ');
    const message = String(wish.message || '').replace(/\r\n?/g, '\n');
    let text = `A Wishbough wish\n\nFrom: ${name}\n\n${message}\n`;
    if (includeTranscript && typeof wish.transcript === 'string' && wish.transcript.trim()) {
      text += `\nMedia transcript\n${wish.transcript.replace(/\r\n?/g, '\n')}\n`;
    }
    return text;
  }
  const api = { build };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.WishKeepsake = api;
})(typeof window !== 'undefined' ? window : globalThis);
