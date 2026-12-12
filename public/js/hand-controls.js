/* Landmark-only gesture classification. MediaPipe provides normalized points;
   no camera frames are sent to the server. Exported separately for tests. */
(function (root) {
  'use strict';
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  function classify(p, wasPinching) {
    if (!p || p.length < 21) return null;
    const palm = Math.max(0.04, distance(p[0], p[9]));
    const up = [[8, 6], [12, 10], [16, 14], [20, 18]].map(([tip, joint]) =>
      distance(p[tip], p[0]) > distance(p[joint], p[0]) + palm * 0.12);
    const pinch = distance(p[4], p[8]) / palm;
    // Pinch takes priority over finger counts; it is continuous rather than a click.
    if ((up[1] || up[2] || up[3]) && pinch < (wasPinching ? 1.0 : 0.62)) return { type: 'pinch', pinch, palm };
    if (up[0] && up[1] && !up[2] && !up[3]) return { type: 'peace', palm };
    if (up.every(v => !v)) {
      if (p[4].y < p[3].y - palm * 0.18 && p[4].y < p[5].y - palm * 0.15) return { type: 'thumbs-up', palm };
      return { type: 'fist', palm };
    }
    if (up.filter(Boolean).length >= 3) return { type: 'palm', palm };
    return { type: 'neutral', palm };
  }
  root.HandControls = { classify };
})(typeof window === 'undefined' ? globalThis : window);
