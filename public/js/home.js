/* Deco My Tree — landing page */
(function () {
  'use strict';
  const { icon, api, escapeHtml, toast } = window.DM;
  DMChrome.mount({ active: 'home' });

  // hydrate static icons
  document.querySelectorAll('[data-icon]').forEach(el => { el.innerHTML = icon(el.dataset.icon); });
  const stepIco = document.querySelector('.share-chip [data-icon], .share-chip svg');
  if (stepIco && stepIco.tagName === 'SPAN') stepIco.innerHTML = icon('link');

  /* hero: 3D tree with some sample wishes */
  const heroCanvas = document.getElementById('heroCanvas');
  const demoWishes = [
    { id: 'd1', ornament: 'bauble-red' }, { id: 'd2', ornament: 'snowman' },
    { id: 'd3', ornament: 'candy-cane' }, { id: 'd4', ornament: 'reindeer' },
    { id: 'd5', ornament: 'gift' }, { id: 'd6', ornament: 'snowflake' },
    { id: 'd7', ornament: 'gingerbread' }
  ];
  if (heroCanvas) {
    const h = DM.fitStage(heroCanvas, { max: 470, pad: 250, min: 320 });
    heroCanvas.parentElement.style.minHeight = h + 'px';
    GL3D.createTree(heroCanvas, {
      style: 'forest', topper: 'star', wishes: demoWishes, dist: 9.4, interactive: true
    });
  }

  const stepTree = document.getElementById('stepTree');
  if (stepTree) { stepTree.innerHTML = DecoArt.treeSVG({ style: 'ice', topper: 'northstar' }); stepTree.firstElementChild.style.width = '128px'; }
  const ctaTree = document.getElementById('ctaTree');
  if (ctaTree) {
    ctaTree.innerHTML = DecoArt.treeSVG({ style: 'gold', topper: 'star', wishes: [{ id: 'a', ornament: 'bell' }, { id: 'b', ornament: 'mittens' }], order: [4, 10] });
    ctaTree.firstElementChild.style.width = '150px';
    ctaTree.firstElementChild.style.margin = '0 auto 8px';
  }
  const stepOrns = document.getElementById('stepOrns');
  if (stepOrns) {
    ['envelope', 'cocoa', 'horse'].forEach(id => {
      const span = document.createElement('span');
      span.innerHTML = DecoArt.ornamentSVG(id, { size: 44 });
      stepOrns.appendChild(span);
    });
  }

  /* ornament rail */
  const rail = document.getElementById('ornamentRail');
  if (rail) {
    rail.innerHTML = DecoArt.ornamentIds.map(id => `
      <div class="orn-tile">${DecoArt.ornamentSVG(id)}<span>${DecoArt.ornaments[id].name}</span></div>`).join('');
  }

  const sample = document.getElementById('sampleLink');
  if (sample) sample.textContent = location.host.replace(/^www\./, '') + '/t/k7Qm2x';

  /* tree-code form */
  const codeForm = document.getElementById('codeForm');
  if (codeForm) {
    codeForm.addEventListener('submit', e => {
      e.preventDefault();
      const raw = document.getElementById('codeInput').value.trim();
      const m = raw.match(/([A-Za-z0-9_-]{4,})$/);
      if (!m) return toast('Enter a tree code or link.');
      location.href = '/t/' + m[1];
    });
  }

  /* hero counter: live stats */
  const heroWishes = document.getElementById('heroWishes');
  const setCount = n => { if (heroWishes) heroWishes.textContent = n.toLocaleString('en-US'); };
  api('/stats').then(s => setCount(s.wishes)).catch(() => setCount(3));

  /* leaderboard */
  const lb = document.getElementById('homeLb');
  function renderLb(trees) {
    if (!lb) return;
    if (!trees.length) {
      lb.innerHTML = `<div class="empty-state">No trees yet — <a href="/create">plant the first one</a> and invite your friends.</div>`;
      return;
    }
    lb.innerHTML = trees.slice(0, 5).map(t => `
      <a class="lb-row" href="/t/${encodeURIComponent(t.code)}">
        <span class="lb-rank">${t.rank}</span>
        <span class="lb-tree">${DecoArt.treeSVG({ style: t.style, topper: t.topper })}</span>
        <span class="lb-name">${escapeHtml(t.name)}<br><span class="lb-owner">by ${escapeHtml(t.owner)}</span></span>
        <span class="lb-count">${t.wishCount} ${t.wishCount === 1 ? 'wish' : 'wishes'}</span>
      </a>`).join('');
  }
  api('/top').then(d => renderLb(d.trees)).catch(() => renderLb([]));
})();
