/* Invitation text contains only public tree information; never wish contents or tokens. */
(function (root) {
  'use strict';
  function link(origin, code) { return origin + '/t/' + encodeURIComponent(code); }
  function invitation(tree, isOpen, dateLabel) {
    const name = tree && tree.name ? tree.name : 'my tree';
    return `I'd love for you to add a wish to ${name} on Wishbough. ` +
      (isOpen ? 'The wishes are open now.' : `Wishes open ${dateLabel}.`);
  }
  function message(text, url) { return text.trim() ? text.trim() + '\n\n' + url : url; }
  const api = { link, invitation, message };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.TreeSharing = api;
})(typeof window !== 'undefined' ? window : globalThis);
