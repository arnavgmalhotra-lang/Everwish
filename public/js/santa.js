/* Deco My Tree — Secret Santa */
(function () {
  'use strict';
  const { toast, escapeHtml, copy, api } = window.DM;
  DMChrome.mount({ active: 'santa' });
  document.querySelectorAll('[data-icon]').forEach(el => { el.innerHTML = DM.icon(el.dataset.icon); });

  const KEY = 'deco:santa';
  let people = [];
  try { people = JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { people = []; }

  const listEl = document.getElementById('peopleList');
  const input = document.getElementById('personInput');
  const resultEl = document.getElementById('santaResult');

  function save() { try { localStorage.setItem(KEY, JSON.stringify(people)); } catch (e) {} }

  function renderPeople() {
    listEl.innerHTML = people.length
      ? people.map((p, i) => `
        <span class="person-chip">${escapeHtml(p.name)}
          <button data-remove="${i}" aria-label="Remove ${escapeHtml(p.name)}">×</button>
        </span>`).join('')
      : '<span class="muted small">Nobody yet — add three names to start.</span>';
    listEl.querySelectorAll('[data-remove]').forEach(b => b.addEventListener('click', () => {
      people.splice(Number(b.dataset.remove), 1);
      save(); renderPeople();
    }));
  }

  function addPerson() {
    const name = input.value.trim().replace(/\s+/g, ' ');
    if (!name) return;
    if (people.length >= 24) return toast('24 people is plenty for one draw.');
    if (people.some(p => p.name.toLowerCase() === name.toLowerCase())) return toast('That name is already in the draw.');
    people.push({ name });
    input.value = '';
    save(); renderPeople();
    input.focus();
  }

  document.getElementById('addPersonBtn').addEventListener('click', addPerson);
  input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); addPerson(); } });

  /* fair derangement: random cycle, guaranteed no self-matches when possible */
  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  function derangement(n) {
    for (let tries = 0; tries < 200; tries++) {
      const order = shuffle([...Array(n).keys()]);
      if (order.every((v, i) => v !== i)) return order;
    }
    return [...Array(n).keys()].map(i => (i + 1) % n);
  }

  document.getElementById('drawBtn').addEventListener('click', async () => {
    if (people.length < 3) return toast('Add at least three people first.');
    const order = derangement(people.length);
    const groups = [];
    const entries = [];
    resultEl.innerHTML = '<p class="muted" style="text-align:center">Writing private links…</p>';

    try {
      for (let i = 0; i < people.length; i++) {
        const giver = people[i].name;
        const receiver = people[order[i]].name;
        const d = await api('/santa', { method: 'POST', body: { giver, receiver, group: groups.length } });
        entries.push({ giver, receiver, code: d.code, url: location.origin + '/santa/s/' + d.code });
      }
      const rows = entries.map(e => `
        <div class="assign-row">
          <span>${escapeHtml(e.giver)} → ✨</span>
          <button class="chip-btn" data-copy="${escapeHtml(e.url)}">Copy ${escapeHtml(e.giver)}’s link</button>
        </div>`).join('');
      resultEl.innerHTML = `
        <div class="santa-result">
          <div class="hat">🎅</div>
          <h3 style="margin:6px 0 2px">Names are drawn!</h3>
          <p class="muted small" style="margin:0 0 4px">Send each person their own link. It reveals only their match — not anyone else’s.</p>
          <div class="assign-grid">${rows}</div>
          <div style="display:flex;gap:8px;justify-content:center;margin-top:16px;flex-wrap:wrap">
            <button class="chip-btn" id="copyAll">Copy all links</button>
            <button class="chip-btn" id="redraw">Redraw</button>
          </div>
        </div>`;
      resultEl.querySelectorAll('[data-copy]').forEach(b => b.addEventListener('click', async () => {
        const ok = await copy(b.dataset.copy);
        toast(ok ? 'Link copied' : 'Copy failed');
      }));
      resultEl.querySelector('#copyAll').addEventListener('click', async () => {
        const text = entries.map(e => `${e.giver}: ${e.url}`).join('\n');
        const ok = await copy(text);
        toast(ok ? 'All links copied' : 'Copy failed');
      });
      resultEl.querySelector('#redraw').addEventListener('click', () => document.getElementById('drawBtn').click());
      toast('Everyone has a secret match 🎁');
    } catch (err) {
      resultEl.innerHTML = `<p class="muted" style="text-align:center">Could not create the links. ${escapeHtml(err.message || '')}</p>`;
    }
  });

  renderPeople();
})();
