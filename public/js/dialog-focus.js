/* Focus stays within an open dialog, and returns to its opener on close. */
(function (root) {
  'use strict';
  const selector = 'a[href], button, input, select, textarea, audio[controls], video[controls], [tabindex]';
  function attach(dialog, doc, close, opener) {
    let active = true;
    function focusable() {
      return Array.from(dialog.querySelectorAll(selector)).filter(el => !el.disabled && el.tabIndex >= 0 && !el.closest('[hidden], [inert]') && el.getClientRects().length);
    }
    function keydown(event) {
      if (event.key === 'Escape') { event.preventDefault(); close(); return; }
      if (event.key !== 'Tab') return;
      const items = focusable(), first = items[0], last = items[items.length - 1];
      if (!items.length) { event.preventDefault(); dialog.focus(); return; }
      if (!dialog.contains(doc.activeElement)) { event.preventDefault(); (event.shiftKey ? last : first).focus(); }
      else if (event.shiftKey && doc.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && doc.activeElement === last) { event.preventDefault(); first.focus(); }
    }
    doc.addEventListener('keydown', keydown, true);
    // The close control is always available before asynchronous dialog content arrives.
    const first = focusable()[0]; (first || dialog).focus();
    return function dispose(restore) {
      if (!active) return; active = false;
      doc.removeEventListener('keydown', keydown, true);
      if (restore && opener && opener.isConnected && typeof opener.focus === 'function') opener.focus();
    };
  }
  const api = { attach };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DialogFocus = api;
})(typeof window !== 'undefined' ? window : globalThis);
