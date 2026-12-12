/* Deco My Tree — Send a gift (composer) */
(function () {
  'use strict';
  const { toast, api, copy } = window.DM;
  DMChrome.mount({});
  document.querySelectorAll('[data-icon]').forEach(el => { el.innerHTML = DM.icon(el.dataset.icon); });

  const GIFTS = [
    ['cozy', '🧣', 'A cosy scarf'], ['cocoa', '☕', 'A mug of cocoa'], ['cookies', '🍪', 'A tin of cookies'],
    ['star', '⭐', 'A little star'], ['tree', '🎄', 'A tiny tree'], ['letter', '💌', 'A long letter'],
    ['candle', '🕯️', 'A warm candle'], ['music', '🎵', 'A song for you'], ['mittens', '🧤', 'Warm mittens'],
    ['hug', '🤗', 'An enormous hug'], ['book', '📚', 'A book to read'], ['gift', '🎁', 'A mystery gift']
  ];
  let picked = null;

  const grid = document.getElementById('giftGrid');
  grid.innerHTML = GIFTS.map(([id, emoji, name]) => `
    <button type="button" class="gift-tile" data-gift="${id}">
      <span class="g-emoji">${emoji}</span><span class="g-name">${name}</span>
    </button>`).join('');

  grid.addEventListener('click', e => {
    const b = e.target.closest('[data-gift]');
    if (!b) return;
    picked = GIFTS.find(g => g[0] === b.dataset.gift);
    grid.querySelectorAll('.gift-tile').forEach(t => t.classList.toggle('selected', t === b));
    document.getElementById('previewName').textContent = picked[2];
    document.getElementById('previewSub').textContent = 'Wrapped and ready — fill in who it is for.';
    document.getElementById('previewEmoji').textContent = picked[1];
    const box = document.getElementById('previewBox');
    box.classList.remove('open');
    const reveal = document.getElementById('previewReveal');
    reveal.classList.remove('show');
    setTimeout(() => box.classList.add('open'), 250);
    setTimeout(() => reveal.classList.add('show'), 750);
  });

  const note = document.getElementById('giftNote');
  const noteCount = document.getElementById('giftNoteCount');
  note.addEventListener('input', () => { noteCount.textContent = note.value.length + '/400'; });

  let giftUrl = null;
  document.getElementById('wrapGift').addEventListener('click', async () => {
    if (!picked) return toast('Pick a gift first.');
    const to = document.getElementById('giftTo').value.trim();
    if (!to) return toast('Who is this gift for?');
    try {
      const d = await api('/gifts', {
        method: 'POST',
        body: {
          to, from: document.getElementById('giftFrom').value.trim(),
          note: note.value.trim(), gift: picked[0]
        }
      });
      giftUrl = location.origin + '/g/' + d.code;
      document.getElementById('giftLink').textContent = giftUrl.replace(/^https?:\/\//, '');
      document.getElementById('giftShareRow').hidden = false;
      toast('Wrapped! Send the link 🎁');
    } catch (err) {
      toast(err.message || 'Could not wrap this gift.');
    }
  });

  document.getElementById('copyGiftBtn').addEventListener('click', async () => {
    if (!giftUrl) return;
    toast(await copy(giftUrl) ? 'Link copied' : 'Copy failed');
  });
  document.getElementById('giftWa').addEventListener('click', () => {
    if (!giftUrl) return;
    window.open('https://wa.me/?text=' + encodeURIComponent('A little gift for you 🎁 ' + giftUrl), '_blank', 'noopener');
  });
  document.getElementById('giftTg').addEventListener('click', () => {
    if (!giftUrl) return;
    window.open('https://t.me/share/url?url=' + encodeURIComponent(giftUrl) + '&text=' + encodeURIComponent('A little gift for you'), '_blank', 'noopener');
  });
  document.getElementById('giftOpen').addEventListener('click', () => { if (giftUrl) location.href = giftUrl; });
})();
