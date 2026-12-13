/* Deco My Tree — tree page: 3D stage, hang wishes, sealed viewer, gifts, favourites */
(function () {
  'use strict';
  const { icon, api, toast, escapeHtml, mine, favCodes, toggleFav } = window.DM;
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
    viewToggle: document.getElementById('viewToggle')
  };
  const isKnown = document.body.dataset.known === '1';
  const code = document.body.dataset.code;
  let isOwner = isKnown && (mine(code) || !!(boot.tree && boot.tree.isOwner));
  const PEEK_KEY = 'deco:peek';
  let peek = false;
  try { peek = localStorage.getItem(PEEK_KEY) === '1'; } catch (e) {}

  let tree = boot.tree || null;
  let wishes = boot.wishes || [];
  let page = 0;
  let view = '3d';
  try { view = localStorage.getItem('deco:treeview') || '3d'; } catch (e) {}
  let glView = null;

  const PAGE_SIZE = 12;
  const pageCount = () => Math.max(1, Math.ceil((tree ? tree.wishCount : 0) / PAGE_SIZE));

  /* ------------------------------- drawing ------------------------------- */
  function drawArt() {
    const total = tree.wishCount;
    const start = page * PAGE_SIZE;
    const list = wishes.slice(start, start + PAGE_SIZE);
    const ORDER = [2, 0, 4, 1, 3, 5, 7, 6, 8, 10, 9, 11];
    el.area.classList.remove('is-3d');
    if (glView) { glView.destroy(); glView = null; }
    el.area.innerHTML = DecoArt.treeSVG({ style: tree.style, topper: tree.topper, wishes: list, order: ORDER });
    el.area.querySelectorAll('.hung-orn').forEach(g => {
      g.addEventListener('click', () => openWish(g.dataset.wish));
    });
    renderPager(total);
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
    renderPager(0);
  }

  function renderPager(total) {
    const old = document.querySelector('.tree-pager');
    if (old) old.remove();
    if (view !== 'art' || total <= PAGE_SIZE) return;
    const nav = document.createElement('div');
    nav.className = 'tree-pager';
    nav.innerHTML = `
      <button class="chip-btn" id="prevPage" ${page === 0 ? 'disabled' : ''}>← Previous 12</button>
      <span class="pill">Page ${page + 1} of ${pageCount()}</span>
      <button class="chip-btn" id="nextPage" ${page >= pageCount() - 1 ? 'disabled' : ''}>Next 12 →</button>`;
    el.tools.insertAdjacentElement('afterend', nav);
    nav.querySelector('#prevPage').onclick = () => { if (page > 0) { page--; drawArt(); } };
    nav.querySelector('#nextPage').onclick = () => { if (page < pageCount() - 1) { page++; drawArt(); } };
  }

  function draw() { if (view === '3d') draw3D(); else drawArt(); }

  function renderCounts() {
    const n = tree ? tree.wishCount : 0;
    el.wishCount.textContent = `${n} ${n === 1 ? 'wish' : 'wishes'}`;
  }

  function renderSealedList() {
    const items = wishes.map(w => {
      const mineWish = w.preview != null;
      const openWishNow = w.opened || wishesOpen;
      return `<li class="sealed-item" data-wish="${escapeHtml(w.id)}" title="${mineWish ? 'Your wish' : openWishNow ? 'Wish is open — tap to read' : 'Sealed until Dec 25'}">
        ${DecoArt.ornamentSVG(w.ornament)}
        <span>${mineWish ? 'You' : escapeHtml(w.from)} <span class="lock">${mineWish ? '· your wish' : openWishNow ? '· open · read it' : '· sealed'}</span></span>
      </li>`;
    }).join('');
    el.sealedList.innerHTML = items || '<li class="muted" style="list-style:none;font-weight:700">No ornaments yet. Be the first friend to hang a wish!</li>';
    el.sealedList.querySelectorAll('.sealed-item').forEach(li => {
      li.addEventListener('click', () => openWish(li.dataset.wish));
    });
  }

  /* --------------------------------- modal --------------------------------- */
  let backdrop = null;
  function modal(html, onOpen) {
    if (backdrop) backdrop.remove();
    const box = document.createElement('div');
    backdrop = box;
    box.className = 'modal-backdrop';
    box.innerHTML = `<div class="modal" role="dialog" aria-modal="true">
      <button class="close" aria-label="Close">✕</button>${html}</div>`;
    document.body.appendChild(box);
    requestAnimationFrame(() => box.classList.add('open'));
    const close = () => {
      box.classList.remove('open');
      setTimeout(() => box.remove(), 220);
      if (backdrop === box) backdrop = null;
      document.removeEventListener('keydown', onKey, true);
      if (location.hash === '#hang') history.replaceState(null, '', location.pathname);
    };
    const onKey = e => { if (e.key === 'Escape') close(); };
    box.addEventListener('click', e => { if (e.target === box) close(); });
    box.querySelector('.close').addEventListener('click', close);
    document.addEventListener('keydown', onKey, true);
    box.querySelectorAll('[data-icon]').forEach(n => { n.innerHTML = icon(n.dataset.icon); });
    if (onOpen) onOpen(close);
    return close;
  }

  /* ------------------------------ hang a wish ------------------------------ */
  function openHang() {
    const suggested = DecoArt.ornamentIds[Math.floor(Math.random() * DecoArt.ornamentIds.length)];
    const html = `
      <h2>Hang a wish</h2>
      <p class="muted small" style="margin-bottom:8px">Pick an ornament, write something warm. It stays sealed until Dec 25.</p>
      <span class="label" style="margin:14px 0 2px">Choose an ornament</span>
      <div class="picker" id="ornPicker"></div>
      <div class="wish-inspiration">
        <div><b>A little inspiration</b><p class="small muted" id="wishPrompt" aria-live="polite">Stuck on what to say? Try a thoughtful prompt.</p></div>
        <button type="button" class="chip-btn" id="wishPromptNext">Show me a prompt</button>
      </div>
      <label class="field">
        <span class="label">Your wish for ${tree ? escapeHtml(tree.owner) : 'them'}</span>
        <textarea id="wishMsg" maxlength="500" placeholder="Wishing you a holiday full of good company and little joys…"></textarea>
        <span class="counter"><span>Only they will read it on Dec 25</span><span id="wishCountChars">0/500</span></span>
      </label>
      <label class="field">
        <span class="label">Your name</span>
        <input type="text" id="wishFrom" maxlength="24" placeholder="e.g. Sam" autocomplete="off">
      </label>
      <label class="check"><input type="checkbox" id="wishAnon"> <span>Hide my name — show me as Anonymous <span class="muted">(even to ${tree ? escapeHtml(tree.owner) : 'them'})</span></span></label>
      <label class="check"><input type="checkbox" id="wishPublic"> <span>Let others read it once wishes open <span class="muted">(public)</span></span></label>
      <button class="btn btn-primary btn-wide" id="hangSubmit" style="margin-top:10px">Hang my wish</button>
      <p class="small muted" style="text-align:center;margin:12px 0 0">One wish per friend per tree.</p>`;
    modal(html, close => {
      let selected = suggested;
      const picker = backdrop.querySelector('#ornPicker');
      const paint = () => { picker.innerHTML = DM.pickerOrnaments(selected); };
      paint();
      picker.addEventListener('click', e => {
        const b = e.target.closest('[data-ornament]');
        if (!b) return;
        selected = b.dataset.ornament;
        picker.querySelectorAll('.pick').forEach(p => p.classList.toggle('selected', p === b));
      });
      const msg = backdrop.querySelector('#wishMsg');
      WishPrompts.attach(backdrop.querySelector('#wishPromptNext'), backdrop.querySelector('#wishPrompt'));
      const fromEl = backdrop.querySelector('#wishFrom');
      try { fromEl.value = localStorage.getItem('deco:name') || ''; } catch (e) {}
      const count = backdrop.querySelector('#wishCountChars');
      msg.addEventListener('input', () => { count.textContent = msg.value.length + '/500'; });
      msg.focus();
      const submit = backdrop.querySelector('#hangSubmit');
      submit.addEventListener('click', async () => {
        const message = msg.value.trim();
        if (!message) { msg.focus(); return toast('Write a wish first.'); }
        if (wishes.some(w => w.preview != null)) return toast('You already hung a wish on this tree.');
        submit.disabled = true;
        submit.textContent = 'Hanging your ornament…';
        try {
          await api(`/trees/${encodeURIComponent(code)}/wishes`, {
            method: 'POST',
            body: {
              message, ornament: selected,
              from: fromEl.value.trim(),
              anonymous: backdrop.querySelector('#wishAnon').checked,
              public: backdrop.querySelector('#wishPublic').checked
            }
          });
          close();
          toast('Your ornament is hanging! 🎄');
          await reload();
          if (glView && !glView.fallback) glView.setWishes(wishes.slice(0, 20).map(w => ({ id: w.id, ornament: w.ornament })));
          maybeCelebrate();
        } catch (err) {
          toast(err.message || 'Could not hang your wish.');
          submit.disabled = false;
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

  /* ------------------------------- open a wish ----------------------------- */
  async function openWish(wid) {
    if (!wid) return;
    const local = wishes.find(w => w.id === wid);
    const mineWish = local && local.preview != null;
    modal(`<div class="wish-view"><div class="big-orn">${local ? DecoArt.ornamentSVG(local.ornament) : ''}</div>
      <h2 style="margin-top:6px">${local ? (mineWish ? 'Your wish' : 'From ' + escapeHtml(local.from)) : 'A wish'}</h2>
      <p class="muted" id="wishBodyLine">Opening…</p></div>`, async close => {
      const body = backdrop.querySelector('#wishBodyLine');
      try {
        const d = await api(`/trees/${encodeURIComponent(code)}/wishes/${encodeURIComponent(wid)}${peek ? '?peek=1' : ''}`);
        const w = d.wish;
        backdrop.querySelector('.wish-view').innerHTML = `
          <div class="big-orn">${DecoArt.ornamentSVG(w.ornament)}</div>
          <h2 style="margin-top:6px">From ${escapeHtml(w.from)}</h2>
          ${w.demo ? '<p class="badge small" style="background:rgba(245,206,134,.14);color:var(--gold)">Demo peek — on a real tree this stays sealed until Dec 25</p>' : ''}
          <p class="wish-msg">${escapeHtml(w.message).replace(/\n/g, '<br>')}</p>
          <p class="small muted">Hung with love · ${wishesOpen ? 'wishing you a merry 25th' : 'opens Dec 25'}</p>`;
      } catch (err) {
        if (err.status === 403) {
          body.outerHTML = `
            <div class="badge-sealed">SEALED<br>UNTIL<br>DEC 25</div>
            <p style="font-weight:700;color:var(--ink-soft)">This wish from <b>${escapeHtml(err.data && err.data.from ? err.data.from : 'a friend')}</b> is sealed until opening day.</p>
            <p class="small muted">Only the person who wrote it can read it before then.</p>
            <button class="btn btn-ghost btn-sm" id="peekBtn" style="margin-top:8px">Demo: peek inside</button>`;
          const pb = backdrop.querySelector('#peekBtn');
          if (pb) pb.addEventListener('click', () => {
            peek = true;
            try { localStorage.setItem(PEEK_KEY, '1'); } catch (e) {}
            close();
            openWish(wid);
          });
        } else {
          body.textContent = err.message || 'This wish could not be opened.';
        }
      }
    });
  }

  /* -------------------------------- actions -------------------------------- */
  el.hangBtn.addEventListener('click', openHang);

  el.shareBtn.addEventListener('click', async () => {
    const ok = await DM.copy(location.origin + '/t/' + code);
    toast(ok ? 'Link copied — share the joy!' : 'Copy failed, select the link manually.');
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
      b.addEventListener('click', () => {
        view = b.dataset.view;
        try { localStorage.setItem('deco:treeview', view); } catch (e) {}
        el.viewToggle.querySelectorAll('[data-view]').forEach(x => x.classList.toggle('active', x === b));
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
          const d = await api('/trees/' + encodeURIComponent(code), { method: 'PATCH', body: { style, topper } });
          tree.style = d.tree.style; tree.topper = d.tree.topper;
          draw(); close(); toast('Redecorated ✨');
        } catch (e) { toast('Could not save the look.'); }
      });
    });
  });

  /* --------------------------------- boot --------------------------------- */
  function applyHangState() {
    const hung = wishes.some(w => w.preview != null);
    el.hangBtn.disabled = hung;
    el.hangBtn.textContent = hung ? 'You hung your wish ✓' : (isOwner ? 'Hang a wish on your own tree' : 'Hang a wish');
  }

  async function reload() {
    try {
      const d = await api('/trees/' + encodeURIComponent(code));
      tree = d.tree; wishes = d.wishes;
      wishesOpen = !!d.open;
      if (d.tree.isOwner) { isOwner = true; el.redecorateBtn.hidden = false; }
      el.title.textContent = tree.name;
      el.eyebrow.textContent = 'A tree by ' + tree.owner;
      el.note.textContent = tree.note ? '“' + tree.note + '”' : '';
      el.note.hidden = !tree.note;
      renderCounts(); renderSealedList(); applyHangState();
      if (glView && !glView.fallback) glView.setWishes(wishes.slice(0, 20).map(w => ({ id: w.id, ornament: w.ornament })));
      else draw();
    } catch (e) {
      toast('Could not refresh the tree.');
    }
  }

  if (!isKnown) return;
  el.tools.hidden = false;
  el.redecorateBtn.hidden = !isOwner;
  renderCounts(); renderSealedList();
  draw(); applyHangState();
  if (location.hash === '#hang' && !wishes.some(w => w.preview != null)) setTimeout(openHang, 250);
})();
