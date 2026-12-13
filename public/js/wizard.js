/* Wishbough — 5-step create wizard.
   Steps: 1 name · 2 tree name · 3 style · 4 topper · 5 background → share */
(function () {
  'use strict';
  const { api, toast, copy, setMine } = window.DM;
  const $ = id => document.getElementById(id);

  // The wizard draws its own top bar (progress + close). We still mount the
  // site chrome so the music / theme / menu controls exist for the shared
  // scripts, then hide the bar itself in wizard.css.
  DMChrome.mount({});

  /* The site header is hidden on this page, so give the wizard its own music
     control in the corner — it drives the very same DMMusic instance. */
  function wizardMusicButton() {
    if (!window.DMMusic || document.getElementById('wizMusic')) return;
    const b = document.createElement('button');
    b.id = 'wizMusic';
    b.className = 'wiz-music';
    b.type = 'button';
    b.setAttribute('aria-label', 'Toggle background music');
    const paint = () => {
      const on = window.DMMusic.isPlaying();
      b.textContent = on ? '♪' : '♪̸';
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    };
    b.addEventListener('click', () => { window.DMMusic.toggle(); setTimeout(paint, 30); });
    const close = document.getElementById('wizClose');
    close.parentElement.insertBefore(b, close);
    paint();
  }
  setTimeout(wizardMusicButton, 200);

  /* ───────────────────────── state ───────────────────────── */

  const STYLE_ORDER = ['forest', 'ice', 'rose', 'midnight', 'candy', 'snow', 'gold', 'noel'];
  const TOPPER_ORDER = ['star', 'northstar', 'bell', 'bow', 'crown', 'snowflake'];

  // backgrounds are purely cosmetic — they set the stage, not the server data
  const SCENES = [
    { id: 'classic', name: 'Classic', emoji: '' },
    { id: 'starry', name: 'Starry night', emoji: '' },
    { id: 'hearth', name: 'Hearth', emoji: '' },
    { id: 'snowglobe', name: 'Snow globe', emoji: '' },
    { id: 'aurora', name: 'Aurora', emoji: '' },
    { id: 'moonlight', name: 'Moonlight', emoji: '' }
  ];

  const state = {
    step: 0,
    owner: '',
    name: '',
    style: 'forest',
    topper: 'star',
    scene: 'classic', pet: 'none', note: '',
    code: null,
    openDate: '', occasion: 'christmas'
  };

  const todayUTC = new Date().toISOString().slice(0, 10);
  let christmas = todayUTC.slice(0, 4) + '-12-25';
  if (christmas < todayUTC) christmas = (Number(todayUTC.slice(0, 4)) + 1) + '-12-25';
  $('treeOpenDate').min = todayUTC;
  $('treeOpenDate').value = christmas;
  state.openDate = christmas;
  $('treeOpenDate').addEventListener('change', e => { state.openDate = e.target.value; });
  $('treeOccasion').addEventListener('change', e => { state.occasion = e.target.value; });
  const PET_ICONS = { none: '', cat: '🐈', dog: '🐕', owl: '🦉', reindeer: '🦌' };
  $('treePet').addEventListener('change', e => { state.pet = e.target.value; $('wizPet').textContent = PET_ICONS[state.pet] || ''; });
  $('treeDedication').addEventListener('input', e => { state.note = e.target.value; });

  const TOTAL_STEPS = 5; // steps 0..4 answer questions; 5 is the share screen

  /* ───────────────────────── elements ───────────────────────── */

  const el = {
    bars: $('wizBars'),
    count: $('wizCount'),
    kicker: $('wizKicker'),
    title: $('wizTitle'),
    sub: $('wizSub'),
    stage: $('wizStage'),
    tree: $('wizTree'),
    badge: $('wizNameBadge'),
    next: $('wizNext'),
    hint: $('wizHint'),
    back: $('wizBack'),
    close: $('wizClose'),
    owner: $('ownerInput'),
    ownerCount: $('ownerCount'),
    name: $('nameInput'),
    nameCount: $('nameCount'),
    styleStrip: $('styleStrip'),
    topperStrip: $('topperStrip'),
    sceneStrip: $('sceneStrip'),
    styleName: $('styleName'),
    styleIndex: $('styleIndex'),
    topperName: $('topperName'),
    topperIndex: $('topperIndex')
  };

  /* ───────────────────────── copy per step ───────────────────────── */

  const COPY = [
    { kicker: 'New tree', title: 'What should we call you?', sub: 'It goes on your tree.', cta: 'Next' },
    { kicker: 'New tree', title: 'Name your tree', sub: 'Something your friends will recognise.', cta: 'Next' },
    { kicker: 'New tree', title: 'Choose your tree', sub: 'You can change it later in tree settings.', cta: 'Next' },
    { kicker: 'New tree', title: 'Choose a tree topper', sub: 'The finishing touch.', cta: 'Next' },
    { kicker: 'Almost there', title: 'Make it yours', sub: 'Pick a scene, companion and opening date.', cta: 'Save my tree' },
    { kicker: 'Your tree is ready', title: 'Share your link', sub: 'Anyone with this link can hang a wish.', cta: null }
  ];

  /* ───────────────────────── tree preview ───────────────────────── */

  function drawTree(pop) {
    el.tree.innerHTML = DecoArt.treeSVG({ style: state.style, topper: state.topper });
    if (pop) {
      el.tree.classList.remove('pop');
      void el.tree.offsetWidth; // restart the animation
      el.tree.classList.add('pop');
    }
  }

  function paintStage() {
    el.stage.className = 'wiz-stage scene-' + state.scene;
  }

  function refreshBadge() {
    const label = state.name.trim() || (state.owner.trim() ? state.owner.trim() + "'s tree" : '');
    if (label && state.step >= 1) {
      el.badge.hidden = false;
      el.badge.textContent = label;
    } else {
      el.badge.hidden = true;
    }
  }

  /* ───────────────────────── strips ───────────────────────── */

  function buildStyleStrip() {
    el.styleStrip.innerHTML = STYLE_ORDER.map((id, i) => {
      const st = DecoArt.styles[id];
      return `<button class="wiz-thumb${id === state.style ? ' selected' : ''}" type="button"
                data-style="${id}" role="option" aria-selected="${id === state.style}"
                aria-label="${st.name}" title="${st.name}"
                style="background:${st.bg}">
                ${DecoArt.treeSVG({ style: id, topper: state.topper })
                  .replace('<svg class="deco-tree"', '<svg class="deco-tree" preserveAspectRatio="xMidYMax meet"')}
              </button>`;
    }).join('');
  }

  function buildTopperStrip() {
    el.topperStrip.innerHTML = TOPPER_ORDER.map(id => {
      const t = DecoArt.toppers[id];
      const svg = DecoArt.topperSVG(id, { uid: 'tp' + id, size: 48 })
        .replace(/<svg([^>]*)>/, '<svg$1 style="width:100%;height:100%">');
      return `<button class="wiz-thumb${id === state.topper ? ' selected' : ''}" type="button"
                data-topper="${id}" role="option" aria-selected="${id === state.topper}"
                aria-label="${t.name}" title="${t.name}">
                <span class="wiz-thumb-emoji">${svg}</span>
              </button>`;
    }).join('');
  }

  function buildSceneStrip() {
    el.sceneStrip.innerHTML = SCENES.map(s => `
      <button class="wiz-thumb scene scene-${s.id}${s.id === state.scene ? ' selected' : ''}" type="button"
        data-scene="${s.id}" role="option" aria-selected="${s.id === state.scene}"
        aria-label="${s.name}" title="${s.name}"></button>`).join('');
  }

  function markSelected(strip, attr, value) {
    strip.querySelectorAll('[data-' + attr + ']').forEach(b => {
      const on = b.dataset[attr] === value;
      b.classList.toggle('selected', on);
      b.setAttribute('aria-selected', on);
    });
  }

  function refreshCarouselLabels() {
    const si = STYLE_ORDER.indexOf(state.style);
    el.styleName.textContent = DecoArt.styles[state.style].name;
    el.styleIndex.textContent = (si + 1) + ' / ' + STYLE_ORDER.length;

    const ti = TOPPER_ORDER.indexOf(state.topper);
    el.topperName.textContent = DecoArt.toppers[state.topper].name;
    el.topperIndex.textContent = (ti + 1) + ' / ' + TOPPER_ORDER.length;
  }

  /* scroll a chosen thumb into view inside its strip */
  function reveal(strip, selector) {
    const node = strip.querySelector(selector);
    if (node && node.scrollIntoView) {
      node.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    }
  }

  /* ───────────────────────── steps ───────────────────────── */

  function render() {
    // progress bars
    el.bars.innerHTML = Array.from({ length: TOTAL_STEPS }, (_, i) =>
      `<i class="${i < state.step ? 'done' : i === state.step ? 'now' : ''}"></i>`).join('');
    el.count.textContent = Math.min(state.step + 1, TOTAL_STEPS) + ' / ' + TOTAL_STEPS;

    const c = COPY[state.step];
    el.kicker.textContent = c.kicker;
    el.title.textContent = c.title;
    el.sub.textContent = c.sub;

    // show only the active step
    document.querySelectorAll('.wiz-step').forEach(s => {
      s.hidden = Number(s.dataset.step) !== state.step;
    });

    // CTA
    const isShare = state.step === 5;
    el.next.hidden = isShare;
    el.hint.hidden = isShare;
    if (!isShare) {
      el.next.textContent = c.cta;
      el.next.disabled = false;
      el.hint.textContent = state.step === 4
        ? 'Choose an occasion and opening date · share one link'
        : 'Free · no sign-up · choose your opening date';
    }

    el.back.disabled = state.step === 0;
    refreshBadge();
    refreshCarouselLabels();

    // keep strips scrolled to the current pick
    if (state.step === 2) reveal(el.styleStrip, '[data-style="' + state.style + '"]');
    if (state.step === 3) reveal(el.topperStrip, '[data-topper="' + state.topper + '"]');
    if (state.step === 4) reveal(el.sceneStrip, '[data-scene="' + state.scene + '"]');
  }

  function go(step) {
    if (step < 0 || step > 5) return;
    state.step = step;
    render();
  }

  function next() {
    if (state.step === 4) return createTree();
    go(state.step + 1);
  }

  /* ───────────────────────── step 1 + 2 inputs ───────────────────────── */

  el.owner.addEventListener('input', () => {
    state.owner = el.owner.value;
    el.ownerCount.textContent = el.owner.value.length + ' / 30';
    refreshBadge();
  });
  el.owner.parentElement.querySelector('.wiz-clear').addEventListener('click', () => {
    el.owner.value = '';
    state.owner = '';
    el.ownerCount.textContent = '0 / 30';
    el.owner.focus();
    refreshBadge();
  });

  el.name.addEventListener('input', () => {
    state.name = el.name.value;
    el.nameCount.textContent = el.name.value.length + ' / 40';
    refreshBadge();
  });
  el.name.parentElement.querySelector('.wiz-clear').addEventListener('click', () => {
    el.name.value = '';
    state.name = '';
    el.nameCount.textContent = '0 / 40';
    el.name.focus();
    refreshBadge();
  });
  $('nameSkip').addEventListener('click', () => {
    el.name.value = '';
    state.name = '';
    el.nameCount.textContent = '0 / 40';
    refreshBadge();
    go(2);
  });

  /* ───────────────────────── style / topper / scene ───────────────────────── */

  el.styleStrip.addEventListener('click', e => {
    const b = e.target.closest('[data-style]');
    if (!b) return;
    state.style = b.dataset.style;
    markSelected(el.styleStrip, 'style', state.style);
    refreshCarouselLabels();
    drawTree(true);
  });

  el.topperStrip.addEventListener('click', e => {
    const b = e.target.closest('[data-topper]');
    if (!b) return;
    state.topper = b.dataset.topper;
    markSelected(el.topperStrip, 'topper', state.topper);
    refreshCarouselLabels();
    drawTree(true);
  });

  el.sceneStrip.addEventListener('click', e => {
    const b = e.target.closest('[data-scene]');
    if (!b) return;
    state.scene = b.dataset.scene;
    markSelected(el.sceneStrip, 'scene', state.scene);
    paintStage();
  });

  function stepPick(list, key, dir) {
    const cur = list.indexOf(state[key]);
    const nxt = (cur + dir + list.length) % list.length;
    state[key] = list[nxt];
    return nxt;
  }

  $('stylePrev').addEventListener('click', () => {
    stepPick(STYLE_ORDER, 'style', -1);
    markSelected(el.styleStrip, 'style', state.style);
    refreshCarouselLabels(); drawTree(true);
    reveal(el.styleStrip, '[data-style="' + state.style + '"]');
  });
  $('styleNext').addEventListener('click', () => {
    stepPick(STYLE_ORDER, 'style', 1);
    markSelected(el.styleStrip, 'style', state.style);
    refreshCarouselLabels(); drawTree(true);
    reveal(el.styleStrip, '[data-style="' + state.style + '"]');
  });
  $('topperPrev').addEventListener('click', () => {
    stepPick(TOPPER_ORDER, 'topper', -1);
    markSelected(el.topperStrip, 'topper', state.topper);
    refreshCarouselLabels(); drawTree(true);
    reveal(el.topperStrip, '[data-topper="' + state.topper + '"]');
  });
  $('topperNext').addEventListener('click', () => {
    stepPick(TOPPER_ORDER, 'topper', 1);
    markSelected(el.topperStrip, 'topper', state.topper);
    refreshCarouselLabels(); drawTree(true);
    reveal(el.topperStrip, '[data-topper="' + state.topper + '"]');
  });

  /* ───────────────────────── create ───────────────────────── */

  async function createTree() {
    if (!$('treeOpenDate').value || !$('treeOpenDate').checkValidity()) { $('treeOpenDate').reportValidity(); return; }
    state.openDate = $('treeOpenDate').value;
    el.next.disabled = true;
    el.next.textContent = 'Planting your tree…';
    try {
      const d = await api('/trees', {
        method: 'POST',
        body: {
          name: state.name.trim() || (state.owner.trim() ? state.owner.trim() + "'s tree" : 'My wish tree'),
          style: state.style,
          topper: state.topper,
          owner: state.owner.trim(),
          openDate: state.openDate, occasion: state.occasion,
          scene: state.scene, pet: state.pet, note: state.note,
          ownerToken: DM.deviceToken()
        }
      });
      state.code = d.code;
      setMine(d.code);
      try { localStorage.setItem('deco:name', state.owner.trim() || d.tree.owner); } catch (e) {}
      showShare(d.tree);
    } catch (err) {
      toast(err.message || 'Could not create your tree. Try again?');
      el.next.disabled = false;
      el.next.textContent = 'Save my tree';
    }
  }

  /* ───────────────────────── share screen ───────────────────────── */

  let shareUrl = '';
  function showShare(tree) {
    shareUrl = location.origin + '/t/' + tree.code;
    $('shareLink').textContent = shareUrl.replace(/^https?:\/\//, '');
    $('openTreeBtn').href = '/t/' + tree.code;
    if (navigator.share) $('nativeBtn').hidden = false;

    state.name = tree.name;
    state.openDate = tree.openDate;
    el.name.value = tree.name;
    el.nameCount.textContent = tree.name.length + ' / 40';
    go(5);
    refreshBadge();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (el.badge) el.badge.textContent = tree.name;
  }

  const shareText = () =>
    'Add a wish to my Wishbough tree "' + (state.name || 'my tree') + '". It opens on ' + state.openDate + ' (UTC) ✨';

  $('copyBtn').addEventListener('click', async () => {
    const ok = await copy(shareUrl);
    toast(ok ? 'Link copied — share the joy!' : 'Copy failed, select the link manually.');
  });
  $('waBtn').addEventListener('click', () => {
    window.open('https://wa.me/?text=' + encodeURIComponent(shareText() + ' ' + shareUrl), '_blank', 'noopener');
  });
  $('tgBtn').addEventListener('click', () => {
    window.open('https://t.me/share/url?url=' + encodeURIComponent(shareUrl) + '&text=' + encodeURIComponent(shareText()), '_blank', 'noopener');
  });
  $('xBtn').addEventListener('click', () => {
    window.open('https://twitter.com/intent/tweet?text=' + encodeURIComponent(shareText()) + '&url=' + encodeURIComponent(shareUrl), '_blank', 'noopener');
  });
  $('nativeBtn').addEventListener('click', async () => {
    try { await navigator.share({ title: 'Wishbough', text: shareText(), url: shareUrl }); } catch (e) {}
  });

  /* ───────────────────────── navigation ───────────────────────── */

  el.next.addEventListener('click', next);
  el.back.addEventListener('click', () => {
    if (state.step === 0) return;
    go(state.step - 1);
  });
  el.close.addEventListener('click', () => {
    if (state.step === 0 || confirm('Leave without creating your tree?')) location.href = '/';
  });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { el.close.click(); return; }
    if (e.key === 'Enter' && document.activeElement.tagName !== 'BUTTON') {
      e.preventDefault(); next(); return;
    }
    if (e.key === 'ArrowLeft' && state.step === 2) $('stylePrev').click();
    if (e.key === 'ArrowRight' && state.step === 2) $('styleNext').click();
    if (e.key === 'ArrowLeft' && state.step === 3) $('topperPrev').click();
    if (e.key === 'ArrowRight' && state.step === 3) $('topperNext').click();
  });

  // swipe between style/topper on touch
  let tx = 0;
  el.stage.addEventListener('touchstart', e => { tx = e.touches[0].clientX; }, { passive: true });
  el.stage.addEventListener('touchend', e => {
    const dx = e.changedTouches[0].clientX - tx;
    if (Math.abs(dx) < 48) return;
    if (state.step === 2) (dx < 0 ? $('styleNext') : $('stylePrev')).click();
    if (state.step === 3) (dx < 0 ? $('topperNext') : $('topperPrev')).click();
  }, { passive: true });

  /* ───────────────────────── boot ───────────────────────── */

  try { el.owner.value = localStorage.getItem('deco:name') || ''; } catch (e) {}
  state.owner = el.owner.value;
  el.ownerCount.textContent = el.owner.value.length + ' / 30';

  buildStyleStrip();
  buildTopperStrip();
  buildSceneStrip();
  drawTree(false);
  paintStage();
  render();
  el.owner.focus();
})();
