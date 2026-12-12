/* Deco My Tree — shared header + footer chrome, injected on every page */
(function () {
  'use strict';

  function brandMark() {
    return `<span class="brand-mark" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none"><path d="M12 2.6l3.5 5h-1.9l3 4.3h-2.3l3.6 5.3H6.1l3.6-5.3H7.4l3-4.3H8.5z" fill="#EAF7EE" stroke="#0E3A26" stroke-width="1"/><rect x="11" y="17.4" width="2" height="3.4" rx=".6" fill="#B98A4E"/></svg>
    </span>`;
  }

  function header(active) {
    const link = (href, label, key) =>
      `<a class="link" href="${href}" ${active === key ? 'style="color:var(--ink)"' : ''}>${label}</a>`;
    return `
    <header class="topbar">
      <a class="brand" href="/" aria-label="Deco My Tree — home">${brandMark()}<span class="brand-name">Deco My Tree</span><span class="brand-short" aria-hidden="true">Deco</span></a>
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
      <p class="fine">Deco My Tree · A free tree your friends decorate with wishes · Wishes open Dec 25</p>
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
