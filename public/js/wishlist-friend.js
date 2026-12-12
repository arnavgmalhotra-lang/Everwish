/* Deco My Tree — Wish List (friend view) */
(function () {
  'use strict';
  const { toast, api, escapeHtml } = window.DM;
  DMChrome.mount({});

  const parts = location.pathname.split('/');
  const code = parts[2];
  const itemsEl = document.getElementById('friendItems');
  const countEl = document.getElementById('friendClaimCount');
  const title = document.getElementById('listTitle');
  const sub = document.getElementById('listSub');
  const owner = document.getElementById('listOwner');
  const EMOJI = ['🎁', '🧣', '📚', '🎧', '🍫', '🕯️', '🎮', '🪴', '☕', '🧸', '🖼️', '🍪'];

  let items = [];

  function render() {
    const claimed = items.filter(i => i.claimed).length;
    countEl.textContent = `${claimed} of ${items.length} claimed`;
    if (!items.length) {
      itemsEl.innerHTML = '<p class="muted">This list is empty for now — check back soon.</p>';
      return;
    }
    itemsEl.innerHTML = items.map(it => `
      <div class="wish-item ${it.claimed ? 'claimed' : ''}">
        <span class="wi-emoji">${EMOJI[it.i % EMOJI.length]}</span>
        <span class="wi-body">
          <span class="wi-name">${escapeHtml(it.name)}</span>
          ${it.note ? `<span class="wi-note">${escapeHtml(it.note)}</span>` : ''}
        </span>
        ${it.price ? `<span class="wi-price">${escapeHtml(it.price)}</span>` : ''}
        <button class="chip-btn" data-claim="${it.i}" ${it.claimed ? 'data-unclaim="1"' : ''}>
          ${it.claimed ? 'Claimed ✓ tap to undo' : 'I’ll bring this'}
        </button>
      </div>`).join('');
    itemsEl.querySelectorAll('[data-claim]').forEach(b => b.addEventListener('click', async () => {
      try {
        const d = await api(`/wishlists/${encodeURIComponent(code)}/claim`, {
          method: 'POST', body: { index: Number(b.dataset.claim) }
        });
        items[Number(b.dataset.claim)].claimed = d.claimed;
        render();
        toast(d.claimed ? 'Quietly claimed — thank you!' : 'Claim removed');
      } catch (e) { toast('Could not update this wish.'); }
    }));
  }

  async function load() {
    try {
      const d = await api('/wishlists/' + encodeURIComponent(code));
      items = d.items;
      owner.textContent = `${d.owner}’s wishes`;
      title.textContent = `${d.owner}’s Christmas wish list`;
      sub.textContent = `Claim anything you’d like to bring on the 25th. Claims are quiet — ${d.owner} only sees what is still open.`;
      render();
    } catch (e) {
      itemsEl.innerHTML = '<p class="muted">This wish list has drifted away. Ask for a fresh link.</p>';
    }
  }
  load();
})();
