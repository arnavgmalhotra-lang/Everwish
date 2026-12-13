/* Drafts are opt-in, local to this browser, and never sent by this module. */
(function (root) {
  'use strict';
  const key = code => 'wishbough:draft:v1:' + code;
  function read(storage, code, ornaments) {
    try {
      const raw = storage.getItem(key(code));
      if (!raw) return { draft: null };
      const d = JSON.parse(raw);
      if (!d || typeof d.message !== 'string' || typeof d.from !== 'string' || typeof d.ornament !== 'string' || !ornaments.includes(d.ornament) || typeof d.anonymous !== 'boolean' || typeof d.public !== 'boolean' || d.message.length > 500 || d.from.length > 24) return { error: 'Saved draft could not be read. You can discard it.' };
      return { draft: { message: d.message, from: d.from, ornament: d.ornament, anonymous: d.anonymous, public: d.public } };
    } catch (e) { return { error: 'Draft storage is unavailable or the saved draft is invalid.' }; }
  }
  function save(storage, code, draft) {
    try { storage.setItem(key(code), JSON.stringify({ message: draft.message, from: draft.from, ornament: draft.ornament, anonymous: !!draft.anonymous, public: !!draft.public })); return true; }
    catch (e) { return false; }
  }
  function discard(storage, code) {
    try { storage.removeItem(key(code)); return true; } catch (e) { return false; }
  }
  const api = { read, save, discard };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.WishDrafts = api;
})(typeof window !== 'undefined' ? window : globalThis);
