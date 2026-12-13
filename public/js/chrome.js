/* Wishbough — shared header + footer chrome, injected on every page */
(function () {
  'use strict';

  function brandMark() {
    return `<span class="brand-mark" aria-hidden="true">
      <svg viewBox="0 0 32 32" fill="none"><path d="M7 25C12 22 17 17 24 7M15 19c-5-.3-7-3.3-7-6 3.5 0 6 1.4 7.5 4.5M19 14c.2-4 3-6 6-6 0 3-1.4 5.4-4.5 7M11.5 22c-.5-3.3-3-4.8-5.5-4.5.4 2.7 2 4.6 5 5.5" stroke="#FFF4E6" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M25 18l.8 2.1L28 21l-2.2.8L25 24l-.8-2.2L22 21l2.2-.9z" fill="#FFD38F"/></svg>
    </span>`;
  }

  function header(active) {
    const link = (href, label, key) =>
      `<a class="link" href="${href}" ${active === key ? 'style="color:var(--ink)"' : ''}>${label}</a>`;
    return `
    <header class="topbar">
      <a class="brand" href="/" aria-label="Wishbough — home">${brandMark()}<span class="brand-name">Wishbough</span><span class="brand-short" aria-hidden="true">Wish</span></a>
      <nav class="topnav">
        ${link('/#how', 'How it works', 'how')}
        ${link('/top', 'Leaderboard', 'top')}
        ${link('/me', 'My trees', 'me')}
        <a class="btn btn-ghost btn-sm" href="/create">Create my tree</a>
        <button class="icon-btn" data-theme-toggle aria-label="Toggle theme"></button>
        <button class="icon-btn" data-menu-open aria-label="Open menu" title="Menu">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" fill="none"/></svg>
        </button>
      </nav>
    </header>`;
  }

  function footer() {
    return `
    <footer class="site-footer">
      <div class="credit-line">Made with <span class="heart">♥</span> by <b>Arnav Malhotra</b></div>
      <div class="footer-links">
        <a href="/create">Create a tree</a>
        <a href="/top">Leaderboard</a>
        <a href="/advent">Advent Calendar</a>
        <a href="/wishlist">Wish List</a>
        <a href="/santa">Secret Santa</a>
        <a href="/gesture">Gesture Tree</a>
        <a href="/gifts">Gifts</a>
        <a href="/feedback">Feedback</a>
        <a href="/admin" class="footer-admin">Admin</a>
      </div>
      <p class="fine">Wishbough · A free tree your friends decorate with wishes · Wishes open Dec 25</p>
    </footer>`;
  }

  window.DMChrome = {
    mount(opts) {
      opts = opts || {};
      const h = document.querySelector('header.topbar');
      if (h) h.outerHTML = header(opts.active); else document.body.insertAdjacentHTML('afterbegin', header(opts.active));
      const f = document.querySelector('footer.site-footer');
      if (f) f.outerHTML = footer(); else document.body.insertAdjacentHTML('beforeend', footer());
      if (window.DM && DM.applyTheme) {
        DM.applyTheme(document.documentElement.getAttribute('data-theme') || 'dark');
      }
      // Background music mounts itself into the freshly built header.
      if (window.DMMusic && DMMusic.mount) DMMusic.mount();
    }
  };

  /* Every page loads chrome.js, so loading the ambience from here means the
     music button appears site-wide without touching 14 separate HTML files. */
  (function loadExtras() {
    ['music', 'reminders'].forEach(name => {
      if (document.querySelector('script[data-' + name + ']')) return;
      const s = document.createElement('script');
      s.src = '/js/' + name + '.js';
      s.defer = true;
      s.setAttribute('data-' + name, '1');
      document.head.appendChild(s);
    });
  })();
})();
