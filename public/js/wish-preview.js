/* Build a local-only wish preview; no submission, storage, or HTML rendering. */
(function (root) {
  'use strict';
  function details(input) {
    const name = String(input.from || '').replace(/\s+/g, ' ').trim().slice(0, 24) || 'A friend';
    return {
      from: input.anonymous ? 'Anonymous' : name,
      message: String(input.message || '').trim().slice(0, 500),
      visibility: input.public
        ? 'You can read your wish. The tree owner can read it when available to them. Other visitors can read it after the tree opens.'
        : 'You can read your wish. The tree owner can read it when available to them. Other visitors cannot read this private wish.'
    };
  }
  const api = { details };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.WishPreview = api;
})(typeof window !== 'undefined' ? window : globalThis);
