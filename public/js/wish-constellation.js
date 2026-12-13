/* A static, paginated sky made only from wish list data already provided. */
(function (root) {
  'use strict';
  const positions = [
    [14, 18], [38, 12], [64, 19], [86, 12],
    [18, 42], [41, 36], [63, 42], [84, 35],
    [13, 68], [37, 61], [64, 68], [85, 61]
  ];
  function points(wishes) {
    return wishes.slice(0, positions.length).map((wish, i) => ({ wish, x: positions[i][0], y: positions[i][1] }));
  }
  function render(container, wishes, onSelect) {
    const doc = container.ownerDocument;
    const sky = doc.createElement('div'); sky.className = 'constellation-sky';
    sky.setAttribute('role', 'group'); sky.setAttribute('aria-label', 'Wish constellation');
    const title = doc.createElement('p'); title.className = 'constellation-title'; title.textContent = 'A sky of wishes'; sky.appendChild(title);
    const stars = points(wishes);
    if (stars.length > 1) {
      const svg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 100 100'); svg.setAttribute('preserveAspectRatio', 'none');
      svg.setAttribute('aria-hidden', 'true'); svg.classList.add('constellation-lines');
      const line = doc.createElementNS('http://www.w3.org/2000/svg', 'polyline');
      line.setAttribute('points', stars.map(p => `${p.x},${p.y}`).join(' ')); svg.appendChild(line); sky.appendChild(svg);
    }
    for (const point of stars) {
      const w = point.wish, sender = w.preview != null ? 'You' : (w.from || 'A friend');
      const star = doc.createElement('button'); star.type = 'button'; star.className = 'constellation-star';
      star.style.left = point.x + '%'; star.style.top = point.y + '%';
      star.setAttribute('aria-label', (w.preview != null ? 'Your wish' : 'Wish from ' + sender) + (w.opened ? ', available to read' : ', sealed or private'));
      const symbol = doc.createElement('span'); symbol.className = 'constellation-symbol'; symbol.setAttribute('aria-hidden', 'true'); symbol.textContent = '✦';
      const label = doc.createElement('span'); label.className = 'constellation-label'; label.textContent = sender;
      star.append(symbol, label); star.addEventListener('click', () => onSelect(w.id)); sky.appendChild(star);
    }
    if (!stars.length) { const empty = doc.createElement('p'); empty.className = 'constellation-empty'; empty.textContent = 'This sky is waiting for its first wish.'; sky.appendChild(empty); }
    container.replaceChildren(sky);
  }
  const api = { points, render };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.WishConstellation = api;
})(typeof window !== 'undefined' ? window : globalThis);
