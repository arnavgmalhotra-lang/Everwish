/* Wishbough — shared front-end helpers: theme, drawer, icons, snow, API */
(function () {
  'use strict';

  /* -------------------------------- theme -------------------------------- */
  const THEME_KEY = 'deco:theme';
  function applyTheme(t) {
    document.documentElement.setAttribute('data-theme', t);
    try { localStorage.setItem(THEME_KEY, t); } catch (e) {}
    document.querySelectorAll('[data-theme-toggle]').forEach(b => {
      b.innerHTML = icon(t === 'dark' ? 'sun' : 'moon');
      b.setAttribute('aria-label', t === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
      b.title = b.getAttribute('aria-label');
    });
  }
  function initTheme() {
    let t = null;
    try { t = localStorage.getItem(THEME_KEY); } catch (e) {}
    if (!t) t = 'dark'; // winter night is the house theme; the toggle remembers your choice
    applyTheme(t);
    // delegated so it also works for headers injected later (chrome.js)
    document.addEventListener('click', e => {
      const b = e.target.closest('[data-theme-toggle]');
      if (!b) return;
      const cur = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      applyTheme(cur);
      toast(cur === 'dark' ? 'Winter night mode ✦' : 'Frosted daylight mode ☀');
    });
  }

  /* -------------------------------- icons -------------------------------- */
  const ICONS = {
    tree: '<path d="M12 3.2l3.4 4.8h-1.9l2.9 4.2h-2.2l3.5 5.1H6.3l3.5-5.1H7.6l2.9-4.2H8.6z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M12 17.3v3.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
    star: '<path d="M12 3.5l2.6 5.4 5.9.7-4.4 4 1.2 5.8L12 16.5l-5.3 2.9 1.2-5.8-4.4-4 5.9-.7z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>',
    sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z" fill="currentColor"/>',
    gift: '<rect x="4" y="10" width="16" height="10" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M3 7h18v3H3zM12 7v13" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M12 7c-1.5-3-6-3-6-.5S10 8 12 7c1.5-3 6-3 6-.5S14 8 12 7z" fill="none" stroke="currentColor" stroke-width="1.6"/>',
    heart: '<path d="M12 20s-7.5-4.7-7.5-10A4.5 4.5 0 0 1 12 6.6 4.5 4.5 0 0 1 19.5 10c0 5.3-7.5 10-7.5 10z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>',
    lock: '<rect x="5" y="10" width="14" height="10" rx="2" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M8 10V7a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="15" r="1.6" fill="currentColor"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1.3 1.3" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1.3-1.3" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
    phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M10.5 5h3M11 18.5h2" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
    hourglass: '<path d="M7 3h10M7 21h10" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><path d="M8 3c0 5 8 6 8 9s-8 4-8 9M16 3c0 5-8 6-8 9s8 4 8 9" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>',
    palette: '<path d="M12 3a9 9 0 1 0 0 18c1.7 0 2-1.2 1.3-2.3-.8-1.3 0-2.7 1.7-2.7H18a3 3 0 0 0 3-3A9 9 0 0 0 12 3z" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="8" cy="10" r="1.2" fill="currentColor"/><circle cx="12" cy="7.5" r="1.2" fill="currentColor"/><circle cx="16" cy="10" r="1.2" fill="currentColor"/>',
    pages: '<rect x="6" y="3" width="12" height="16" rx="2" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M9 21h8a2 2 0 0 0 2-2V7" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><path d="M9 8h6M9 11.5h6M9 15h4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>',
    share: '<circle cx="6" cy="12" r="2.4" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="17" cy="5.5" r="2.4" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="17" cy="18.5" r="2.4" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M8.2 10.8l6.6-4M8.2 13.2l6.6 4" stroke="currentColor" stroke-width="1.6"/>',
    globe: '<circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M3.5 12h17M12 3.5c2.5 2.3 3.6 5.2 3.6 8.5s-1.1 6.2-3.6 8.5c-2.5-2.3-3.6-5.2-3.6-8.5S9.5 5.8 12 3.5z" fill="none" stroke="currentColor" stroke-width="1.6"/>',
    anon: '<circle cx="12" cy="9" r="4" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M4.5 20c1.4-3.6 4.2-5.4 7.5-5.4s6.1 1.8 7.5 5.4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><path d="M3 3l18 18" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
    report: '<path d="M5 21V4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><path d="M5 4h11l-2 4 2 4H5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>',
    friends: '<circle cx="9" cy="8.5" r="3.2" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M3 19c1-3 3.3-4.6 6-4.6s5 1.6 6 4.6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><circle cx="17" cy="9.5" r="2.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M15.6 14.6c2.2.2 4 1.6 4.9 4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>',
    family: '<path d="M4 11l4-4 4 4v8H4z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M12 19v-5l4-3.5L20 14v5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M8 8V6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
    classmates: '<path d="M3 9.5L12 5l9 4.5-9 4.5z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M7 11.5V16c0 1.5 2.2 2.6 5 2.6s5-1.1 5-2.6v-4.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M21 9.5V15" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
    copy: '<rect x="9" y="9" width="11" height="11" rx="2" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M15 5.5A2.5 2.5 0 0 0 12.5 3H6a2 2 0 0 0-2 2v8.5A2.5 2.5 0 0 0 6.5 16" fill="none" stroke="currentColor" stroke-width="1.6"/>',
    check: '<path d="M4.5 12.5l5 5 10-11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
    arrow: '<path d="M4 12h15M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
    chev: '<path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
    bell: '<path d="M12 4a5 5 0 0 1 5 5v4l2 3H5l2-3V9a5 5 0 0 1 5-5z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M10 19a2 2 0 0 0 4 0" fill="none" stroke="currentColor" stroke-width="1.6"/>',
    user: '<circle cx="12" cy="8" r="4" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M4.5 20c1.4-3.6 4.2-5.4 7.5-5.4s6.1 1.8 7.5 5.4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    sun: '<circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M18.5 5.5l-1.7 1.7M7.2 16.8l-1.7 1.7" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
    moon: '<path d="M20 13.5A8 8 0 1 1 10.5 4 6.4 6.4 0 0 0 20 13.5z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M3.5 10h17M8 3v4M16 3v4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><path d="M7.5 13.5h3M13.5 13.5h3M7.5 17h3" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
    list: '<path d="M9 6h11M9 12h11M9 18h11" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><path d="M4.2 6l.9.9L6.9 5M4.2 12l.9.9 1.8-1.9M4.2 18l.9.9 1.8-1.9" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>',
    hand: '<path d="M8 12V6.5a1.5 1.5 0 0 1 3 0V11m0-5.5a1.5 1.5 0 0 1 3 0V11m0-4a1.5 1.5 0 0 1 3 0v6.5c0 4-2.4 7-6 7-2.6 0-4-1.4-5.2-3.6l-1.6-3a1.5 1.5 0 0 1 2.6-1.5L8 14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>',
    cube: '<path d="M12 2.8l8 4.3v9.8l-8 4.3-8-4.3V7.1z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M4 7.1l8 4.3 8-4.3M12 11.4v9.8" fill="none" stroke="currentColor" stroke-width="1.5"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
    chat: '<path d="M4 5.5h16v10.5H9l-5 4z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M8 9.5h8M8 12.5h5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>',
    x: '<path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>',
    flame: '<path d="M12 3s5 4.2 5 9a5 5 0 0 1-10 0c0-2 1-3.6 2-4.6.3 1.6 1.2 2.6 2.4 3 .1-3 .6-5.6.6-7.4z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>',
    dice: '<rect x="4" y="4" width="16" height="16" rx="4" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="9" cy="9" r="1.4" fill="currentColor"/><circle cx="15" cy="15" r="1.4" fill="currentColor"/><circle cx="15" cy="9" r="1.4" fill="currentColor"/><circle cx="9" cy="15" r="1.4" fill="currentColor"/>',
    trash: '<path d="M5 7h14M10 7V5h4v2M8 7l.8 12.2A2 2 0 0 0 10.8 21h2.4a2 2 0 0 0 2-1.8L16 7" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>'
  };

  function icon(name) {
    return `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ICONS.sparkle}</svg>`;
  }
  function hydrateIcons(root) {
    (root || document).querySelectorAll('[data-icon]').forEach(el => {
      el.innerHTML = icon(el.dataset.icon);
      el.removeAttribute('data-icon');
    });
  }

  /* -------------------------------- toast -------------------------------- */
  let toastEl = null, toastTimer = null;
  function toast(msg) {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.className = 'toast';
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    requestAnimationFrame(() => toastEl.classList.add('show'));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2500);
  }

  /* --------------------------------- api ---------------------------------- */
  function deviceToken() {
    let tok = null;
    try { tok = localStorage.getItem('deco:token'); } catch (e) {}
    if (!tok) {
      tok = 't_' + Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
      try { localStorage.setItem('deco:token', tok); } catch (e) {}
    }
    return tok;
  }
  // Private trees: the unlock token earned with the passcode, kept per tree.
  function treeAccess(code) { try { return localStorage.getItem('deco:access:' + code) || ''; } catch (e) { return ''; } }
  function setTreeAccess(code, token) {
    try { if (token) localStorage.setItem('deco:access:' + code, token); else localStorage.removeItem('deco:access:' + code); } catch (e) {}
  }
  async function api(path, opts) {
    opts = opts || {};
    const headers = Object.assign(
      { 'Content-Type': 'application/json', 'x-deco-token': opts.token || deviceToken() },
      opts.headers || {}
    );
    // Any /trees/<code> request carries that tree's unlock token automatically.
    const treeCode = (String(path).match(/^\/trees\/([^/?]+)/) || [])[1];
    const access = opts.access !== undefined ? opts.access : (treeCode ? treeAccess(decodeURIComponent(treeCode)) : '');
    if (access) headers['x-tree-access'] = access;
    const res = await fetch('/api' + path, {
      method: opts.method || 'GET',
      headers,
      body: opts.body ? JSON.stringify(opts.body) : undefined
    });
    let data = {};
    try { data = await res.json(); } catch (e) {}
    if (!res.ok) {
      const err = new Error(data.error || 'Something went wrong. Try again?');
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  }

  function mine(code) { try { return localStorage.getItem('deco:mine:' + code) === '1'; } catch (e) { return false; } }
  function setMine(code) { try { localStorage.setItem('deco:mine:' + code, '1'); } catch (e) {} }
  function myCodes() {
    const out = [];
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith('deco:mine:') && localStorage.getItem(k) === '1') out.push(k.slice(10));
      }
    } catch (e) {}
    return out;
  }
  function favCodes() {
    try { return JSON.parse(localStorage.getItem('deco:favs') || '[]'); } catch (e) { return []; }
  }
  function toggleFav(code) {
    const list = favCodes();
    const i = list.indexOf(code);
    if (i >= 0) list.splice(i, 1); else list.push(code);
    try { localStorage.setItem('deco:favs', JSON.stringify(list)); } catch (e) {}
    return i < 0; // true = added
  }
  // Remove every local trace of a tree (used after the owner deletes it).
  function forgetTree(code) {
    try {
      localStorage.removeItem('deco:mine:' + code);
      localStorage.removeItem('deco:access:' + code);
      localStorage.setItem('deco:favs', JSON.stringify(favCodes().filter(c => c !== code)));
    } catch (e) {}
  }
  // A message for the next page load (for example after a redirect).
  function flash(message) { try { sessionStorage.setItem('deco:flash', message); } catch (e) {} }

  /* -------------------------------- copy ---------------------------------- */
  async function copy(text) {
    try { await navigator.clipboard.writeText(text); return true; }
    catch (e) {
      const ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (err) {}
      ta.remove();
      return ok;
    }
  }

  /* -------------------------------- snow ---------------------------------- */
  function initSnow() {
    const layer = document.querySelector('.snow-layer');
    if (!layer || layer.dataset.ready) return;
    layer.dataset.ready = '1';
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const n = window.innerWidth < 640 ? 22 : 38;
    let html = '';
    for (let i = 0; i < n; i++) {
      const size = (1.6 + Math.random() * 3.2).toFixed(1);
      const left = (Math.random() * 100).toFixed(1);
      const dur = (10 + Math.random() * 15).toFixed(1);
      const delay = (-Math.random() * 24).toFixed(1);
      const drift = (Math.random() * 120 - 60).toFixed(0);
      html += `<i style="left:${left}%;width:${size}px;height:${size}px;animation-duration:${dur}s;animation-delay:${delay}s;--drift:${drift}px"></i>`;
    }
    layer.innerHTML = html;
  }

  /* ------------------------------ draw menu ------------------------------- */
  const LANGS = [
    ['en', 'English'], ['hi', 'हिन्दी (Hindi)'], ['es', 'Español'], ['fr', 'Français'],
    ['de', 'Deutsch'], ['pt', 'Português'], ['ja', '日本語'], ['id', 'Bahasa Indonesia']
  ];
  function currentLang() {
    try { return localStorage.getItem('deco:lang') || 'en'; } catch (e) { return 'en'; }
  }
  function langLabel(code) {
    const row = LANGS.find(l => l[0] === code);
    return row ? row[1] : 'English';
  }

  function drawerHTML() {
    const lang = currentLang();
    return `
    <div class="drawer-overlay" data-drawer-close></div>
    <aside class="drawer" id="siteDrawer" aria-label="Menu" aria-hidden="true">
      <div class="drawer-head">
        <div class="title">Menu</div>
        <div class="sub">LESS&nbsp;GOOO</div>
        <button class="drawer-close" data-drawer-close aria-label="Close menu"><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg></button>
      </div>
      <div class="drawer-body">
        <div class="menu-group">
          <a class="menu-row" href="/me"><span class="m-ico" data-icon="tree"></span><span class="m-label">My trees</span><span class="chev" data-icon="chev"></span></a>
          <a class="menu-row" href="/me"><span class="m-ico" data-icon="user"></span><span class="m-label">My account</span><span class="chev" data-icon="chev"></span></a>
          <a class="menu-row" href="/favorites"><span class="m-ico" data-icon="star"></span><span class="m-label">My favorites</span><span class="chev" data-icon="chev"></span></a>
          <button class="menu-row" data-drawer-action="code"><span class="m-ico" data-icon="link"></span><span class="m-label">Enter a tree code</span><span class="chev" data-icon="chev"></span></button>
        </div>

        <div class="menu-group">
          <button class="menu-row" aria-expanded="true" data-drawer-action="toggle-more">
            <span class="m-ico" data-icon="sparkle"></span><span class="m-label">More Christmas fun</span>
            <span class="chev" data-icon="chev"></span>
          </button>
          <div class="menu-sub" id="menuMore">
            <a class="menu-row" href="/advent"><span class="m-ico" data-icon="calendar"></span><span class="m-label">Advent Calendar</span><span class="chev" data-icon="chev"></span></a>
            <a class="menu-row" href="/wishlist"><span class="m-ico" data-icon="list"></span><span class="m-label">Christmas Wish List</span><span class="chev" data-icon="chev"></span></a>
            <a class="menu-row" href="/santa"><span class="m-ico" data-icon="dice"></span><span class="m-label">Secret Santa</span><span class="chev" data-icon="chev"></span></a>
            <a class="menu-row" href="/gesture"><span class="m-ico" data-icon="hand"></span><span class="m-label">Hand-controlled Christmas Tree</span><span class="chev" data-icon="chev"></span></a>
            <a class="menu-row" href="/gifts"><span class="m-ico" data-icon="gift"></span><span class="m-label">Send a gift</span><span class="chev" data-icon="chev"></span></a>
            <a class="menu-row" href="/top"><span class="m-ico" data-icon="chart"></span><span class="m-label">Leaderboard</span><span class="chev" data-icon="chev"></span></a>
          </div>
        </div>

        <div class="menu-group">
          <button class="menu-row" data-drawer-action="language"><span class="m-ico" data-icon="globe"></span><span class="m-label">Language</span><span class="m-value" id="langValue">${langLabel(lang)}</span><span class="chev" data-icon="chev"></span></button>
          <a class="menu-row" href="/feedback"><span class="m-ico" data-icon="chat"></span><span class="m-label">Feedback</span><span class="chev" data-icon="chev"></span></a>
        </div>
      </div>
      <div class="drawer-foot">
        Made with <span class="heart">♥</span> by <span class="credit">Arnav Malhotra</span><br>
        <span style="font-size:.72rem">Wishbough · Choose your opening date</span>
      </div>
    </aside>`;
  }

  function buildDrawer() {
    if (document.getElementById('siteDrawer')) return;
    const wrap = document.createElement('div');
    wrap.innerHTML = drawerHTML();
    while (wrap.firstChild) document.body.appendChild(wrap.firstChild);
    hydrateIcons();
  }
  function openDrawer() {
    buildDrawer();
    document.querySelector('.drawer-overlay').classList.add('open');
    document.getElementById('siteDrawer').classList.add('open');
    document.getElementById('siteDrawer').setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }
  function closeDrawer() {
    const d = document.getElementById('siteDrawer');
    const o = document.querySelector('.drawer-overlay');
    if (d) { d.classList.remove('open'); d.setAttribute('aria-hidden', 'true'); }
    if (o) o.classList.remove('open');
    document.body.style.overflow = '';
  }

  function initDrawer() {
    buildDrawer();
    document.addEventListener('click', async e => {
      const opener = e.target.closest('[data-drawer-open], [data-menu-open]');
      if (opener) { e.preventDefault(); openDrawer(); return; }
      if (e.target.closest('[data-drawer-close]')) { e.preventDefault(); closeDrawer(); return; }
      const act = e.target.closest('[data-drawer-action]');
      if (act) {
        const a = act.dataset.drawerAction;
        if (a === 'toggle-more') {
          const sub = document.getElementById('menuMore');
          sub.hidden = !sub.hidden;
          act.setAttribute('aria-expanded', String(!sub.hidden));
          act.querySelector('.chev').style.transform = sub.hidden ? 'rotate(-90deg)' : 'rotate(90deg)';
        }
        if (a === 'code') { closeDrawer(); openCodeModal(); }
        if (a === 'language') { openLangModal(); }
      }
    });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') closeDrawer(); });

    // Global modal host
    if (!document.getElementById('globalModal')) {
      const host = document.createElement('div');
      host.innerHTML = '<div class="modal-backdrop" id="globalModal"><div class="modal" role="dialog" aria-modal="true"></div></div>';
      document.body.appendChild(host.firstChild);
      const g = document.getElementById('globalModal');
      g.addEventListener('click', ev => {
        if (ev.target === g || ev.target.closest('.close')) closeModal();
      });
      document.addEventListener('keydown', ev => {
        if (ev.key === 'Escape' && g.classList.contains('open')) closeModal();
      });
    }
  }

  function openModal(html) {
    initDrawer();
    const g = document.getElementById('globalModal');
    g.querySelector('.modal').innerHTML = `<button class="close" aria-label="Close"><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg></button>${html}`;
    g.classList.add('open');
    hydrateIcons(g);
    document.body.style.overflow = 'hidden';
    return g.querySelector('.modal');
  }
  function closeModal() {
    const g = document.getElementById('globalModal');
    if (!g) return;
    g.classList.remove('open');
    document.body.style.overflow = '';
  }

  function openCodeModal() {
    const m = openModal(`
      <h2>Enter a tree code</h2>
      <p class="muted small">Paste a friend's tree link or the code from their message.</p>
      <label class="field"><span class="label">Tree code or link</span>
        <input type="text" id="gcInput" placeholder="e.g. k7Qm2x or wishbough.onrender.com/t/k7Qm2x" autocomplete="off"></label>
      <button class="btn btn-pine btn-wide" id="gcGo">Open tree</button>`);
    const input = m.querySelector('#gcInput');
    setTimeout(() => input.focus(), 60);
    const go = () => {
      const raw = input.value.trim();
      const match = raw.match(/([A-Za-z0-9_-]{4,})\s*$/);
      if (!match) return toast('Enter a tree code or link.');
      location.href = '/t/' + match[1];
    };
    m.querySelector('#gcGo').addEventListener('click', go);
    input.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
  }

  function openLangModal() {
    const lang = currentLang();
    const rows = LANGS.map(([code, label]) => `
      <button class="menu-row" style="border-radius:12px;background:${code === lang ? 'color-mix(in srgb, var(--accent) 14%, transparent)' : 'var(--surface-2)'};border:1px solid var(--line);margin-bottom:6px;color:var(--ink)"
        data-lang="${code}">
        <span class="m-ico" style="color:var(--accent)">${code === lang ? '✓' : ''}</span>
        <span class="m-label" style="color:var(--ink)">${label}</span>
      </button>`).join('');
    const m = openModal(`<h2>Language</h2><p class="muted small">Applies to new wishes and your greeting card.</p><div id="langList">${rows}</div>`);
    m.querySelectorAll('[data-lang]').forEach(b => b.addEventListener('click', () => {
      try { localStorage.setItem('deco:lang', b.dataset.lang); } catch (e) {}
      const v = document.getElementById('langValue');
      if (v) v.textContent = langLabel(b.dataset.lang);
      closeModal();
      toast('Language set to ' + langLabel(b.dataset.lang));
    }));
  }

  /* ------------------------------- pickers -------------------------------- */
  function pickerStyles(selected) {
    return Object.keys(DecoArt.styles).map(id => `
      <button type="button" class="pick ${id === selected ? 'selected' : ''}" data-style="${id}" title="${DecoArt.styles[id].name}" aria-label="${DecoArt.styles[id].name} tree">
        ${DecoArt.treeSVG({ style: id, topper: 'star' })}
      </button>`).join('');
  }
  function pickerToppers(selected) {
    return Object.keys(DecoArt.toppers).map(id => `
      <button type="button" class="pick ${id === selected ? 'selected' : ''}" data-topper="${id}" title="${DecoArt.toppers[id].name}" aria-label="${DecoArt.toppers[id].name}">
        ${DecoArt.topperSVG(id, { size: 40 })}
      </button>`).join('');
  }
  function pickerOrnaments(selected) {
    return DecoArt.ornamentIds.map(id => `
      <button type="button" class="pick ${id === selected ? 'selected' : ''}" data-ornament="${id}" title="${DecoArt.ornaments[id].name}" aria-label="${DecoArt.ornaments[id].name}">
        ${DecoArt.ornamentSVG(id)}
      </button>`).join('');
  }

  // Fit a square-ish WebGL stage into the viewport so the tree is fully visible.
  function fitStage(canvas, opts) {
    opts = opts || {};
    const max = opts.max || 440, pad = opts.pad || 264;
    function resizeStage() {
      const h = Math.max(opts.min || 280, Math.min(max, window.innerHeight - pad));
      if (canvas.parentElement) canvas.parentElement.style.height = h + 'px';
      canvas.style.height = h + 'px';
      return h;
    }
    const height = resizeStage();
    window.addEventListener('resize', resizeStage, { passive: true });
    return height;
  }

  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function debounce(fn, ms) {
    let t = null;
    return function () {
      clearTimeout(t);
      const args = arguments;
      t = setTimeout(() => fn.apply(null, args), ms);
    };
  }

  /* ------------------------------- boot ----------------------------------- */
  initTheme();
  document.addEventListener('DOMContentLoaded', () => {
    initSnow();
    initDrawer();
    hydrateIcons();
    try {
      const message = sessionStorage.getItem('deco:flash');
      if (message) { sessionStorage.removeItem('deco:flash'); toast(message); }
    } catch (e) {}
  });

  window.DM = {
    api, icon, hydrateIcons, toast, copy, initSnow, deviceToken,
    treeAccess, setTreeAccess, forgetTree, flash,
    mine, setMine, myCodes, favCodes, toggleFav,
    pickerStyles, pickerToppers, pickerOrnaments,
    escapeHtml, debounce,
    openDrawer, closeDrawer, openModal, closeModal, openCodeModal, openLangModal,
    currentLang, langLabel, applyTheme, fitStage
  };
})();
