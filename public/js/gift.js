/* Deco My Tree — Gift unwrap page */
(function () {
  'use strict';
  const { api } = window.DM;
  DMChrome.mount({});

  const code = location.pathname.split('/')[2];
  const GIFTS = {
    cozy: '🧣', cocoa: '☕', cookies: '🍪', star: '⭐', tree: '🎄', letter: '💌',
    candle: '🕯️', music: '🎵', mittens: '🧤', hug: '🤗', book: '📚', gift: '🎁'
  };
  const box = document.getElementById('giftBox');
  const reveal = document.getElementById('giftReveal');
  let opened = false, data = null;

  function unwrap() {
    if (opened || !data) return;
    opened = true;
    box.classList.add('open');
    document.getElementById('giftHint').textContent = '🎉';
    setTimeout(() => {
      reveal.hidden = false;
      requestAnimationFrame(() => reveal.classList.add('show'));
    }, 420);
  }

  box.addEventListener('click', unwrap);
  box.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') unwrap(); });

  api('/gifts/' + encodeURIComponent(code)).then(d => {
    data = d;
    document.getElementById('giftHead').textContent = `A gift for ${d.to}`;
    document.getElementById('giftName').textContent = `From ${d.from}`;
    document.getElementById('giftSub').textContent = 'Tap the box to unwrap it.';
    document.getElementById('giftEmoji').textContent = GIFTS[d.gift] || '🎁';
    document.getElementById('giftTitle').textContent = `${d.to}, this one’s for you`;
    document.getElementById('giftMeta').textContent = `Sent quietly by ${d.from} · unwrapped on screen only`;
    document.getElementById('giftNote').textContent = d.note ? `“${d.note}”` : 'No note — some gifts speak for themselves.';
  }).catch(() => {
    document.getElementById('giftHead').textContent = 'This gift drifted away';
    document.getElementById('giftSub').textContent = 'The link may be mistyped. Ask for a fresh one?';
    box.style.opacity = '.4';
    box.style.pointerEvents = 'none';
    document.getElementById('giftHint').textContent = '';
  });

  document.getElementById('giftAgain').addEventListener('click', () => { location.href = '/gifts'; });
})();
