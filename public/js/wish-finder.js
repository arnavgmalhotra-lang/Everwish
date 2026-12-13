/* Search only the sender names already visible in the tree's wish list. */
(function (root) {
  'use strict';
  function find(wishes, query, filter, order) {
    const needle = String(query || '').trim().toLocaleLowerCase();
    const matches = wishes.filter(w => {
      const mine = w.preview != null;
      const name = mine ? 'You' : String(w.from || '');
      if (needle && !name.toLocaleLowerCase().includes(needle)) return false;
      if (filter === 'readable' && !w.opened) return false;
      if (filter === 'mine' && !mine) return false;
      return true;
    });
    // Preserve arrival order by default. Sorting a copy never alters tree order.
    if (order === 'newest') matches.reverse();
    return matches;
  }
  const api = { find };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.WishFinder = api;
})(typeof window !== 'undefined' ? window : globalThis);
