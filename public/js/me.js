/* Deco My Tree — My trees & account */
(function () {
  'use strict';
  const { api, toast, escapeHtml, myCodes } = window.DM;
  DMChrome.mount({ active: 'me' });

  const avatars = ['🎅', '🎄', '⛄', '🦌', '🧝', '🐧', '🕯️', '🎁'];
  let cur = '🎅';
  try { cur = localStorage.getItem('deco:avatar') || '🎅'; } catch (e) {}

  const preview = document.getElementById('avatarPreview');
  preview.textContent = cur;
  const picks = document.getElementById('avatarPicks');
  picks.innerHTML = avatars.map(a => `<button class="avatar-pick ${a === cur ? 'selected' : ''}" data-avatar="${a}">${a}</button>`).join('');
  picks.addEventListener('click', e => {
    const b = e.target.closest('[data-avatar]');
    if (!b) return;
    cur = b.dataset.avatar;
    preview.textContent = cur;
    picks.querySelectorAll('.avatar-pick').forEach(p => p.classList.toggle('selected', p === b));
    try { localStorage.setItem('deco:avatar', cur); } catch (e) {}
    toast('Avatar saved');
  });

  const nameInput = document.getElementById('displayName');
  try { nameInput.value = localStorage.getItem('deco:name') || ''; } catch (e) {}
  document.getElementById('saveName').addEventListener('click', () => {
    try { localStorage.setItem('deco:name', nameInput.value.trim()); } catch (e) {}
    toast('Name saved — it will prefill your trees and wishes');
  });

  const listEl = document.getElementById('myTrees');
  const codes = myCodes();
  if (!codes.length) {
    listEl.innerHTML = '<p class="muted small">No trees on this device yet. Anything you create shows up here.</p>';
    return;
  }
  Promise.all(codes.map(c => api('/trees/' + encodeURIComponent(c)).then(d => d.tree).catch(() => null)))
    .then(trees => {
      const ok = trees.filter(Boolean).sort((a, b) => b.createdAt - a.createdAt);
      if (!ok.length) {
        listEl.innerHTML = '<p class="muted small">No trees on this device yet.</p>';
        return;
      }
      listEl.innerHTML = ok.map(t => `
        <a class="mini-row" href="/t/${encodeURIComponent(t.code)}">
          <span class="mr-tree">${DecoArt.treeSVG({ style: t.style, topper: t.topper })}</span>
          <span class="mr-body">
            <span class="mr-title">${escapeHtml(t.name)}</span>
            <span class="mr-sub">${t.wishCount == null ? 'Wishes' : t.wishCount + (t.wishCount === 1 ? ' wish' : ' wishes')} · opens Dec 25${t.private ? ' · private' : ''}${t.paused ? ' · paused' : ''}</span>
          </span>
          <span class="mr-go" data-icon="chev"></span>
        </a>`).join('');
      listEl.querySelectorAll('[data-icon]').forEach(el => { el.innerHTML = DM.icon('chev'); });
    });
})();
