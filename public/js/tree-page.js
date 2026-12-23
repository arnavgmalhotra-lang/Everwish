/* Deco My Tree — tree page: 3D stage, hang wishes, sealed viewer, gifts, favourites */
(function () {
  'use strict';
  const { icon, api, toast, escapeHtml, mine, favCodes, toggleFav, treeAccess, setTreeAccess, forgetTree, flash } = window.DM;
  DMChrome.mount({ active: 'tree' });

  const boot = window.__TREE__ || { tree: null, wishes: [], open: false };
  let wishesOpen = !!boot.open;
  const el = {
    area: document.getElementById('treeArea'),
    tools: document.getElementById('treeTools'),
    sealedList: document.getElementById('sealedList'),
    wishCount: document.getElementById('wishCount'),
    title: document.getElementById('treeTitle'),
    sub: document.getElementById('treeSub'),
    eyebrow: document.getElementById('treeEyebrow'),
    note: document.getElementById('treeNote'),
    hangBtn: document.getElementById('hangBtn'),
    shareBtn: document.getElementById('shareBtn'),
    giftBtn: document.getElementById('giftBtn'),
    favBtn: document.getElementById('favBtn'),
    redecorateBtn: document.getElementById('redecorateBtn'),
    manageBtn: document.getElementById('manageBtn'),
    reviewBtn: document.getElementById('reviewBtn'),
    privacyBtn: document.getElementById('privacyBtn'),
    viewToggle: document.getElementById('viewToggle')
  };
  const isKnown = document.body.dataset.known === '1';
  const code = document.body.dataset.code;
  let isOwner = isKnown && (mine(code) || !!(boot.tree && boot.tree.isOwner));

  let tree = boot.tree || null;
  let wishes = boot.wishes || [];
  let page = 0;
  let view = '3d';
  try { view = localStorage.getItem('deco:treeview') || '3d'; } catch (e) {}
  if (!['3d', 'art', 'constellation'].includes(view)) view = '3d';
  let glView = null;
  const cameraControls = TreeViewControls.attach(document.getElementById('cameraControls'), () => glView);

  function openLabel() {
    if (!tree || !tree.scheduledOpening) return 'Dec 25';
    return new Date(tree.openDate + 'T00:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }) + ' (UTC)';
  }
  let boundaryRefresh = false;
  function renderOpening() {
    if (!tree) return;
    const label = openLabel();
    const pill = document.getElementById('openPill');
    const hint = document.getElementById('sealedHint');
    const countdown = document.getElementById('treeCountdown');
    const reveal = document.getElementById('revealWishes');
    const calendar = document.getElementById('openingCalendar');
    if (pill) pill.textContent = wishesOpen ? 'wishes open' : 'opens ' + label;
    if (hint) hint.textContent = wishesOpen ? 'Tap an ornament to read any wish available to you.' : 'Sealed until ' + label + ' — you can see who sent each one, not what it says.';
    if (reveal) reveal.hidden = !(isOwner && wishesOpen && wishes.some(w => w.opened));
    if (calendar) calendar.hidden = !tree.scheduledOpening || wishesOpen;
    if (!countdown) return;
    countdown.hidden = !tree.scheduledOpening || wishesOpen;
    if (countdown.hidden) return;
    const remaining = Date.parse(tree.openDate + 'T00:00:00Z') - Date.now();
    if (remaining <= 0) {
      countdown.textContent = 'Opening time has arrived — checking your tree…';
      if (!boundaryRefresh) {
        boundaryRefresh = true;
        reload().finally(() => { boundaryRefresh = false; });
      }
      return;
    }
    const mins = Math.ceil(remaining / 60000);
    const days = Math.floor(mins / 1440), hours = Math.floor(mins % 1440 / 60), minutes = mins % 60;
    countdown.textContent = (days ? days + 'd ' : '') + hours + 'h ' + minutes + 'm until opening · midnight UTC';
  }

  const PAGE_SIZE = 12;
  // Paging follows the wishes actually listed, which is all the viewer may see.
  const pageCount = () => Math.max(1, Math.ceil(wishes.length / PAGE_SIZE));
  const countHidden = () => !!(tree && tree.hideCount) && !isOwner;

  const SCENES = ['classic', 'starry', 'hearth', 'snowglobe', 'aurora', 'moonlight'];
  const PETS = { none: '', cat: '🐈', dog: '🐕', owl: '🦉', reindeer: '🦌' };
  function applyDecorations() {
    SCENES.forEach(scene => el.area.classList.remove('tree-scene-' + scene));
    el.area.classList.add('tree-scene-' + (SCENES.includes(tree.scene) ? tree.scene : 'classic'));
    const previous = el.area.querySelector('.tree-pet');
    if (previous) previous.remove();
    const icon = PETS[tree.pet];
    if (icon) {
      const companion = document.createElement('span');
      companion.className = 'tree-pet'; companion.textContent = icon;
      companion.setAttribute('role', 'img'); companion.setAttribute('aria-label', 'Tree companion: ' + tree.pet);
      el.area.appendChild(companion);
    }
  }

  /* ------------------------------- drawing ------------------------------- */
  function drawArt() {
    const start = page * PAGE_SIZE;
    const list = wishes.slice(start, start + PAGE_SIZE);
    const ORDER = [2, 0, 4, 1, 3, 5, 7, 6, 8, 10, 9, 11];
    el.area.classList.remove('is-3d');
    if (glView) { glView.destroy(); glView = null; }
    el.area.innerHTML = DecoArt.treeSVG({ style: tree.style, topper: tree.topper, wishes: list, order: ORDER });
    el.area.querySelectorAll('.hung-orn').forEach(g => {
      g.addEventListener('click', () => openWish(g.dataset.wish));
    });
    applyDecorations();
    renderPager(wishes.length);
  }

  function draw3D() {
    el.area.classList.add('is-3d');
    el.area.innerHTML = '<canvas id="treeCanvas" aria-label="Interactive 3D tree — drag to rotate"></canvas>';
    const canvas = el.area.querySelector('#treeCanvas');
    if (glView) { glView.destroy(); glView = null; }
    glView = GL3D.createTree(canvas, {
      style: tree.style, topper: tree.topper,
      wishes: wishes.slice(0, 20).map(w => ({ id: w.id, ornament: w.ornament })),
      dist: 10.2
    });
    if (glView.fallback) { drawArt(); return; }
    applyDecorations();
    renderPager(0);
  }

  function drawConstellation() {
    el.area.classList.remove('is-3d');
    if (glView) { glView.destroy(); glView = null; }
    WishConstellation.render(el.area, wishes.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE), openWish);
    renderPager(wishes.length);
  }

  function renderPager(total) {
    const old = document.querySelector('.tree-pager');
    if (old) old.remove();
    if (!['art', 'constellation'].includes(view) || total <= PAGE_SIZE) return;
    const nav = document.createElement('div');
    nav.className = 'tree-pager';
    const pageLabel = countHidden() ? `Page ${page + 1}` : `Page ${page + 1} of ${pageCount()}`;
    nav.innerHTML = `
      <button class="chip-btn" id="prevPage" ${page === 0 ? 'disabled' : ''}>← Previous 12</button>
      <span class="pill">${pageLabel}</span>
      <button class="chip-btn" id="nextPage" ${page >= pageCount() - 1 ? 'disabled' : ''}>Next 12 →</button>`;
    el.tools.insertAdjacentElement('afterend', nav);
    nav.querySelector('#prevPage').onclick = () => { if (page > 0) { page--; draw(); } };
    nav.querySelector('#nextPage').onclick = () => { if (page < pageCount() - 1) { page++; draw(); } };
  }

  function draw() { if (view === '3d') draw3D(); else if (view === 'constellation') drawConstellation(); else drawArt(); cameraControls.update(); }

  function renderCounts() {
    const n = tree ? tree.wishCount : 0;
    el.wishCount.textContent = n == null ? 'Wishes' : `${n} ${n === 1 ? 'wish' : 'wishes'}`;
  }

  function renderSealedList() {
    const search = document.getElementById('wishSearch');
    const filter = document.getElementById('wishFilter');
    const sort = document.getElementById('wishSort');
    const visible = WishFinder.find(wishes, search.value, filter.value, sort.value);
    const results = document.getElementById('wishResults');
    results.textContent = wishes.length
      ? (countHidden() ? 'Showing wishes' : `${visible.length} of ${wishes.length} ${wishes.length === 1 ? 'wish' : 'wishes'} shown`)
      : '';
    const items = visible.map(w => {
      const mineWish = w.preview != null;
      const status = TreeManage.wishStatus(w, wishesOpen, openLabel());
      return `<li><button type="button" class="sealed-item${w.pending ? ' is-pending' : ''}" data-wish="${escapeHtml(w.id)}" title="${escapeHtml(status.title)}">
        ${DecoArt.ornamentSVG(w.ornament)}
        <span>${mineWish ? 'You' : escapeHtml(w.from)} <span class="lock">· ${escapeHtml(status.lock)}</span></span>
      </button></li>`;
    }).join('');
    el.sealedList.innerHTML = items || (wishes.length
      ? '<li class="muted">No wishes match these filters. Try another name or show all wishes.</li>'
      : '<li class="muted" style="list-style:none;font-weight:700">No ornaments yet. Be the first friend to hang a wish!</li>');
    el.sealedList.querySelectorAll('.sealed-item').forEach(li => {
      li.addEventListener('click', () => openWish(li.dataset.wish));
    });
  }

  document.getElementById('wishSearch').addEventListener('input', renderSealedList);
  document.getElementById('wishFilter').addEventListener('change', renderSealedList);
  document.getElementById('wishSort').addEventListener('change', renderSealedList);

  /* --------------------------------- modal --------------------------------- */
  let backdrop = null;
  function modal(html, onOpen) {
    const opener = backdrop ? backdrop.opener : document.activeElement;
    if (backdrop) backdrop.dismiss(false, true);
    const box = document.createElement('div');
    const photoURLs = new Set(), cleanups = new Set();
    box.opener = opener;
    box.trackPhoto = url => photoURLs.add(url);
    box.onClose = fn => cleanups.add(fn);
    box.releasePhotos = () => { cleanups.forEach(fn => fn()); cleanups.clear(); photoURLs.forEach(url => URL.revokeObjectURL(url)); photoURLs.clear(); };
    backdrop = box;
    box.className = 'modal-backdrop';
    box.innerHTML = `<div class="modal" role="dialog" aria-modal="true" tabindex="-1">
      <button class="close" aria-label="Close"><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg></button>${html}</div>`;
    document.body.appendChild(box);
    requestAnimationFrame(() => box.classList.add('open'));
    const dialog = box.querySelector('.modal');
    const heading = dialog.querySelector('h2');
    dialog.setAttribute('aria-label', heading ? heading.textContent : 'Wishbough dialog');
    let disposeFocus = () => {}, closed = false;
    const dismiss = (restore = true, immediate = false) => {
      if (closed) return; closed = true;
      disposeFocus(restore);
      box.releasePhotos();
      box.classList.remove('open');
      if (immediate) box.remove(); else setTimeout(() => box.remove(), 220);
      if (backdrop === box) backdrop = null;
      if (restore && location.hash === '#hang') history.replaceState(null, '', location.pathname);
    };
    const close = () => dismiss();
    box.dismiss = dismiss;
    box.addEventListener('click', e => { if (e.target === box) close(); });
    box.querySelector('.close').addEventListener('click', close);
    disposeFocus = DialogFocus.attach(dialog, document, close, opener);
    box.querySelectorAll('[data-icon]').forEach(n => { n.innerHTML = icon(n.dataset.icon); });
    if (onOpen) onOpen(close);
    return close;
  }

  /* ------------------------------ hang a wish ------------------------------ */
  function openHang() {
    if (tree && tree.paused) return toast('New wishes are paused on this tree.');
    if (tree && tree.full) return toast('This tree has reached its wish limit.');
    const suggested = DecoArt.ornamentIds[Math.floor(Math.random() * DecoArt.ornamentIds.length)];
    const html = `
      <h2>Hang a wish</h2>
      <p class="muted small" style="margin-bottom:8px">Pick an ornament, write something warm. It stays sealed until ${escapeHtml(openLabel())}.</p>
      <span class="label" style="margin:14px 0 2px">Choose an ornament</span>
      <div class="picker" id="ornPicker"></div>
      <div class="wish-inspiration">
        <div><b>A little inspiration</b><p class="small muted" id="wishPrompt" aria-live="polite">Stuck on what to say? Try a thoughtful prompt.</p></div>
        <label class="field"><span class="label">Prompt collection</span><select id="wishPromptCollection"><option value="general">Everyday</option><option value="birthday">Birthday</option><option value="anniversary">Anniversary</option><option value="graduation">Graduation</option><option value="friendship">Friendship</option><option value="christmas">Christmas</option><option value="other">Celebration</option></select></label>
        <button type="button" class="chip-btn" id="wishPromptNext">Show me a prompt</button>
      </div>
      <label class="field">
        <span class="label">Your wish for ${tree ? escapeHtml(tree.owner) : 'them'}</span>
        <textarea id="wishMsg" maxlength="500" placeholder="Wishing you a holiday full of good company and little joys…"></textarea>
        <span class="counter"><span>Opens ${escapeHtml(openLabel())} · you can still read your own wish</span><span id="wishCountChars">0/500</span></span>
      </label>
      <label class="field">
        <span class="label">Your name</span>
        <input type="text" id="wishFrom" maxlength="24" placeholder="e.g. Sam" autocomplete="off">
      </label>
      <label class="check"><input type="checkbox" id="wishAnon"> <span>Hide my name — show me as Anonymous <span class="muted">(even to ${tree ? escapeHtml(tree.owner) : 'them'})</span></span></label>
      <label class="check"><input type="checkbox" id="wishPublic"> <span>Let others read it once wishes open <span class="muted">(public)</span></span></label>
      <button type="button" class="chip-btn wish-preview-toggle" id="previewToggle" aria-expanded="false" aria-controls="wishPreview">Preview wish</button>
      <section class="wish-preview" id="wishPreview" aria-label="Wish preview" hidden>
        <h3>Wish preview</h3><p class="small muted">Only visible to you; nothing has been sent.</p>
        <div id="previewOrnament" class="wish-preview-ornament" aria-hidden="true"></div>
        <p><b>From: </b><span id="previewFrom"></span></p>
        <p id="previewMessage" class="wish-preview-message"></p>
        <p id="previewVisibility" class="small muted"></p>
        <p class="small muted">Any photo, voice message or video you add later follows this wish’s privacy rules.</p>
      </section>
      <section class="wish-draft" aria-label="Optional wish draft">
        <p class="small muted">Optional: save a draft on this browser only. Anyone using this browser may be able to read it. It is not sent to the tree until you hang your wish.</p>
        <div class="draft-actions"><button type="button" class="chip-btn" id="draftSave">Save draft on this device</button><button type="button" class="chip-btn" id="draftRestore">Restore saved draft</button><button type="button" class="chip-btn" id="draftDiscard">Discard saved draft</button></div>
        <p class="small muted" id="draftStatus" aria-live="polite"></p>
      </section>
      <button class="btn btn-primary btn-wide" id="hangSubmit" style="margin-top:10px">Hang my wish</button>
      <p class="small muted" style="text-align:center;margin:12px 0 0">One wish per friend per tree. After sending, open your wish to add an optional photo, voice message or video.</p>`;
    modal(html, close => {
      const modalBox = backdrop;
      let selected = suggested;
      const picker = modalBox.querySelector('#ornPicker');
      const paint = () => { picker.innerHTML = DM.pickerOrnaments(selected); };
      paint();
      picker.addEventListener('click', e => {
        const b = e.target.closest('[data-ornament]');
        if (!b) return;
        selected = b.dataset.ornament;
        picker.querySelectorAll('.pick').forEach(p => p.classList.toggle('selected', p === b));
        updatePreview();
      });
      const msg = backdrop.querySelector('#wishMsg');
      WishPrompts.attach(modalBox.querySelector('#wishPromptNext'), modalBox.querySelector('#wishPrompt'), { select: modalBox.querySelector('#wishPromptCollection'), occasion: tree && tree.occasion });
      const fromEl = backdrop.querySelector('#wishFrom');
      try { fromEl.value = localStorage.getItem('deco:name') || ''; } catch (e) {}
      const count = modalBox.querySelector('#wishCountChars');
      const anon = modalBox.querySelector('#wishAnon'), publicWish = modalBox.querySelector('#wishPublic');
      const draftStatus = modalBox.querySelector('#draftStatus');
      const preview = modalBox.querySelector('#wishPreview'), previewToggle = modalBox.querySelector('#previewToggle');
      function updatePreview() {
        if (preview.hidden) return;
        const d = WishPreview.details({ message: msg.value, from: fromEl.value, anonymous: anon.checked, public: publicWish.checked });
        modalBox.querySelector('#previewFrom').textContent = d.from;
        modalBox.querySelector('#previewMessage').textContent = d.message || 'Your wish will appear here.';
        modalBox.querySelector('#previewVisibility').textContent = d.visibility;
        modalBox.querySelector('#previewOrnament').innerHTML = DecoArt.ornamentSVG(selected);
      }
      previewToggle.addEventListener('click', () => {
        preview.hidden = !preview.hidden;
        previewToggle.setAttribute('aria-expanded', String(!preview.hidden));
        previewToggle.textContent = preview.hidden ? 'Preview wish' : 'Hide preview';
        updatePreview();
      });
      msg.addEventListener('input', updatePreview);
      fromEl.addEventListener('input', updatePreview);
      anon.addEventListener('change', updatePreview);
      publicWish.addEventListener('change', updatePreview);
      // Accessing localStorage itself may throw in restricted browser contexts.
      function storage() { try { return window.localStorage; } catch (e) { return null; } }
      const updateCount = () => { count.textContent = msg.value.length + '/500'; };
      msg.addEventListener('input', updateCount);
      modalBox.querySelector('#draftSave').addEventListener('click', () => {
        const ok = WishDrafts.save(storage(), code, { message: msg.value, from: fromEl.value, ornament: selected, anonymous: anon.checked, public: publicWish.checked });
        draftStatus.textContent = ok ? 'Draft saved on this browser. It has not been sent.' : 'Could not save here. Browser storage may be blocked or full.';
      });
      modalBox.querySelector('#draftRestore').addEventListener('click', () => {
        const result = WishDrafts.read(storage(), code, DecoArt.ornamentIds);
        if (result.error) { draftStatus.textContent = result.error; return; }
        if (!result.draft) { draftStatus.textContent = 'No saved draft for this tree on this browser.'; return; }
        if (msg.value && !confirm('Replace the current message and settings with your saved draft?')) return;
        const d = result.draft; msg.value = d.message; fromEl.value = d.from; selected = d.ornament; anon.checked = d.anonymous; publicWish.checked = d.public;
        paint(); updateCount(); updatePreview(); draftStatus.textContent = 'Draft restored. Check its privacy setting before hanging your wish.'; msg.focus();
      });
      modalBox.querySelector('#draftDiscard').addEventListener('click', () => {
        if (!confirm('Discard the saved draft on this browser? Your current writing will remain in the form.')) return;
        draftStatus.textContent = WishDrafts.discard(storage(), code) ? 'Saved draft discarded. Your current writing is still here.' : 'Could not remove the saved draft from browser storage.';
      });
      msg.focus();
      const submit = modalBox.querySelector('#hangSubmit');
      const draftButtons = modalBox.querySelectorAll('#draftSave, #draftRestore, #draftDiscard');
      submit.addEventListener('click', async () => {
        const message = msg.value.trim();
        if (!message) { msg.focus(); return toast('Write a wish first.'); }
        if (wishes.some(w => w.preview != null)) return toast('You already hung a wish on this tree.');
        submit.disabled = true;
        draftButtons.forEach(button => { button.disabled = true; });
        submit.textContent = 'Hanging your ornament…';
        try {
          const sent = await api(`/trees/${encodeURIComponent(code)}/wishes`, {
            method: 'POST',
            body: {
              message, ornament: selected,
              from: fromEl.value.trim(),
              anonymous: anon.checked,
              public: publicWish.checked
            }
          });
          const draftRemoved = WishDrafts.discard(storage(), code);
          close();
          const pending = !!(sent.wish && sent.wish.pending);
          toast((pending ? 'Your wish was sent — it appears once the tree owner approves it.' : 'Your ornament is hanging! 🎄') +
            (draftRemoved ? '' : ' The local draft could not be removed.'));
          await reload();
          if (glView && !glView.fallback) glView.setWishes(wishes.slice(0, 20).map(w => ({ id: w.id, ornament: w.ornament })));
          maybeCelebrate();
        } catch (err) {
          toast(err.message || 'Could not hang your wish.');
          submit.disabled = false;
          draftButtons.forEach(button => { button.disabled = false; });
          submit.textContent = 'Hang my wish';
        }
      });
    });
  }

  function maybeCelebrate() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    for (let i = 0; i < 14; i++) {
      const s = document.createElement('span');
      s.className = 'spark-bit';
      s.textContent = '✦';
      s.style.left = (42 + Math.random() * 16) + 'vw';
      s.style.top = (24 + Math.random() * 26) + 'vh';
      s.style.color = '#F5CE86';
      s.style.transition = 'transform 1.1s ease, opacity 1.1s ease';
      document.body.appendChild(s);
      requestAnimationFrame(() => {
        s.style.transform = `translate(${(Math.random() - .5) * 180}px, ${60 + Math.random() * 90}px) rotate(${Math.random() * 180}deg)`;
        s.style.opacity = '0';
      });
      setTimeout(() => s.remove(), 1300);
    }
  }

  // Private trees: every attachment request carries the unlock token too.
  const accessHeaders = () => { const access = treeAccess(code); return access ? { 'x-tree-access': access } : {}; };
  const MEDIA_EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'audio/webm': 'webm', 'audio/ogg': 'ogg', 'audio/wav': 'wav', 'audio/mp4': 'm4a', 'audio/mpeg': 'mp3', 'video/webm': 'webm', 'video/mp4': 'mp4' };
  // Offer the media a visitor is already allowed to see as a file download.
  function addDownload(box, afterSelector, url, type, name, label) {
    const anchor = box.querySelector(afterSelector);
    if (!anchor) return;
    const link = document.createElement('a');
    link.className = 'chip-btn media-download';
    link.href = url;
    link.download = name + '.' + (MEDIA_EXT[type] || 'bin');
    link.textContent = label;
    anchor.insertAdjacentElement('afterend', link);
  }

  async function photoRequest(wid, method, file) {
    const res = await fetch(`/api/trees/${encodeURIComponent(code)}/wishes/${encodeURIComponent(wid)}/photo`, {
      method, headers: { 'x-deco-token': DM.deviceToken(), ...accessHeaders(), ...(file ? { 'Content-Type': 'application/octet-stream' } : {}) }, body: file || undefined
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error || 'Photo request failed. Please try again.');
    }
    return res;
  }

  async function voiceRequest(wid, method, file) {
    const res = await fetch(`/api/trees/${encodeURIComponent(code)}/wishes/${encodeURIComponent(wid)}/voice`, {
      method, headers: { 'x-deco-token': DM.deviceToken(), ...accessHeaders(), ...(file ? { 'Content-Type': 'application/octet-stream' } : {}) }, body: file || undefined
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error || 'Voice request failed. Please try again.');
    }
    return res;
  }

  async function videoRequest(wid, method, file) {
    const res = await fetch(`/api/trees/${encodeURIComponent(code)}/wishes/${encodeURIComponent(wid)}/video`, {
      method, headers: { 'x-deco-token': DM.deviceToken(), ...accessHeaders(), ...(file ? { 'Content-Type': 'application/octet-stream' } : {}) }, body: file || undefined
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error || 'Video request failed. Please try again.');
    }
    return res;
  }

  /* -------------------------- report, approve, delete ------------------------ */
  function reportFormHtml() {
    return `<form class="wish-report" id="wishReportForm" hidden>
      <label class="field"><span class="label">Why are you reporting this wish?</span><select id="reportReason">${TreeManage.reportOptions('')}</select></label>
      <label class="field"><span class="label">Anything else? (optional)</span><textarea id="reportDetails" maxlength="300" rows="3" placeholder="Up to 300 characters"></textarea></label>
      <div class="response-actions"><button type="button" class="btn btn-ghost btn-sm" id="reportSend">Send report</button></div>
    </form>`;
  }
  function wireReport(box, wid) {
    const toggle = box.querySelector('#wishReportToggle'), form = box.querySelector('#wishReportForm');
    if (!toggle || !form) return;
    const status = box.querySelector('#wishActionStatus');
    toggle.addEventListener('click', () => {
      form.hidden = !form.hidden;
      toggle.setAttribute('aria-expanded', String(!form.hidden));
      if (!form.hidden) form.querySelector('#reportReason').focus();
    });
    form.querySelector('#reportSend').addEventListener('click', async () => {
      const send = form.querySelector('#reportSend');
      send.disabled = true; status.textContent = 'Sending…';
      try {
        const d = await api(`/trees/${encodeURIComponent(code)}/wishes/${encodeURIComponent(wid)}/report`, {
          method: 'POST', body: { reason: form.querySelector('#reportReason').value, details: form.querySelector('#reportDetails').value }
        });
        if (backdrop !== box) return;
        form.remove(); toggle.remove();
        status.textContent = d.already ? 'You already reported this wish. The site admin will take a look.' : 'Thank you. The site admin will take a look.';
      } catch (err) {
        if (backdrop !== box) return;
        status.textContent = err.message || 'Could not send the report.';
        send.disabled = false;
      }
    });
  }
  async function approveWish(wid, button) {
    button.disabled = true;
    try {
      await api(`/trees/${encodeURIComponent(code)}/wishes/${encodeURIComponent(wid)}/approve`, { method: 'POST' });
      toast('Wish approved — it is on the tree now');
      return true;
    } catch (err) { toast(err.message || 'Could not approve this wish.'); button.disabled = false; return false; }
  }
  async function deleteWish(wid, button, mineWish, after) {
    const question = mineWish
      ? 'Delete your wish? Its photo, voice, video and any reply are removed too. This cannot be undone.'
      : 'Delete this wish? Its attachments and any reply are removed too. This cannot be undone.';
    if (!confirm(question)) return false;
    button.disabled = true;
    try {
      await api(`/trees/${encodeURIComponent(code)}/wishes/${encodeURIComponent(wid)}`, { method: 'DELETE' });
      toast('Wish deleted');
      if (after) after();
      return true;
    } catch (err) { toast(err.message || 'Could not delete this wish.'); button.disabled = false; return false; }
  }

  /* ------------------------------- open a wish ----------------------------- */
  async function openWish(wid, sequence) {
    if (!wid) return;
    const local = wishes.find(w => w.id === wid);
    const mineWish = local && local.preview != null;
    modal(`<div class="wish-view"><div class="big-orn">${local ? DecoArt.ornamentSVG(local.ornament) : ''}</div>
      <h2 style="margin-top:6px">${local ? (mineWish ? 'Your wish' : 'From ' + escapeHtml(local.from)) : 'A wish'}</h2>
      <p class="muted" id="wishBodyLine">Opening…</p></div>`, async close => {
      const modalBox = backdrop;
      const body = modalBox.querySelector('#wishBodyLine');
      try {
        const d = await api(`/trees/${encodeURIComponent(code)}/wishes/${encodeURIComponent(wid)}`);
        if (backdrop !== modalBox) return;
        const w = d.wish;
        const reply = w.response;
        const hasPrivateAccess = Object.prototype.hasOwnProperty.call(w, 'response');
        const photoHtml = (w.hasPhoto || w.canManagePhoto || w.photoUnavailable) ? `
          <section class="wish-photo" aria-label="Wish photo">
            <h3>Wish photo</h3>
            ${w.hasPhoto ? '<p class="small muted" id="photoLoading">Loading photo…</p><img id="wishPhotoPreview" alt="Photo attached to this wish" hidden>' : ''}
            ${w.photoUnavailable ? '<p class="small muted">Photo storage is temporarily unavailable. Try again later.</p>' : ''}
            ${w.canManagePhoto ? `<p class="small muted">Add one JPEG, PNG or WebP up to 1 MB. The photo follows your wish’s privacy setting; if your wish is public, the photo becomes public when the tree opens. Photos may contain location metadata.</p>
              <label class="field"><span class="label">${w.hasPhoto ? 'Replace photo' : 'Choose a photo'}</span><input id="photoFile" type="file" accept="image/jpeg,image/png,image/webp"></label>
              <div class="response-actions"><button class="btn btn-primary btn-sm" id="photoSave" type="button">${w.hasPhoto ? 'Replace photo' : 'Upload photo'}</button>${w.hasPhoto ? '<button class="btn btn-ghost btn-sm" id="photoRemove" type="button">Remove photo</button>' : ''}</div>
              <p class="small muted">Only upload photos you have permission to share. On Render, photo uploads require Upstash storage.</p>` : ''}
            <p id="photoStatus" class="small muted" aria-live="polite"></p>
          </section>` : '';
        const voiceHtml = (w.hasVoice || w.canManageVoice || w.voiceUnavailable) ? `
          <section class="wish-voice" aria-label="Voice wish">
            <h3>Voice wish</h3>
            ${w.hasVoice ? '<button class="chip-btn" id="voiceLoad" type="button">▶ Load voice wish</button><audio id="voicePlayback" class="voice-player" controls preload="none" aria-label="Voice wish" hidden></audio>' : ''}
            ${w.voiceUnavailable ? '<p class="small muted">Voice storage is temporarily unavailable. Try again later.</p>' : ''}
            ${w.canManageVoice ? `<p class="small muted">Record up to 30 seconds or upload one audio file up to 2 MB. It follows your wish’s privacy settings: public wishes make the recording public after opening. Only record people who agree.</p>
              <div class="response-actions"><button class="chip-btn" type="button" id="voiceRecord">🎙 Record</button><button class="chip-btn" type="button" id="voiceStop" disabled>Stop recording</button></div>
              <audio id="voicePreview" class="voice-player" controls aria-label="Preview your recording" hidden></audio>
              <label class="field"><span class="label">Or choose an audio file</span><input id="voiceFile" type="file" accept="audio/webm,audio/ogg,audio/mpeg,audio/mp4,audio/wav,.mp3,.m4a,.wav,.ogg,.webm"></label>
              <div class="response-actions"><button class="btn btn-primary btn-sm" type="button" id="voiceSave">Save voice wish</button>${w.hasVoice ? '<button class="btn btn-ghost btn-sm" type="button" id="voiceRemove">Remove voice wish</button>' : ''}</div>
              <p class="small muted">Recordings stay on your device until you press Save. On Render, uploads require Upstash. Browser format support varies.</p>` : ''}
            <p id="voiceStatus" class="small muted" aria-live="polite"></p>
          </section>` : '';
        const videoHtml = (w.hasVideo || w.canManageVideo || w.videoUnavailable) ? `
          <section class="wish-video" aria-label="Video wish">
            <h3>Video wish</h3>
            ${w.hasVideo ? '<button type="button" class="chip-btn" id="videoLoad">▶ Load video wish</button><video id="videoPlayback" class="wish-video-player" controls playsinline preload="none" aria-label="Video wish" hidden></video>' : ''}
            ${w.videoUnavailable ? '<p class="small muted">Video storage is temporarily unavailable. Try again later.</p>' : ''}
            ${w.canManageVideo ? `<p class="small muted">Add one MP4 or WebM file up to 3 MB. It follows your wish’s privacy: public wishes make the video public after opening. Only share recordings with everyone’s permission.</p>
              <label class="field"><span class="label">Choose a video</span><input id="videoFile" type="file" accept="video/mp4,video/webm,.mp4,.webm"></label>
              <div class="response-actions"><button type="button" class="btn btn-primary btn-sm" id="videoSave">${w.hasVideo ? 'Replace video' : 'Upload video'}</button>${w.hasVideo ? '<button type="button" class="btn btn-ghost btn-sm" id="videoRemove">Remove video</button>' : ''}</div>
              <p class="small muted">Browser codec support varies. No captions are generated. Add a written transcript below if you wish. On Render, uploads require Upstash.</p>` : ''}
            <p id="videoStatus" class="small muted" aria-live="polite"></p>
          </section>` : '';
        const transcriptHtml = (w.canManageVoice || w.transcript) ? `
          <section class="wish-transcript" aria-label="Media transcript">
            <h3>Media transcript</h3>
            ${w.transcript ? `<p class="transcript-text">${escapeHtml(w.transcript)}</p>` : '<p class="small muted">No transcript added yet.</p>'}
            ${w.canManageVoice ? `<p class="small muted">Optionally write a transcript or description for your voice or video wish. It follows the wish’s privacy and opening rules, is not generated automatically, and remains if you replace or remove media.</p>
              <label class="field"><span class="label">Transcript (up to 2,000 characters)</span><textarea id="transcriptInput" maxlength="2000" rows="5">${escapeHtml(w.transcript || '')}</textarea></label>
              <button type="button" class="btn btn-ghost btn-sm" id="transcriptSave">Save transcript</button>
              <p id="transcriptStatus" class="small muted" aria-live="polite"></p>` : ''}
          </section>` : '';
        const reactions = ['', '❤️', '💛', '✨', '😊', '🥹'];
        const responseHtml = hasPrivateAccess ? `
          <section class="wish-response" aria-label="Private reply">
            <h3>${w.canRespond ? 'Your private reply' : 'Reply from the tree owner'}</h3>
            ${w.canRespond ? `
              <p class="small muted">Only you and the wish sender can see this reply, even if the wish is public. The sender must return on the same device/browser.</p>
              <label class="field"><span class="label">Reaction</span><select id="replyReaction">${reactions.map(r => `<option value="${escapeHtml(r)}" ${r === (reply ? reply.reaction : '') ? 'selected' : ''}>${r || 'No reaction'}</option>`).join('')}</select></label>
              <label class="field"><span class="label">Message (optional)</span><textarea id="replyMessage" maxlength="280" placeholder="Say thank you…">${escapeHtml(reply ? reply.message : '')}</textarea></label>
              <div class="response-actions"><button class="btn btn-primary btn-sm" type="button" id="replySave">Save reply</button>${reply ? '<button class="btn btn-ghost btn-sm" type="button" id="replyClear">Remove reply</button>' : ''}</div>
              <p class="small muted" id="replyStatus" aria-live="polite"></p>` :
              reply ? `<p>${escapeHtml(reply.reaction)} ${escapeHtml(reply.message).replace(/\n/g, '<br>')}</p>` : '<p class="small muted">No reply yet. Check back later.</p>'}
          </section>` : '';
        const pendingHtml = w.pending ? `<p class="wish-pending-note">${w.canApprove
          ? 'This wish is waiting for you to approve it. Only you and the sender can see it until you do.'
          : 'Your wish is waiting for the tree owner to approve it. Only you and the owner can see it.'}</p>` : '';
        const actionsHtml = (w.pending || w.canDelete || w.canReport) ? `
          <section class="wish-actions" aria-label="Wish actions">
            <div class="response-actions">
              ${w.canApprove ? '<button type="button" class="btn btn-primary btn-sm" id="wishApprove">Approve wish</button>' : ''}
              ${w.canDelete ? `<button type="button" class="btn btn-ghost btn-sm danger" id="wishDelete">${mineWish ? 'Delete my wish' : 'Delete wish'}</button>` : ''}
              ${w.canReport ? '<button type="button" class="chip-btn" id="wishReportToggle" aria-expanded="false" aria-controls="wishReportForm">Report a problem</button>' : ''}
            </div>
            ${w.canReport ? reportFormHtml() : ''}
            <p class="small muted" id="wishActionStatus" aria-live="polite"></p>
          </section>` : '';
        modalBox.querySelector('.wish-view').innerHTML = `
          <div class="big-orn">${DecoArt.ornamentSVG(w.ornament)}</div>
          <h2 style="margin-top:6px">From ${escapeHtml(w.from)}</h2>
          <p class="wish-msg">${escapeHtml(w.message).replace(/\n/g, '<br>')}</p>
          <p class="small muted">Hung with love · ${wishesOpen ? 'opened with love' : 'opens ' + escapeHtml(openLabel())}</p>
          ${pendingHtml}
          ${photoHtml}
          ${voiceHtml}
          ${videoHtml}
          ${transcriptHtml}
          ${responseHtml}
          <section class="wish-keepsake" aria-label="Save a keepsake">
            <h3>Save a keepsake</h3>
            <p class="small muted">Download this wish’s sender and text as a file on your device. Anyone with access to the file may read it. Photos, audio, video and private replies are not included.</p>
            ${w.transcript ? '<label class="check"><input type="checkbox" id="keepsakeTranscript"> <span>Include the media transcript</span></label>' : ''}
            <button type="button" class="btn btn-ghost btn-sm" id="keepsakeDownload">Download text keepsake</button>
            <p class="small muted" id="keepsakeStatus" aria-live="polite"></p>
          </section>
          ${actionsHtml}
          ${sequence && sequence.length ? '<button class="btn btn-primary btn-sm" id="nextWish">Open next wish →</button>' : ''}`;
        modalBox.querySelector('.modal').setAttribute('aria-label', 'Wish from ' + w.from);
        if (w.hasPhoto) {
          photoRequest(wid, 'GET').then(res => res.blob()).then(blob => {
            if (backdrop !== modalBox) return;
            const url = URL.createObjectURL(blob); modalBox.trackPhoto(url);
            const img = modalBox.querySelector('#wishPhotoPreview');
            img.src = url; img.hidden = false;
            addDownload(modalBox, '#wishPhotoPreview', url, blob.type, 'wishbough-photo-' + wid, '⬇ Download photo');
            modalBox.querySelector('#photoLoading').textContent = '';
          }).catch(err => {
            if (backdrop === modalBox) modalBox.querySelector('#photoLoading').textContent = err.message;
          });
        }
        const photoSave = modalBox.querySelector('#photoSave');
        const photoRemove = modalBox.querySelector('#photoRemove');
        async function changePhoto(remove) {
          const status = modalBox.querySelector('#photoStatus');
          const file = modalBox.querySelector('#photoFile').files[0];
          if (remove && !confirm('Remove this photo from your wish?')) return;
          if (!remove && !file) { status.textContent = 'Choose a photo first.'; return; }
          if (!remove && file.size > 1024 * 1024) { status.textContent = 'Photo must be 1 MB or smaller.'; return; }
          if (photoSave) photoSave.disabled = true;
          if (photoRemove) photoRemove.disabled = true;
          status.textContent = remove ? 'Removing…' : 'Uploading…';
          try {
            await photoRequest(wid, remove ? 'DELETE' : 'PUT', remove ? null : file);
            if (backdrop !== modalBox) return;
            toast(remove ? 'Photo removed' : 'Photo saved');
            close(); openWish(wid, sequence);
          } catch (err) {
            if (backdrop !== modalBox) return;
            status.textContent = err.message;
            if (photoSave) photoSave.disabled = false;
            if (photoRemove) photoRemove.disabled = false;
          }
        }
        if (photoSave) photoSave.addEventListener('click', () => changePhoto(false));
        if (photoRemove) photoRemove.addEventListener('click', () => changePhoto(true));
        modalBox.onClose(() => modalBox.querySelectorAll('audio, video').forEach(player => player.pause()));
        const voiceLoad = modalBox.querySelector('#voiceLoad');
        if (voiceLoad) voiceLoad.addEventListener('click', async () => {
          voiceLoad.disabled = true; const status = modalBox.querySelector('#voiceStatus'); status.textContent = 'Loading voice wish…';
          try {
            const blob = await (await voiceRequest(wid, 'GET')).blob();
            if (backdrop !== modalBox) return;
            const url = URL.createObjectURL(blob); modalBox.trackPhoto(url);
            const player = modalBox.querySelector('#voicePlayback'); player.src = url; player.hidden = false;
            addDownload(modalBox, '#voicePlayback', url, blob.type, 'wishbough-voice-' + wid, '⬇ Download voice wish');
            voiceLoad.hidden = true; status.textContent = 'Voice wish ready. Press play.';
          } catch (err) { if (backdrop === modalBox) { status.textContent = err.message; voiceLoad.disabled = false; } }
        });
        const voiceSave = modalBox.querySelector('#voiceSave');
        const voiceRemove = modalBox.querySelector('#voiceRemove');
        if (voiceSave) {
          let recorded = null;
          const fileInput = modalBox.querySelector('#voiceFile');
          const status = modalBox.querySelector('#voiceStatus');
          const preview = modalBox.querySelector('#voicePreview');
          const recording = VoiceRecorder.attach({
            start: modalBox.querySelector('#voiceRecord'), stop: modalBox.querySelector('#voiceStop'), status,
            onBusy: busy => { voiceSave.disabled = busy; if (voiceRemove) voiceRemove.disabled = busy; },
            onStart: () => { recorded = null; fileInput.value = ''; preview.pause(); preview.removeAttribute('src'); preview.hidden = true; },
            onClip: blob => { recorded = blob; fileInput.value = ''; const url = URL.createObjectURL(blob); modalBox.trackPhoto(url); preview.src = url; preview.hidden = false; }
          });
          modalBox.onClose(() => recording.destroy());
          fileInput.addEventListener('change', () => { recorded = null; preview.pause(); preview.removeAttribute('src'); preview.hidden = true; });
          async function changeVoice(remove) {
            if (remove && !confirm('Remove this voice wish?')) return;
            const file = recorded || fileInput.files[0];
            if (!remove && !file) { status.textContent = 'Record or choose an audio file first.'; return; }
            if (!remove && file.size > 2 * 1024 * 1024) { status.textContent = 'Voice clip must be 2 MB or smaller.'; return; }
            voiceSave.disabled = true; if (voiceRemove) voiceRemove.disabled = true;
            fileInput.disabled = true; modalBox.querySelector('#voiceRecord').disabled = true;
            status.textContent = remove ? 'Removing…' : 'Uploading…';
            try {
              await voiceRequest(wid, remove ? 'DELETE' : 'PUT', remove ? null : file);
              if (backdrop !== modalBox) return;
              toast(remove ? 'Voice wish removed' : 'Voice wish saved');
              close(); openWish(wid, sequence);
            } catch (err) { if (backdrop === modalBox) { status.textContent = err.message; voiceSave.disabled = false; if (voiceRemove) voiceRemove.disabled = false; fileInput.disabled = false; modalBox.querySelector('#voiceRecord').disabled = false; } }
          }
          voiceSave.addEventListener('click', () => changeVoice(false));
          if (voiceRemove) voiceRemove.addEventListener('click', () => changeVoice(true));
        }
        const videoLoad = modalBox.querySelector('#videoLoad');
        if (videoLoad) videoLoad.addEventListener('click', async () => {
          videoLoad.disabled = true; const status = modalBox.querySelector('#videoStatus'); status.textContent = 'Loading video wish…';
          try {
            const blob = await (await videoRequest(wid, 'GET')).blob();
            if (backdrop !== modalBox) return;
            const url = URL.createObjectURL(blob); modalBox.trackPhoto(url);
            const player = modalBox.querySelector('#videoPlayback'); player.src = url; player.hidden = false;
            addDownload(modalBox, '#videoPlayback', url, blob.type, 'wishbough-video-' + wid, '⬇ Download video');
            videoLoad.hidden = true; status.textContent = 'Video wish ready. Press play.';
          } catch (err) { if (backdrop === modalBox) { status.textContent = err.message; videoLoad.disabled = false; } }
        });
        const videoSave = modalBox.querySelector('#videoSave'), videoRemove = modalBox.querySelector('#videoRemove');
        async function changeVideo(remove) {
          const status = modalBox.querySelector('#videoStatus'), input = modalBox.querySelector('#videoFile');
          const file = input.files[0];
          if (remove && !confirm('Remove this video wish?')) return;
          if (!remove && !file) { status.textContent = 'Choose a video first.'; return; }
          if (!remove && file.size > 3 * 1024 * 1024) { status.textContent = 'Video must be 3 MB or smaller.'; return; }
          videoSave.disabled = true; input.disabled = true; if (videoRemove) videoRemove.disabled = true;
          status.textContent = remove ? 'Removing…' : 'Uploading…';
          try {
            await videoRequest(wid, remove ? 'DELETE' : 'PUT', remove ? null : file);
            if (backdrop !== modalBox) return;
            toast(remove ? 'Video removed' : 'Video wish saved'); close(); openWish(wid, sequence);
          } catch (err) {
            if (backdrop !== modalBox) return;
            status.textContent = err.message; videoSave.disabled = false; input.disabled = false; if (videoRemove) videoRemove.disabled = false;
          }
        }
        if (videoSave) videoSave.addEventListener('click', () => changeVideo(false));
        if (videoRemove) videoRemove.addEventListener('click', () => changeVideo(true));
        modalBox.querySelector('#keepsakeDownload').addEventListener('click', () => {
          const status = modalBox.querySelector('#keepsakeStatus');
          let url;
          try {
            const checkbox = modalBox.querySelector('#keepsakeTranscript');
            const content = WishKeepsake.build(w, !!checkbox && checkbox.checked);
            url = URL.createObjectURL(new Blob([content], { type: 'text/plain;charset=utf-8' }));
            const link = document.createElement('a'); link.href = url; link.download = 'wishbough-wish.txt';
            document.body.appendChild(link); link.click(); link.remove();
            setTimeout(() => URL.revokeObjectURL(url), 2000);
            status.textContent = 'Download started. Keep the file somewhere safe.';
          } catch (err) {
            if (url) URL.revokeObjectURL(url);
            status.textContent = 'Could not start the download. You can copy the wish text instead.';
          }
        });
        const transcriptSave = modalBox.querySelector('#transcriptSave');
        if (transcriptSave) transcriptSave.addEventListener('click', async () => {
          const input = modalBox.querySelector('#transcriptInput'), status = modalBox.querySelector('#transcriptStatus');
          transcriptSave.disabled = true; input.disabled = true; status.textContent = 'Saving…';
          try {
            await api(`/trees/${encodeURIComponent(code)}/wishes/${encodeURIComponent(wid)}/transcript`, { method: 'PUT', body: { transcript: input.value } });
            if (backdrop !== modalBox) return;
            toast(input.value.trim() ? 'Transcript saved' : 'Transcript removed'); close(); openWish(wid, sequence);
          } catch (err) {
            if (backdrop !== modalBox) return;
            status.textContent = err.message || 'Could not save transcript.'; transcriptSave.disabled = false; input.disabled = false;
          }
        });
        const saveReply = modalBox.querySelector('#replySave');
        const removeReply = modalBox.querySelector('#replyClear');
        async function sendReply(remove) {
          if (remove && !confirm('Remove this private reply?')) return;
          const status = modalBox.querySelector('#replyStatus');
          if (saveReply) saveReply.disabled = true;
          if (removeReply) removeReply.disabled = true;
          status.textContent = 'Saving…';
          try {
            await api(`/trees/${encodeURIComponent(code)}/wishes/${encodeURIComponent(wid)}/response`, {
              method: 'PUT', body: { reaction: remove ? '' : modalBox.querySelector('#replyReaction').value, message: remove ? '' : modalBox.querySelector('#replyMessage').value }
            });
            if (backdrop !== modalBox) return;
            toast(remove ? 'Reply removed' : 'Private reply saved');
            close(); openWish(wid, sequence);
          } catch (err) {
            if (backdrop !== modalBox) return;
            status.textContent = err.message || 'Could not save your reply.';
            if (saveReply) saveReply.disabled = false;
            if (removeReply) removeReply.disabled = false;
          }
        }
        if (saveReply) saveReply.addEventListener('click', () => sendReply(false));
        if (removeReply) removeReply.addEventListener('click', () => sendReply(true));
        const approveBtn = modalBox.querySelector('#wishApprove');
        if (approveBtn) approveBtn.addEventListener('click', async () => {
          if (backdrop !== modalBox) return;
          if (await approveWish(wid, approveBtn)) { close(); await reload(); }
        });
        const deleteBtn = modalBox.querySelector('#wishDelete');
        if (deleteBtn) deleteBtn.addEventListener('click', async () => {
          if (backdrop !== modalBox) return;
          if (await deleteWish(wid, deleteBtn, mineWish, close)) await reload();
        });
        wireReport(modalBox, wid);
        const nextWish = modalBox.querySelector('#nextWish');
        if (nextWish) nextWish.addEventListener('click', () => { close(); openWish(sequence[0], sequence.slice(1)); });
      } catch (err) {
        if (backdrop !== modalBox) return;
        // A sealed or private wish can still be reported by someone who is not its sender,
        // and the owner can remove it without ever reading it.
        const reportHtml = !mineWish && local && local.pending !== true ? `
          <section class="wish-actions" aria-label="Wish actions">
            <div class="response-actions"><button type="button" class="chip-btn" id="wishReportToggle" aria-expanded="false" aria-controls="wishReportForm">Report a problem</button></div>
            ${reportFormHtml()}
            <p class="small muted" id="wishActionStatus" aria-live="polite"></p>
          </section>` : '';
        const ownerDeleteHtml = isOwner && local ? `
          <section class="wish-actions" aria-label="Wish actions">
            <div class="response-actions"><button type="button" class="btn btn-ghost btn-sm danger" id="wishDelete">Delete wish</button></div>
          </section>` : '';
        const showSealed = err.status === 403 && !(err.data && err.data.locked);
        if (showSealed && err.data && err.data.sealed === false) {
          body.outerHTML = `<p class="muted">This wish is private to the tree owner and its sender.</p>${ownerDeleteHtml}${reportHtml}`;
        } else if (showSealed) {
          body.outerHTML = `
            <div class="badge-sealed">SEALED<br>UNTIL<br>OPENING</div>
            <p style="font-weight:700;color:var(--ink-soft)">This wish from <b>${escapeHtml(err.data && err.data.from ? err.data.from : 'a friend')}</b> is sealed until ${escapeHtml(openLabel())}.</p>
            <p class="small muted">Only the person who wrote it can read it before then.</p>
            ${ownerDeleteHtml}
            ${reportHtml}`;
        } else if (err.status === 403) {
          body.textContent = 'This tree is private. Enter its passcode to visit.';
        } else {
          body.textContent = err.message || 'This wish could not be opened.';
        }
        if (showSealed) {
          wireReport(modalBox, wid);
          const sealedDelete = modalBox.querySelector('#wishDelete');
          if (sealedDelete) sealedDelete.addEventListener('click', async () => {
            if (backdrop !== modalBox) return;
            if (await deleteWish(wid, sealedDelete, false, close)) await reload();
          });
        }
      }
    });
  }

  /* -------------------------------- actions -------------------------------- */
  el.hangBtn.addEventListener('click', openHang);
  const calendarButton = document.getElementById('openingCalendar');
  if (calendarButton) calendarButton.addEventListener('click', () => {
    if (!tree || !tree.scheduledOpening) return;
    const start = new Date(tree.openDate + 'T00:00:00Z');
    const stamp = d => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    const uid = encodeURIComponent(code) + '-' + start.getTime() + '@wishbough';
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Wishbough//Opening//EN', 'BEGIN:VEVENT', 'UID:' + uid, 'DTSTAMP:' + stamp(new Date()), 'DTSTART:' + stamp(start), 'DTEND:' + stamp(new Date(start.getTime() + 1800000)), 'SUMMARY:Your Wishbough wishes open', 'BEGIN:VALARM', 'TRIGGER:-PT0M', 'ACTION:DISPLAY', 'DESCRIPTION:Your wishes are ready', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'];
    const url = URL.createObjectURL(new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' }));
    const a = document.createElement('a'); a.href = url; a.download = 'wishbough-opening.ics'; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    toast('Calendar file downloaded — import it to set a reminder.');
  });
  const revealButton = document.getElementById('revealWishes');
  if (revealButton) revealButton.addEventListener('click', () => {
    const readable = wishes.filter(w => w.opened).map(w => w.id);
    if (readable.length) openWish(readable[0], readable.slice(1));
  });

  el.shareBtn.addEventListener('click', () => {
    const url = TreeSharing.link(location.origin, code);
    modal(`<h2>Invite friends</h2>
      <p class="muted">Personalize your invitation, then share it with people you choose.</p>
      <label class="field"><span class="label">Invitation message</span><textarea id="inviteText" rows="4" maxlength="500"></textarea></label>
      <label class="field"><span class="label">Tree link</span><input id="inviteLink" readonly></label>
      <div class="response-actions invite-actions"><button class="btn btn-primary btn-sm" type="button" id="inviteShare">Share invitation</button><button class="btn btn-ghost btn-sm" type="button" id="inviteCopy">Copy invitation</button><button class="btn btn-ghost btn-sm" type="button" id="inviteCopyLink">Copy link</button></div>
      <p class="small muted" id="inviteStatus" aria-live="polite">Anyone with this link can visit your tree. Wish privacy and opening rules still apply.</p>
      ${tree && tree.private ? '<p class="note-strip" id="invitePrivate"><span aria-hidden="true">🔒</span><span>This tree is private. Friends also need the passcode you set — it is never part of the link.</span></p>' : ''}`, () => {
      const box = backdrop;
      const text = box.querySelector('#inviteText'), link = box.querySelector('#inviteLink'), status = box.querySelector('#inviteStatus');
      text.value = TreeSharing.invitation(tree, wishesOpen, openLabel()); link.value = url;
      async function copy(value, label) {
        const ok = await DM.copy(value);
        if (backdrop !== box) return;
        status.textContent = ok ? label + ' copied.' : 'Could not copy automatically. Select the message and link above to copy them.';
        if (!ok) { if (value === url) { link.focus(); link.select(); } else { text.focus(); text.select(); } }
      }
      box.querySelector('#inviteCopy').addEventListener('click', () => copy(TreeSharing.message(text.value, url), 'Invitation'));
      box.querySelector('#inviteCopyLink').addEventListener('click', () => copy(url, 'Link'));
      const share = box.querySelector('#inviteShare');
      if (!navigator.share) share.hidden = true;
      else share.addEventListener('click', async () => {
        try { await navigator.share({ title: 'Wishbough invitation', text: text.value.trim(), url }); }
        catch (err) { if (backdrop === box && err.name !== 'AbortError') status.textContent = 'Sharing was unavailable. Use Copy invitation or copy the text and link above.'; }
      });
    });
  });

  if (el.giftBtn) el.giftBtn.addEventListener('click', () => { location.href = '/gifts'; });

  if (el.favBtn) {
    const favs = favCodes();
    const setFav = (on) => {
      el.favBtn.textContent = on ? '★ Saved' : '☆ Save tree';
      el.favBtn.setAttribute('aria-pressed', String(on));
      el.favBtn.style.color = on ? 'var(--gold)' : '';
    };
    setFav(favs.includes(code));
    el.favBtn.addEventListener('click', () => {
      const on = toggleFav(code);
      setFav(on);
      toast(on ? 'Saved to favorites' : 'Removed from favorites');
    });
  }

  if (el.viewToggle) {
    el.viewToggle.hidden = false;
    el.viewToggle.querySelectorAll('[data-view]').forEach(b => {
      b.classList.toggle('active', b.dataset.view === view);
      b.setAttribute('aria-pressed', String(b.dataset.view === view));
      b.addEventListener('click', () => {
        view = b.dataset.view;
        try { localStorage.setItem('deco:treeview', view); } catch (e) {}
        el.viewToggle.querySelectorAll('[data-view]').forEach(x => { x.classList.toggle('active', x === b); x.setAttribute('aria-pressed', String(x === b)); });
        draw();
      });
    });
  }

  el.redecorateBtn.addEventListener('click', () => {
    modal(`<h2>Redecorate</h2><p class="muted small">Change the look any time this season. Wishes stay where they are.</p>
      <span class="label" style="margin:14px 0 2px">Tree style</span>
      <div class="picker picker-styles" id="reStyle">${DM.pickerStyles(tree.style)}</div>
      <span class="label" style="margin:16px 0 2px">Topper</span>
      <div class="picker" id="reTop">${DM.pickerToppers(tree.topper)}</div>
      <label class="field"><span class="label">Background</span><select id="reScene">${SCENES.map(id => `<option value="${id}" ${id === tree.scene ? 'selected' : ''}>${id.charAt(0).toUpperCase() + id.slice(1)}</option>`).join('')}</select></label>
      <label class="field"><span class="label">Companion</span><select id="rePet">${Object.entries(PETS).map(([id, icon]) => `<option value="${id}" ${id === tree.pet ? 'selected' : ''}>${icon} ${id.charAt(0).toUpperCase() + id.slice(1)}</option>`).join('')}</select></label>
      <label class="field"><span class="label">Dedication (visible to visitors)</span><input id="reNote" type="text" maxlength="140" value="${escapeHtml(tree.note || '')}"></label>
      <button class="btn btn-pine btn-wide" id="reSave" style="margin-top:16px">Save the look</button>`, close => {
      let style = tree.style, topper = tree.topper;
      backdrop.querySelector('#reStyle').addEventListener('click', e => {
        const b = e.target.closest('[data-style]'); if (!b) return;
        style = b.dataset.style;
        backdrop.querySelectorAll('#reStyle .pick').forEach(p => p.classList.toggle('selected', p === b));
      });
      backdrop.querySelector('#reTop').addEventListener('click', e => {
        const b = e.target.closest('[data-topper]'); if (!b) return;
        topper = b.dataset.topper;
        backdrop.querySelectorAll('#reTop .pick').forEach(p => p.classList.toggle('selected', p === b));
      });
      backdrop.querySelector('#reSave').addEventListener('click', async () => {
        try {
          const d = await api('/trees/' + encodeURIComponent(code), { method: 'PATCH', body: { style, topper, scene: backdrop.querySelector('#reScene').value, pet: backdrop.querySelector('#rePet').value, note: backdrop.querySelector('#reNote').value } });
          tree = Object.assign(tree, d.tree);
          el.note.textContent = tree.note ? '“' + tree.note + '”' : ''; el.note.hidden = !tree.note;
          draw(); close(); toast('Redecorated ✨');
        } catch (e) { toast(e.message || 'Could not save the look.'); }
      });
    });
  });

  /* --------------------------- owner: manage tree --------------------------- */
  function downloadFile(name, content, type) {
    const url = URL.createObjectURL(new Blob([content], { type }));
    const a = document.createElement('a'); a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  async function fetchExport() {
    const res = await fetch('/api/trees/' + encodeURIComponent(code) + '/export', { headers: { 'x-deco-token': DM.deviceToken() } });
    if (!res.ok) { const data = await res.json().catch(() => ({})); throw new Error(data.error || 'Export failed. Try again.'); }
    return res.json();
  }

  async function openManage() {
    let data;
    try { data = await api('/trees/' + encodeURIComponent(code)); }
    catch (err) { return toast(err.message || 'Could not load your settings.'); }
    tree = data.tree;
    const s = tree.settings || { private: !!tree.private, paused: !!tree.paused, maxWishes: 0, hideNames: !!tree.hideNames, hideCount: !!tree.hideCount, approve: false, pendingCount: 0 };
    const hasPasscode = !!s.private;
    modal(`<h2>Manage your tree</h2>
      <p class="muted small">You decide who can visit, who can hang wishes and what visitors see.</p>

      <section class="manage-section">
        <h3>Privacy &amp; access</h3>
        <label class="check"><input type="checkbox" id="setPrivate" ${s.private ? 'checked' : ''}> <span>Require a passcode to visit <span class="muted">(private tree)</span></span></label>
        <div id="passcodeRow" ${s.private ? '' : 'hidden'}>
          <label class="field"><span class="label">${hasPasscode ? 'Change passcode (optional)' : 'Passcode'}</span><input type="text" id="setPasscode" maxlength="40" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="${hasPasscode ? 'Leave blank to keep the current one' : '4–40 characters'}"></label>
          <p class="small muted">Friends type this on the lock screen. It is never part of the link. Changing it signs out anyone who used the old one.</p>
        </div>
      </section>

      <section class="manage-section">
        <h3>Contributions</h3>
        <label class="check"><input type="checkbox" id="setPaused" ${s.paused ? 'checked' : ''}> <span>Pause new wishes</span></label>
        <label class="check"><input type="checkbox" id="setApprove" ${s.approve ? 'checked' : ''}> <span>Review wishes before they appear <span class="muted">(you approve each one)</span></span></label>
        <label class="field"><span class="label">Wish limit</span><input type="number" id="setMax" min="0" max="500" step="1" inputmode="numeric" value="${Number(s.maxWishes) || 0}"><span class="counter"><span>0 means no limit${s.pendingCount ? ' · ' + s.pendingCount + ' waiting for approval' : ''}</span></span></label>
      </section>

      <section class="manage-section">
        <h3>What visitors see</h3>
        <label class="check"><input type="checkbox" id="setHideNames" ${s.hideNames ? 'checked' : ''}> <span>Hide sender names from other visitors</span></label>
        <label class="check"><input type="checkbox" id="setHideCount" ${s.hideCount ? 'checked' : ''}> <span>Hide the wish count and keep this tree off the leaderboard</span></label>
      </section>

      <section class="manage-section">
        <h3>Your data</h3>
        <p class="small muted">This tree, its wishes and any attachments are stored for as long as you keep it. There are no accounts: you own the tree from the browser you created it in. Export a copy any time, or delete everything.</p>
        <div class="response-actions">
          <button type="button" class="btn btn-ghost btn-sm" id="exportJson">Export tree data (JSON)</button>
          <button type="button" class="btn btn-ghost btn-sm" id="exportBook">Download keepsake book (.txt)</button>
        </div>
        <div class="danger-zone">
          <button type="button" class="btn btn-ghost btn-sm danger" id="deleteTreeStart">Delete this tree…</button>
          <div id="deleteTreeConfirm" hidden>
            <p class="small">This permanently deletes the tree, every wish, reply and attachment. It cannot be undone.</p>
            <label class="field"><span class="label">Type <b>DELETE</b> to confirm</span><input type="text" id="deleteTreeWord" autocomplete="off"></label>
            <div class="response-actions"><button type="button" class="btn btn-ghost btn-sm danger" id="deleteTreeGo" disabled>Delete permanently</button><button type="button" class="btn btn-ghost btn-sm" id="deleteTreeCancel">Keep my tree</button></div>
          </div>
        </div>
        <p class="small muted" id="manageDataStatus" aria-live="polite"></p>
      </section>

      <button class="btn btn-primary btn-wide" id="settingsSave" style="margin-top:10px">Save settings</button>
      <p class="small muted" id="manageStatus" aria-live="polite"></p>`, close => {
      const box = backdrop;
      const q = sel => box.querySelector(sel);
      const isPrivate = q('#setPrivate'), passRow = q('#passcodeRow'), passInput = q('#setPasscode');
      const status = q('#manageStatus'), dataStatus = q('#manageDataStatus'), save = q('#settingsSave');
      isPrivate.addEventListener('change', () => { passRow.hidden = !isPrivate.checked; if (isPrivate.checked) passInput.focus(); });
      save.addEventListener('click', async () => {
        const result = TreeManage.settingsPayload({
          isPrivate: isPrivate.checked, passcode: passInput.value, hasPasscode,
          paused: q('#setPaused').checked, maxWishes: q('#setMax').value,
          hideNames: q('#setHideNames').checked, hideCount: q('#setHideCount').checked, approve: q('#setApprove').checked
        });
        if (result.error) { status.textContent = result.error; return; }
        save.disabled = true; status.textContent = 'Saving…';
        try {
          await api('/trees/' + encodeURIComponent(code) + '/settings', { method: 'PATCH', body: result.body });
          if (backdrop !== box) return;
          // The owner is recognised by this device, so no visitor token is needed.
          if (result.body.passcode !== undefined) setTreeAccess(code, '');
          close();
          await reload();
          toast('Settings saved');
        } catch (err) {
          if (backdrop !== box) return;
          status.textContent = err.message || 'Could not save your settings.';
          save.disabled = false;
        }
      });
      q('#exportJson').addEventListener('click', async () => {
        dataStatus.textContent = 'Preparing your export…';
        try {
          const d = await fetchExport();
          if (backdrop !== box) return;
          downloadFile('wishbough-' + TreeManage.slug(tree.name) + '-data.json', JSON.stringify(d, null, 2), 'application/json;charset=utf-8');
          dataStatus.textContent = 'Export downloaded. Keep it somewhere safe.';
        } catch (err) { if (backdrop === box) dataStatus.textContent = err.message; }
      });
      q('#exportBook').addEventListener('click', async () => {
        dataStatus.textContent = 'Preparing your keepsake book…';
        try {
          const d = await fetchExport();
          if (backdrop !== box) return;
          downloadFile('wishbough-' + TreeManage.slug(tree.name) + '-keepsake.txt', TreeManage.keepsakeBook(d), 'text/plain;charset=utf-8');
          dataStatus.textContent = 'Keepsake book downloaded. Sealed wishes are not included.';
        } catch (err) { if (backdrop === box) dataStatus.textContent = err.message; }
      });
      const delStart = q('#deleteTreeStart'), delConfirm = q('#deleteTreeConfirm'), delWord = q('#deleteTreeWord'), delGo = q('#deleteTreeGo'), delCancel = q('#deleteTreeCancel');
      delStart.addEventListener('click', () => { delConfirm.hidden = false; delStart.hidden = true; delWord.focus(); });
      delCancel.addEventListener('click', () => { delConfirm.hidden = true; delStart.hidden = false; delWord.value = ''; delGo.disabled = true; });
      delWord.addEventListener('input', () => { delGo.disabled = delWord.value.trim().toUpperCase() !== 'DELETE'; });
      delGo.addEventListener('click', async () => {
        delGo.disabled = true; dataStatus.textContent = 'Deleting your tree…';
        try {
          await api('/trees/' + encodeURIComponent(code), { method: 'DELETE' });
          forgetTree(code);
          flash('Your tree was deleted.');
          location.href = '/me';
        } catch (err) {
          if (backdrop !== box) return;
          dataStatus.textContent = err.message || 'Could not delete this tree.';
          delGo.disabled = false;
        }
      });
    });
  }
  if (el.manageBtn) el.manageBtn.addEventListener('click', openManage);

  /* --------------------------- owner: review wishes -------------------------- */
  async function openReview() {
    modal(`<h2>Review wishes</h2><p class="muted small" id="reviewIntro">Loading wishes…</p><div class="review-list" id="reviewList"></div>`, async () => {
      const box = backdrop;
      const list = box.querySelector('#reviewList'), intro = box.querySelector('#reviewIntro');
      const waiting = n => (n === 1 ? '1 wish is waiting for you.' : n + ' wishes are waiting for you.');
      try {
        const d = await api('/trees/' + encodeURIComponent(code));
        if (backdrop !== box) return;
        tree = d.tree; wishes = d.wishes;
        const pending = wishes.filter(w => w.pending);
        if (!pending.length) { intro.textContent = 'Nothing is waiting for approval.'; return; }
        intro.textContent = waiting(pending.length);
        const details = await Promise.all(pending.map(w => api('/trees/' + encodeURIComponent(code) + '/wishes/' + encodeURIComponent(w.id)).then(x => x.wish).catch(() => null)));
        if (backdrop !== box) return;
        const shown = details.filter(Boolean);
        list.innerHTML = shown.map(w => `
          <article class="review-item" data-wish="${escapeHtml(w.id)}">
            <div class="review-orn" aria-hidden="true">${DecoArt.ornamentSVG(w.ornament)}</div>
            <div class="review-body">
              <p class="review-from"><b>${escapeHtml(w.from)}</b> <span class="muted small">${escapeHtml(new Date(w.createdAt).toLocaleDateString())}</span></p>
              <p class="review-msg">${escapeHtml(w.message).replace(/\n/g, '<br>')}</p>
              <div class="response-actions">
                <button type="button" class="btn btn-primary btn-sm" data-review="approve">Approve</button>
                <button type="button" class="btn btn-ghost btn-sm danger" data-review="reject">Reject</button>
              </div>
            </div>
          </article>`).join('');
        list.addEventListener('click', async e => {
          const b = e.target.closest('[data-review]');
          if (!b) return;
          const item = b.closest('.review-item'), wid = item.dataset.wish;
          const buttons = item.querySelectorAll('button');
          if (b.dataset.review === 'reject' && !confirm('Reject and delete this wish? The sender can hang a new one.')) return;
          buttons.forEach(x => { x.disabled = true; });
          let ok;
          if (b.dataset.review === 'approve') ok = await approveWish(wid, b);
          else {
            try { await api('/trees/' + encodeURIComponent(code) + '/wishes/' + encodeURIComponent(wid), { method: 'DELETE' }); toast('Wish rejected'); ok = true; }
            catch (err) { toast(err.message || 'Could not reject this wish.'); ok = false; }
          }
          if (backdrop !== box) { if (ok) await reload(); return; }
          if (!ok) { buttons.forEach(x => { x.disabled = false; }); return; }
          item.remove();
          const left = list.querySelectorAll('.review-item').length;
          intro.textContent = left ? waiting(left) : 'All caught up — nothing is waiting for approval.';
          await reload();
        });
      } catch (err) {
        if (backdrop === box) intro.textContent = err.message || 'Could not load the wishes waiting for approval.';
      }
    });
  }
  if (el.reviewBtn) el.reviewBtn.addEventListener('click', openReview);

  /* ------------------------------ privacy notes ------------------------------ */
  if (el.privacyBtn) el.privacyBtn.addEventListener('click', () => {
    modal(`<h2>Privacy on this tree</h2>
      <ul class="privacy-list">
        <li><b>Sealed until opening.</b> Nobody can read a wish before ${escapeHtml(openLabel())} except the person who wrote it.</li>
        <li><b>Sender names are visible.</b> You can see who sent each wish unless the sender chose to stay anonymous${tree && tree.hideNames ? ', or the owner hid names from visitors' : ''}.</li>
        <li><b>Private wishes stay private.</b> Other visitors can only read a wish once the tree opens and its sender marked it public.</li>
        <li><b>Photos, voice and video</b> follow the same rules as the wish they are attached to.</li>
        <li><b>No accounts.</b> A tree belongs to the browser that created it; there is nothing to sign up for.</li>
      </ul>
      <p class="small muted">${isOwner ? 'You own this tree. Export or delete it any time in Manage tree.' : 'You can delete a wish you sent by opening it.'}</p>`, () => {});
  });

  /* --------------------------------- boot --------------------------------- */
  function applyHangState() {
    const state = TreeManage.hangState(tree, wishes.some(w => w.preview != null), isOwner);
    el.hangBtn.disabled = state.disabled;
    el.hangBtn.textContent = state.label;
    el.hangBtn.title = state.title;
  }

  function syncOwnerButtons() {
    el.redecorateBtn.hidden = !isOwner;
    el.manageBtn.hidden = !isOwner;
    const pending = isOwner && tree && tree.pendingCount ? tree.pendingCount : 0;
    el.reviewBtn.hidden = !pending;
    el.reviewBtn.textContent = pending ? 'Review wishes (' + pending + ')' : 'Review wishes';
  }

  async function reload() {
    try {
      const d = await api('/trees/' + encodeURIComponent(code));
      tree = d.tree; wishes = d.wishes;
      wishesOpen = !!d.open;
      isOwner = !!d.tree.isOwner;
      el.title.textContent = tree.name;
      const names = { birthday: 'birthday', anniversary: 'anniversary', graduation: 'graduation', friendship: 'friendship', other: 'celebration', christmas: 'Christmas' };
      el.eyebrow.textContent = 'A ' + (names[tree.occasion] || 'Christmas') + ' tree by ' + tree.owner;
      el.sub.innerHTML = wishesOpen
        ? 'Wishes are <strong>open</strong> — tap any ornament to read it.'
        : 'Hang an ornament with a wish. Every wish on this tree stays sealed until <strong>' + escapeHtml(openLabel()) + '</strong>.';
      el.note.textContent = tree.note ? '“' + tree.note + '”' : '';
      el.note.hidden = !tree.note;
      renderCounts(); renderSealedList(); applyHangState(); renderOpening(); syncOwnerButtons();
      if (glView && !glView.fallback) glView.setWishes(wishes.slice(0, 20).map(w => ({ id: w.id, ornament: w.ornament })));
      else draw();
      return true;
    } catch (e) {
      if (e.status === 403 && e.data && e.data.locked) { showLock(); return false; }
      toast('Could not refresh the tree.');
      return false;
    }
  }

  /* ------------------------------ private trees ---------------------------- */
  function showLock(message) {
    document.body.classList.add('is-locked');
    el.tools.hidden = true;
    const pager = document.querySelector('.tree-pager');
    if (pager) pager.remove();
    if (glView) { glView.destroy(); glView = null; }
    el.area.classList.remove('is-3d');
    cameraControls.update();
    const owner = tree && tree.owner ? tree.owner : 'The tree owner';
    el.area.innerHTML = `
      <form class="tree-lock" id="treeLock">
        <div class="lock-badge" aria-hidden="true">🔒</div>
        <h2>This tree is private</h2>
        <p class="muted small">${escapeHtml(owner)} shared a passcode with you. Enter it to visit.</p>
        <label class="field"><span class="label">Passcode</span><input type="password" id="lockPasscode" maxlength="40" autocomplete="off" autocapitalize="none" spellcheck="false"></label>
        <button class="btn btn-primary btn-wide" type="submit" id="lockSubmit">Unlock tree</button>
        <p class="small muted" id="lockStatus" role="status" aria-live="polite">${message ? escapeHtml(message) : ''}</p>
      </form>`;
    const form = el.area.querySelector('#treeLock');
    const input = form.querySelector('#lockPasscode'), status = form.querySelector('#lockStatus'), submit = form.querySelector('#lockSubmit');
    input.focus();
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const passcode = input.value.trim();
      if (!passcode) { status.textContent = 'Enter the passcode first.'; input.focus(); return; }
      submit.disabled = true; input.disabled = true; status.textContent = 'Checking…';
      try {
        const d = await api('/trees/' + encodeURIComponent(code) + '/unlock', { method: 'POST', body: { passcode }, access: null });
        setTreeAccess(code, d.access);
        document.body.classList.remove('is-locked');
        if (await reload()) { start(); toast('Tree unlocked'); }
        else if (!document.body.classList.contains('is-locked')) showLock('Could not load the tree. Please try again.');
      } catch (err) {
        status.textContent = err.message || 'That passcode is not right.';
        submit.disabled = false; input.disabled = false; input.select(); input.focus();
      }
    });
  }

  let started = false;
  function start() {
    if (started) return;
    started = true;
    document.body.classList.remove('is-locked');
    el.tools.hidden = false;
    syncOwnerButtons();
    renderCounts(); renderSealedList();
    draw(); applyHangState(); renderOpening();
    setInterval(renderOpening, 60000);
    if (location.hash === '#hang' && !wishes.some(w => w.preview != null)) setTimeout(openHang, 250);
  }

  if (!isKnown) return;
  if (boot.locked) {
    // The owner, and anyone who already unlocked on this device, go straight in.
    if (mine(code) || treeAccess(code)) {
      reload().then(ok => { if (ok) start(); else if (!document.body.classList.contains('is-locked')) showLock('Could not load the tree. Please try again.'); });
    } else showLock();
    return;
  }
  start();
})();
