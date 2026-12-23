/* Deco My Tree — Favorites */
(function () {
  'use strict';
  const { api, escapeHtml, favCodes } = window.DM;
  DMChrome.mount({});

  const listEl = document.getElementById('favList');
  const codes = favCodes();
  if (!codes.length) {
    listEl.innerHTML = '<div class="empty-state"><p>Nothing starred yet.<br>Visit a tree and tap ☆ on its page.</p><a class="btn btn-ghost btn-sm" href="/top">Browse the leaderboard</a></div>';
    return;
  }
  Promise.all(codes.map(c => api('/trees/' + encodeURIComponent(c)).then(d => d.tree).catch(() => null)))
    .then(trees => {
      const ok = trees.filter(Boolean);
      if (!ok.length) {
        listEl.innerHTML = '<p class="muted small">Nothing starred yet.</p>';
        return;
      }
      listEl.innerHTML = ok.map(t => `
        <a class="mini-row" href="/t/${encodeURIComponent(t.code)}">
          <span class="mr-tree">${DecoArt.treeSVG({ style: t.style, topper: t.topper })}</span>
          <span class="mr-body">
            <span class="mr-title">${escapeHtml(t.name)}</span>
            <span class="mr-sub">by ${escapeHtml(t.owner)} · ${t.wishCount == null ? 'wishes hidden' : t.wishCount + (t.wishCount === 1 ? ' wish' : ' wishes')}${t.private ? ' · private' : ''}</span>
          </span>
          <span class="mr-go" data-icon="chev"></span>
        </a>`).join('');
      listEl.querySelectorAll('[data-icon]').forEach(el => { el.innerHTML = DM.icon('chev'); });
    });
})();
