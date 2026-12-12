/* Deco My Tree — Advent Calendar */
(function () {
  'use strict';
  const { toast, escapeHtml, openModal, closeModal } = window.DM;
  DMChrome.mount({ active: 'advent' });

  const NOTES = {
    1: ['🕯️', 'Light the first candle', 'Slow evenings are not wasted evenings. Tonight, put the phone down first and light something — a candle, a lamp, the tree.'],
    2: ['💌', 'Send a note for no reason', 'Pick one person you have not spoken to this month and send one honest line. Nothing else needed.'],
    3: ['🍪', 'Bake something small', 'It does not need to be a gingerbread village. Six cookies count. So does sharing them.'],
    4: ['🧦', 'Warm socks day', 'Wear your softest socks and take the long way home. Winter is better at walking pace.'],
    5: ['🎵', 'One song, all the way through', 'Play the song that always means December to you. No skipping. Yes, the whole intro.'],
    6: ['📞', 'Call the person who calls you', 'There is always one person who always rings first. Beat them to it today.'],
    7: ['🌿', 'Bring green inside', 'A sprig of pine, a stray branch, supermarket holly. Green makes a room smell like holidays.'],
    8: ['📷', 'One photo, printed', 'Find a photo from this year and actually print it. Or send it to someone who would frame it.'],
    9: ['☕', 'Make two cups', 'Whatever you make for yourself today, make a second one and hand it to someone.'],
    10: ['✂️', 'Make a paper star', 'Fold one from anything you have. It is impossible to make a paper star and stay grumpy.'],
    11: ['🧣', 'Give away a scarf', 'Everyone has one too many. Someone is cold this week. You know who.'],
    12: ['🍊', 'Eat something orange', 'Winter citrus is criminally underrated. Peel it slowly, share the segments.'],
    13: ['✉️', 'Write a wish down', 'Write one wish in ink. Paper wishes seem to travel further than typed ones.'],
    14: ['🕰️', 'Be ten minutes early', 'To one thing. Just one. See how the whole day feels calmer.'],
    15: ['🌟', 'Give an anonymous compliment', 'Leave one good sentence on someone’s tree — that is what ornaments are for.'],
    16: ['🍲', 'Cook double', 'Whatever is for dinner, make a second portion and give it away tonight.'],
    17: ['🎁', 'Wrap one thing badly', 'Wrapping is not the point. Tuck a note inside the folds and let it be skewiff.'],
    18: ['🧤', 'Leave gloves for the cold', 'Old gloves, old blanket, old coat — a shelter or a neighbour is a good home.'],
    19: ['🐾', 'Feed a bird', 'A handful of seeds on a windowsill. It costs almost nothing and looks like a postcard.'],
    20: ['🧩', 'Learn one neighbour’s name', 'The one you nod at. Ask, remember it, use it next time.'],
    21: ['🪵', 'Make one fire-place thing', 'Even if it is just a candle in a jar. Cosy is a decision.'],
    22: ['🧠', 'Remember one story', 'Ask an older relative for a Christmas story you have never heard. Write it down.'],
    23: ['🫖', 'Do the dishes quietly', 'Take someone else’s chore tonight without announcing it. Especially before the 24th.'],
    24: ['✨', 'Tonight: nothing but together', 'No wrapping, no cooking, no last errands after six. Sit near the people you love and let the tree just be lit.']
  };

  const state = {
    opened: {},
    notes: {}
  };
  try { state.opened = JSON.parse(localStorage.getItem('deco:advent:opened') || '{}'); } catch (e) {}
  try { state.notes = JSON.parse(localStorage.getItem('deco:advent:notes') || '{}'); } catch (e) {}

  function save() {
    try {
      localStorage.setItem('deco:advent:opened', JSON.stringify(state.opened));
      localStorage.setItem('deco:advent:notes', JSON.stringify(state.notes));
    } catch (e) {}
  }

  const today = new Date();
  const dayOfMonth = (today.getMonth() === 11) ? today.getDate() : 1;
  const isDecember = today.getMonth() === 11;
  const grid = document.getElementById('adventGrid');
  const detail = document.getElementById('adventDetail');
  const counter = document.getElementById('adventCounter');

  const plan = ['🌲', '🕯️', '❄️', '🍪', '✉️', '🌟', '🎁', '🧣', '☕', '🍊', '✂️', '🎶'];

  if (counter && isDecember) {
    const left = 25 - today.getDate();
    counter.textContent = left > 0
      ? `Today is December ${today.getDate()} — ${left} little ${left === 1 ? 'day' : 'days'} until Christmas.`
      : 'Merry Christmas! Every door is open now.';
  } else if (counter) {
    counter.textContent = 'Doors unlock in December. Day 1 is free any time, so you can start the habit early.';
  }

  function available(n) {
    if (!isDecember) return n === 1;
    return n <= today.getDate();
  }

  function show(n) {
    if (!available(n)) {
      toast(`Door ${n} opens on December ${n}.`);
      return;
    }
    if (n > 24) return;
    if (!state.opened[n]) { state.opened[n] = true; save(); render(); }
    const [emoji, title, text] = NOTES[n];
    const mine = state.notes[n] || '';
    detail.innerHTML = `
      <div class="big">${emoji}</div>
      <h3>Door ${n} · ${escapeHtml(title)}</h3>
      <p style="max-width:56ch;margin:0 auto">${escapeHtml(text)}</p>
      ${mine ? `<p style="margin-top:10px;color:var(--accent);font-weight:800;font-size:.86rem">Your note: ${escapeHtml(mine)}</p>` : ''}
      <div style="display:flex;gap:8px;justify-content:center;margin-top:16px;flex-wrap:wrap">
        <button class="chip-btn" id="adventNote">✏️ ${mine ? 'Edit' : 'Add'} my note</button>
        <button class="chip-btn" id="adventTree">🎄 Hang a wish on a tree</button>
      </div>`;
    detail.querySelector('#adventTree').addEventListener('click', () => { location.href = '/create'; });
    detail.querySelector('#adventNote').addEventListener('click', () => {
      const m = openModal(`<h2>Door ${n} · your note</h2>
        <p class="muted small">What is your version of this little kindness? It stays on this device.</p>
        <label class="field"><span class="label">Your note</span>
          <textarea id="advNoteText" maxlength="200">${escapeHtml(mine)}</textarea>
          <span class="counter"><span>Saved to this device</span><span id="advNoteCount">${mine.length}/200</span></span></label>
        <button class="btn btn-pine btn-wide" id="advNoteSave">Save note</button>`);
      const ta = m.querySelector('#advNoteText');
      const cnt = m.querySelector('#advNoteCount');
      ta.addEventListener('input', () => { cnt.textContent = ta.value.length + '/200'; });
      m.querySelector('#advNoteSave').addEventListener('click', () => {
        state.notes[n] = ta.value.trim();
        save(); closeModal(); show(n); toast('Note saved');
      });
    });
  }

  function render() {
    if (!grid) return;
    grid.innerHTML = '';
    for (let n = 1; n <= 24; n++) {
      const open = state.opened[n];
      const ok = available(n);
      const isToday = isDecember && n === today.getDate();
      const [emoji] = NOTES[n];
      const cell = document.createElement('button');
      cell.className = 'door' + (ok ? '' : ' locked') + (open ? ' opened' : '') + (isToday ? ' today' : '');
      cell.innerHTML = open
        ? `<span class="d-emoji">${emoji}</span><span class="d-tag">day ${n}</span>`
        : `<span class="d-num">${n}</span><span class="d-tag">${ok ? (isToday ? 'today' : 'open') : 'locked'}</span>`;
      cell.addEventListener('click', () => show(n));
      grid.appendChild(cell);
    }
  }

  render();
  if (isDecember && available(today.getDate())) {
    const started = Object.keys(state.opened).length > 0;
    if (!started) show(today.getDate());
  }
})();
