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
    if (!res.ok) { const data = await res.json().catch(() => ({})); throw new Error(data.error || 'Admin request failed (' + res.status + ').'); }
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
      statCard('open trees', s.openTrees), statCard('reports', s.reports), statCard('storage', s.storage),
      statCard('wishes open', s.openNow ? 'yes' : 'Dec 25')
    ].join('');

    $('admTrees').innerHTML = d.trees.length ? d.trees.map(t => `
      <div class="mini-row" style="cursor:default">
        <span class="mr-tree">${DecoArt.treeSVG({ style: t.style, topper: t.topper })}</span>
        <span class="mr-body">
          <span class="mr-title">${escapeHtml(t.name)}</span>
          <span class="mr-sub">by ${escapeHtml(t.owner)} · ${t.wishes} ${t.wishes === 1 ? 'wish' : 'wishes'}${t.pending ? ' · ' + t.pending + ' pending' : ''} · ${new Date(t.createdAt).toLocaleDateString()}${t.autoOpen ? ' · force-open' : ''}${t.hasOwner ? '' : ' · legacy'}${t.private ? ' · private' : ''}${t.paused ? ' · paused' : ''}${t.moderated ? ' · moderated' : ''}</span>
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

    await loadMusic();
    let rep = { reports: [] }, repError = '';
    try { rep = await adminApi('/reports'); } catch (e) { repError = e.message || 'Could not load reports.'; }
    const REASONS = { harassment: 'Harassment or bullying', 'personal-info': 'Private information', spam: 'Spam or advertising', sexual: 'Sexual content', other: 'Something else' };
    $('admReports').innerHTML = repError ? `<p class="muted small">${escapeHtml(repError)}</p>` : rep.reports.length ? rep.reports.map(x => `
      <div class="mini-row report-row" style="cursor:default">
        <div class="report-body">
          <span class="mr-title"><span class="report-reason">${escapeHtml(REASONS[x.reason] || x.reason)}</span> · ${escapeHtml(x.treeName || 'deleted tree')}</span>
          <span class="mr-sub">From ${escapeHtml(x.from || 'unknown')} · ${new Date(x.createdAt).toLocaleString()}</span>
          ${x.message ? `<span class="report-text">${escapeHtml(x.message)}</span>` : '<span class="mr-sub">This wish is no longer on the tree.</span>'}
          ${x.details ? `<span class="mr-sub">Reporter note: ${escapeHtml(x.details)}</span>` : ''}
        </div>
        <span style="display:flex;gap:6px;flex-wrap:wrap">
          ${x.treeExists ? `<a class="chip-btn" href="/t/${encodeURIComponent(x.treeCode)}" target="_blank" rel="noopener">Open tree</a>` : ''}
          ${x.wishExists ? `<button class="chip-btn danger" data-report-del="${escapeHtml(x.treeCode)}/${escapeHtml(x.wishId)}">Delete wish</button>` : ''}
          <button class="chip-btn" data-report-dismiss="${escapeHtml(x.id)}">Dismiss</button>
        </span>
      </div>`).join('') : '<p class="muted small">No reported wishes.</p>';

    $('admReports').querySelectorAll('[data-report-dismiss]').forEach(b => b.addEventListener('click', async () => {
      try { await adminApi('/reports/' + encodeURIComponent(b.dataset.reportDismiss), { method: 'DELETE' }); toast('Report dismissed'); load(); }
      catch (e) { toast(e.message); }
    }));
    $('admReports').querySelectorAll('[data-report-del]').forEach(b => b.addEventListener('click', async () => {
      if (!confirm('Delete this wish from the tree? Its attachments are removed too.')) return;
      const [treeCode, wishId] = b.dataset.reportDel.split('/');
      try { await adminApi('/trees/' + encodeURIComponent(treeCode) + '/wishes/' + encodeURIComponent(wishId), { method: 'DELETE' }); toast('Wish deleted'); load(); }
      catch (e) { toast(e.message); }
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

  async function loadMusic() {
    const info = await adminApi('/music');
    $('musicStatus').textContent = info.custom ? 'Current track: ' + info.name : 'No MP3 uploaded — the original generated music is playing.';
    $('musicStorage').textContent = info.storage === 'file' ? 'This server uses local storage. On Render, uploads can disappear on redeploy or restart; configure Upstash Redis for persistence.' : 'Music is stored in Upstash.';
    $('musicSettings').hidden = !info.custom;
    $('musicPreview').hidden = !info.custom;
    if (info.custom) {
      $('musicVolume').value = Math.round(info.volume * 100);
      $('musicVolumeValue').textContent = $('musicVolume').value;
      $('musicLoop').checked = info.loop;
      const src = '/api/music/audio?v=' + encodeURIComponent(info.version);
      if ($('musicPreview').getAttribute('src') !== src) $('musicPreview').setAttribute('src', src);
    } else { $('musicPreview').pause(); $('musicPreview').removeAttribute('src'); }
  }
  async function musicRequest(method, body, headers) {
    const res = await fetch('/api/admin/music', { method, headers: { 'x-admin-token': token, ...headers }, body });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Music request failed (' + res.status + ').');
    await loadMusic();
  }
  $('musicVolume').addEventListener('input', () => { $('musicVolumeValue').textContent = $('musicVolume').value; });
  $('musicUpload').addEventListener('submit', async e => {
    e.preventDefault();
    const file = $('musicFile').files[0];
    if (!file) return;
    if (file.size > 7 * 1024 * 1024) return toast('MP3 must be 7 MB or smaller.');
    const button = e.submitter; button.disabled = true;
    try {
      await musicRequest('PUT', file, { 'Content-Type': 'application/octet-stream', 'x-music-name': encodeURIComponent(file.name) });
      $('musicFile').value = ''; toast('Music uploaded');
    } catch (err) { toast(err.message); } finally { button.disabled = false; }
  });
  $('musicSettings').addEventListener('submit', async e => {
    e.preventDefault();
    try {
      await musicRequest('PATCH', JSON.stringify({ volume: Number($('musicVolume').value) / 100, loop: $('musicLoop').checked }), { 'Content-Type': 'application/json' });
      toast('Music settings saved');
    } catch (err) { toast(err.message); }
  });
  $('musicRemove').addEventListener('click', async () => {
    if (!confirm('Remove the MP3 and restore the original music?')) return;
    try { await musicRequest('DELETE'); toast('Original music restored'); } catch (err) { toast(err.message); }
  });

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
