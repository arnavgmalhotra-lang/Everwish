/* Wishbough — wish reminders.
 *
 * No email service, no cron job, no cost. A reminder here is a mix of three
 * things that all work on a static-ish site:
 *
 *  1. IN-PAGE NUDGE — a gentle card shown at most once per day, computed from
 *     the trees already saved in this browser (localStorage `deco:mine:*`).
 *     e.g. "Alex's tree has 2 wishes — nudge 3 friends?" or "6 days until
 *     your wishes open."
 *  2. BROWSER NOTIFICATION — opt-in. Uses the Notifications API with a
 *     timers-free design: we recompute on every visit, so nothing needs to
 *     run in the background and nothing breaks when the tab is closed.
 *  3. CALENDAR FILE — "Remind me on Dec 25" downloads a tiny .ics that your
 *     phone's own calendar will remind you about, forever. This is the only
 *     reminder that fires while the site is closed, and it costs us nothing.
 *
 * Deliberately conservative: never more than one nudge per day, always
 * dismissible, and silence is remembered for a week.
 */
(function () {
  'use strict';

  const KEY_LAST = 'deco:remind:last';
  const KEY_SNOOZE = 'deco:remind:snooze';
  const KEY_NOTIFY = 'deco:remind:notify';

  const DAY = 86400000;
  const now = Date.now();

  /* ───────────────────────────── helpers ───────────────────────────── */

  function ls(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  function daysUntilDec25() {
    const t = new Date();
    let y = t.getFullYear();
    let open = new Date(y, 11, 25, 0, 0, 0);
    if (t > open) open = new Date(y + 1, 11, 25, 0, 0, 0);
    return Math.max(0, Math.ceil((open - t) / DAY));
  }

  function openDate() {
    const t = new Date();
    let open = new Date(t.getFullYear(), 11, 25, 0, 0, 0);
    if (t > open) open = new Date(t.getFullYear() + 1, 11, 25, 0, 0, 0);
    return open;
  }

  /* Trees this device created: deco:mine → list of codes */
  function myTreeCodes() {
    try {
      const raw = ls('deco:mine');
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.filter(x => typeof x === 'string');
      return Object.keys(parsed || {});
    } catch (e) { return []; }
  }

  async function fetchMyTrees() {
    const codes = myTreeCodes().slice(0, 8);
    const out = [];
    for (const code of codes) {
      try {
        const r = await fetch('/api/trees/' + encodeURIComponent(code), { headers: { 'x-deco-token': token() } });
        if (!r.ok) continue;
        const d = await r.json();
        if (d && d.tree) out.push(Object.assign({ code }, d.tree, { open: d.open }));
      } catch (e) {}
    }
    // Legacy Christmas reminders do not apply to custom-date trees.
    return out.filter(tree => !tree.scheduledOpening);
  }

  function token() {
    if (window.DM && DM.deviceToken) return DM.deviceToken();
    return ls('deco:token') || '';
  }

  /* ───────────────────────── what should we say? ───────────────────────── */

  function buildMessage(trees) {
    if (!trees.length) return null;
    const days = daysUntilDec25();

    // the tree with the most wishes is the most interesting one
    const best = trees.slice().sort((a, b) => (b.wishCount || 0) - (a.wishCount || 0))[0];
    const total = trees.reduce((n, t) => n + (t.wishCount || 0), 0);

    // nothing has happened yet → encourage the first share
    if (total === 0) {
      return {
        eyebrow: 'A nudge',
        title: 'Your tree is still bare',
        body: 'Nobody has hung a wish on ' + best.name + ' yet. One link in a group chat usually does it.',
        cta: 'Open my tree',
        href: '/t/' + best.code
      };
    }

    // opening day is close → the most useful reminder
    if (days <= 7) {
      return {
        eyebrow: days === 0 ? 'Today' : days + (days === 1 ? ' day' : ' days') + ' to go',
        title: days === 0 ? 'Your wishes open today 🎉' : 'Your wishes open in ' + days + (days === 1 ? ' day' : ' days'),
        body: total + (total === 1 ? ' wish is' : ' wishes are') + ' waiting on ' + best.name + '. Save the date so you don\'t miss it.',
        cta: 'Open my tree',
        href: '/t/' + best.code,
        calendar: true
      };
    }

    // plenty of wishes → invite one more friend
    if (best.wishCount >= 3) {
      return {
        eyebrow: 'Going well',
        title: best.wishCount + ' wishes on ' + best.name,
        body: 'Friends keep arriving. Share the link once more and see who else turns up before the 25th.',
        cta: 'Share again',
        href: '/t/' + best.code
      };
    }

    return {
      eyebrow: 'Reminder',
      title: 'Your tree opens on the 25th',
      body: total + (total === 1 ? ' wish is' : ' wishes are') + ' sealed and waiting. Add a few more friends between now and then.',
      cta: 'Open my tree',
      href: '/t/' + best.code,
      calendar: true
    };
  }

  /* ───────────────────────── the nudge card ───────────────────────── */

  function alreadyNudged() {
    const last = Number(ls(KEY_LAST) || 0);
    const snooze = Number(ls(KEY_SNOOZE) || 0);
    if (now - snooze < 7 * DAY) return true;       // dismissed recently
    return now - last < DAY;                        // only one per day
  }

  function showNudge(msg) {
    const wrap = document.createElement('div');
    wrap.className = 'reminder-card';
    wrap.setAttribute('role', 'status');
    wrap.innerHTML =
      '<div class="reminder-body">' +
        '<p class="reminder-eyebrow">' + msg.eyebrow + '</p>' +
        '<h3>' + msg.title + '</h3>' +
        '<p class="reminder-text">' + msg.body + '</p>' +
        (msg.calendar ? '<button class="chip-btn" type="button" data-ics>＋ Add to calendar</button>' : '') +
      '</div>' +
      '<div class="reminder-actions">' +
        '<a class="btn btn-primary btn-sm" href="' + msg.href + '">' + msg.cta + '</a>' +
        '<button class="reminder-x" type="button" aria-label="Dismiss">×</button>' +
      '</div>';

    document.body.appendChild(wrap);
    requestAnimationFrame(() => wrap.classList.add('show'));

    wrap.querySelector('.reminder-x').addEventListener('click', () => {
      wrap.classList.remove('show');
      setTimeout(() => wrap.remove(), 320);
      lsSet(KEY_SNOOZE, String(Date.now()));
    });
    const icsBtn = wrap.querySelector('[data-ics]');
    if (icsBtn) icsBtn.addEventListener('click', downloadICS);

    // auto-dismiss after a while so it never feels like a modal
    setTimeout(() => {
      if (document.body.contains(wrap)) {
        wrap.classList.remove('show');
        setTimeout(() => wrap.remove(), 320);
      }
    }, 16000);
  }

  /* ───────────────────────── .ics calendar reminder ───────────────────────── */

  function downloadICS() {
    const d = openDate();
    const stamp = (dt) => dt.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    const end = new Date(d.getTime() + 30 * 60000);
    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Wishbough//Wishes//EN',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'BEGIN:VEVENT',
      'UID:' + d.getTime() + '@deco-my-tree',
      'DTSTAMP:' + stamp(new Date()),
      'DTSTART:' + stamp(d),
      'DTEND:' + stamp(end),
      'SUMMARY:Your Christmas wishes open 🎄',
      'DESCRIPTION:Every wish your friends hung on your tree becomes readable today. Open your tree and read them one by one.',
      'BEGIN:VALARM',
      'TRIGGER:-PT0M',
      'ACTION:DISPLAY',
      'DESCRIPTION:Your Christmas wishes open 🎄',
      'END:VALARM',
      'END:VEVENT',
      'END:VCALENDAR'
    ];
    const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'deco-my-tree-wishes.ics';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    if (window.DM && DM.toast) DM.toast('Calendar reminder saved — your phone will remind you on the 25th');
  }

  /* ───────────────────────── browser notification (opt-in) ───────────────────────── */

  const notifyBtnHTML = '<button class="chip-btn" id="remindNotify" type="button">🔔 Remind me</button>';

  async function enableNotifications() {
    if (!('Notification' in window)) {
      if (window.DM && DM.toast) DM.toast('This browser can\'t show notifications — use the calendar instead.');
      downloadICS();
      return;
    }
    let perm = Notification.permission;
    if (perm === 'default') perm = await Notification.requestPermission();
    if (perm !== 'granted') {
      if (window.DM && DM.toast) DM.toast('Notifications blocked — the calendar file still works.');
      return;
    }
    lsSet(KEY_NOTIFY, '1');
    const days = daysUntilDec25();
    try {
      new Notification('Wishbough', {
        body: days === 0
          ? 'Your wishes open today 🎉'
          : 'Reminder set. Your wishes open in ' + days + (days === 1 ? ' day' : ' days') + '.',
        icon: '/img/favicon.svg',
        badge: '/img/favicon.svg'
      });
    } catch (e) {}
    if (window.DM && DM.toast) DM.toast('Reminder on — we\'ll nudge you when you visit');
  }

  /* notifications can only fire while the page is open, so check on arrival */
  function maybeNotify(trees) {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    const lastNotif = Number(ls('deco:remind:notifiedAt') || 0);
    if (now - lastNotif < DAY) return;
    const days = daysUntilDec25();
    const total = trees.reduce((n, t) => n + (t.wishCount || 0), 0);
    if (total === 0 && days > 7) return;
    try {
      new Notification('Wishbough', {
        body: days === 0
          ? 'Your wishes open today 🎉'
          : total + (total === 1 ? ' wish is' : ' wishes are') + ' sealed and waiting. ' + days + ' days to go.',
        icon: '/img/favicon.svg'
      });
      lsSet('deco:remind:notifiedAt', String(now));
    } catch (e) {}
  }

  /* ───────────────────────── boot ───────────────────────── */

  async function init() {
    if (!myTreeCodes().length) return;         // nothing of ours to remind about
    if (alreadyNudged()) return;
    const trees = await fetchMyTrees();
    if (!trees.length) return;
    const msg = buildMessage(trees);
    if (!msg) return;
    showNudge(msg);
    lsSet(KEY_LAST, String(now));
    maybeNotify(trees);
  }

  // let the tree page add the "remind me" chip next to its share buttons
  window.DMReminders = {
    enable: enableNotifications,
    downloadICS,
    daysUntilDec25,
    notifyButtonHTML: () => notifyBtnHTML,
    init
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => setTimeout(init, 1200));
  } else {
    setTimeout(init, 1200);
  }
})();
