/* Deco My Tree — Wish List (owner) */
(function () {
  'use strict';
  const { toast, api, escapeHtml, copy } = window.DM;
  DMChrome.mount({});
  document.querySelectorAll('[data-icon]').forEach(el => { el.innerHTML = DM.icon(el.dataset.icon); });

  const KEY = 'deco:wishlist';
  const EMOJI = ['🎁', '🧣', '📚', '🎧', '🍫', '🕯️', '🎮', '🪴', '☕', '🧸', '🖼️', '🍪'];

  let items = [];
  try { items = JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { items = []; }

  const itemsEl = document.getElementById('wishItems');
  const claimCount = document.getElementById('claimCount');
  const ownerInput = document.getElementById('ownerName');
  try { ownerInput.value = localStorage.getItem('deco:name') || ''; } catch (e) {}

  function save() { try { localStorage.setItem(KEY, JSON.stringify(items)); } catch (e) {} }

  function render() {
    if (!items.length) {
      itemsEl.innerHTML = '<p class="muted small" style="margin:0">Nothing yet — start with something small and specific.</p>';
    } else {
      itemsEl.innerHTML = items.map((it, i) => `
        <div class="wish-item">
          <span class="wi-emoji">${EMOJI[i % EMOJI.length]}</span>
          <span class="wi-body">
            <span class="wi-name">${escapeHtml(it.name)}</span>
            ${it.note ? `<span class="wi-note">${escapeHtml(it.note)}</span>` : ''}
          </span>
          ${it.price ? `<span class="wi-price">${escapeHtml(it.price)}</span>` : ''}
          <button class="chip-btn" data-del="${i}" aria-label="Remove">✕</button>
        </div>`).join('');
      itemsEl.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', () => {
        items.splice(Number(b.dataset.del), 1);
        save(); render();
      }));
    }
    claimCount.textContent = `0 of ${items.length} claimed`;
  }

  document.getElementById('itemForm').addEventListener('submit', e => {
    e.preventDefault();
    const name = document.getElementById('itemName').value.trim();
    if (!name) return;
    if (items.length >= 12) return toast('Twelve wishes is a lovely list already.');
    items.push({
      name,
      note: document.getElementById('itemNote').value.trim(),
      price: document.getElementById('itemPrice').value.trim()
    });
    document.getElementById('itemName').value = '';
    document.getElementById('itemNote').value = '';
    document.getElementById('itemPrice').value = '';
    save(); render();
    document.getElementById('itemName').focus();
  });

  let shared = null;
  document.getElementById('shareListBtn').addEventListener('click', async () => {
    if (!items.length) return toast('Add at least one wish first.');
    const owner = ownerInput.value.trim() || 'A friend';
    try { localStorage.setItem('deco:name', owner); } catch (e) {}
    try {
      const d = await api('/wishlists', { method: 'POST', body: { owner, items } });
      shared = location.origin + '/w/' + d.code;
      document.getElementById('listLink').textContent = shared.replace(/^https?:\/\//, '');
      document.getElementById('shareRow').hidden = false;
      toast('Shared list ready — send it round!');
    } catch (err) {
      toast(err.message || 'Could not create the list.');
    }
  });

  document.getElementById('copyListBtn').addEventListener('click', async () => {
    if (!shared) return;
    toast(await copy(shared) ? 'Link copied' : 'Copy failed');
  });
  document.getElementById('listOpen').addEventListener('click', () => { if (shared) location.href = shared; });
  document.getElementById('listWa').addEventListener('click', () => {
    if (!shared) return;
    const name = ownerInput.value.trim() || 'my';
    window.open('https://wa.me/?text=' + encodeURIComponent(`My Christmas wish list 🎁 — claim something if you like: ${shared}`), '_blank', 'noopener');
  });
  document.getElementById('listTg').addEventListener('click', () => {
    if (!shared) return;
    window.open('https://t.me/share/url?url=' + encodeURIComponent(shared) + '&text=' + encodeURIComponent('My Christmas wish list'), '_blank', 'noopener');
  });

  render();
})();
