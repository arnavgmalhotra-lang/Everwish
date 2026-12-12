/* Deco My Tree — admin console (token gated) */
(function () {
  'use strict';
  const { escapeHtml, toast } = window.DM;
  DMChrome.mount({});

  const KEY = 'deco:admin';
  let token = '';
  try { token = localStorage.getItem(KEY) || ''; } catch (e) {}

  const $ = id => document.getElementById(id);
  const gate = $('gate'), body = $('admBody');

  async function adminApi(path, opts) {
    opts = opts || {};
    const res = await fetch('/api/admin' + path, {
      method: opts.method || 'GET',
      headers: { 'x-admin-token': token, 'Content-Type': 'application/json' }
    });
    if (res.status === 401) throw new Error('Wrong admin token.');
    if (!res.ok) throw new Error('Admin request failed (' + res.status + ').');
    return res.json();
  }

  function statCard(label, value) {
    return `<div class="stat"><b>${value}</b><span>${label}</span></div>`;
  }

  async function load() {
    const d = await adminApi('/overview');
    const s = d.stats;
    $('admStats').innerHTML = [
      statCard('trees', s.trees), statCard('wishes', s.wishes),
      statCard('feedback', s.feedback), statCard('gifts', s.gifts),
      statCard('santa draws', s.santa), statCard('wish lists', s.wishlists),
      statCard('open trees', s.openTrees), statCard('storage', s.storage),
      statCard('wishes open', s.openNow ? 'yes' : 'Dec 25')
    ].join('');

    $('admTrees').innerHTML = d.trees.length ? d.trees.map(t => `
      <div class="mini-row" style="cursor:default">
        <span class="mr-tree">${DecoArt.treeSVG({ style: t.style, topper: t.topper })}</span>
        <span class="mr-body">
          <span class="mr-title">${escapeHtml(t.name)}</span>
          <span class="mr-sub">by ${escapeHtml(t.owner)} · ${t.wishes} wishes · ${new Date(t.createdAt).toLocaleDateString()}${t.autoOpen ? ' · force-open' : ''}${t.hasOwner ? '' : ' · legacy'}</span>
        </span>
        <span style="display:flex;gap:6px;flex-wrap:wrap">
          <a class="chip-btn" href="/t/${encodeURIComponent(t.code)}" target="_blank" rel="noopener">Open</a>
          <button class="chip-btn" data-wishes="${encodeURIComponent(t.code)}">Wishes</button>
          <button class="chip-btn" data-open="${encodeURIComponent(t.code)}">${t.autoOpen ? 'Re-seal' : 'Open now'}</button>
          <button class="chip-btn" data-del="${encodeURIComponent(t.code)}" style="color:var(--berry)">Delete</button>
        </span>
      </div>`).join('') : '<p class="muted small">No trees yet.</p>';

    $('admTrees').querySelectorAll('[data-wishes]').forEach(b => b.addEventListener('click', async () => {
      const code = b.dataset.wishes;
      const w = await adminApi('/trees/' + code + '/wishes');
      const rows = w.wishes.map(x => `
        <div class="assign-row" style="align-items:flex-start">
          <span style="flex:1;min-width:0">
            <b>${escapeHtml(x.from)}</b> · ${escapeHtml(x.ornament)}${x.public ? ' · public' : ''}${x.anonymous ? ' · anonymous' : ''}<br>
            <span style="font-family:var(--serif);font-style:italic;color:var(--ink-soft)">${escapeHtml(x.message)}</span>
          </span>
        </div>`).join('') || '<p class="muted small">No wishes on this tree.</p>';
      DM.openModal(`<h2>${escapeHtml(w.tree.name)}</h2><p class="muted small">All ${w.wishes.length} wishes — owner-only view.</p><div class="assign-grid">${rows}</div>`);
    }));

    $('admTrees').querySelectorAll('[data-open]').forEach(b => b.addEventListener('click', async () => {
      try {
        await adminApi('/trees/' + b.dataset.open + '/open', { method: 'POST' });
        toast('Tree opening toggled');
        load();
      } catch (e) { toast(e.message); }
    }));

    $('admTrees').querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', async () => {
      if (!confirm('Delete this tree and all its wishes? This cannot be undone.')) return;
      try {
        await adminApi('/trees/' + b.dataset.del, { method: 'DELETE' });
        toast('Tree deleted');
        load();
      } catch (e) { toast(e.message); }
    }));

    const f = await adminApi('/feedback');
    $('admFeedback').innerHTML = f.feedback.length ? f.feedback.map(x => `
      <div class="mini-row" style="cursor:default">
        <span class="mr-body">
          <span class="mr-title">${escapeHtml(x.kind)} · ${escapeHtml(x.name || 'Anonymous')}</span>
          <span class="mr-sub">${escapeHtml(x.message)}</span>
          <span class="mr-sub">${new Date(x.createdAt).toLocaleString()}${x.email ? ' · ' + escapeHtml(x.email) : ''}</span>
        </span>
      </div>`).join('') : '<p class="muted small">No feedback yet.</p>';
  }

  async function unlock(tok) {
    token = tok;
    try {
      await load();
      try { localStorage.setItem(KEY, token); } catch (e) {}
      gate.hidden = true; body.hidden = false;
    } catch (e) {
      toast(e.message || 'Could not unlock.');
      gate.hidden = false; body.hidden = true;
    }
  }

  $('admGo').addEventListener('click', () => unlock($('admToken').value.trim()));
  $('admToken').addEventListener('keydown', e => { if (e.key === 'Enter') unlock($('admToken').value.trim()); });
  $('admRefresh').addEventListener('click', () => load().then(() => toast('Refreshed')).catch(e => toast(e.message)));
  $('admExport').addEventListener('click', () => {
    // fetch with the header, then save as a file
    fetch('/api/admin/export', { headers: { 'x-admin-token': token } })
      .then(r => r.ok ? r.blob() : Promise.reject(new Error('Export failed')))
      .then(blob => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'deco-my-tree-backup-' + new Date().toISOString().slice(0, 10) + '.json';
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
        toast('Backup downloaded');
      })
      .catch(e => toast(e.message));
  });

  if (token) { $('admToken').value = token; unlock(token); }
})();
