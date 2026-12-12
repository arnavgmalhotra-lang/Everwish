/* Deco My Tree — original SVG illustration kit.
   Trees, toppers and ornaments are generated inline so the art works offline
   and scales crisply from 24px thumbnails to the big tree stage. */
(function () {
  'use strict';

  let UID = 0;

  /* ------------------------------- palettes ------------------------------ */

  const STYLES = {
    forest: {
      name: 'Forest', leaf: ['#3E9C6F', '#2C7E57', '#1E6143'], edge: '#154A33',
      trunk: '#7A5233', tinsel: '#F7DE9A', lights: ['#FFD873', '#FF8F7A', '#BFEFD8', '#FFF3D6'],
      accent: '#FF6B5E', bg: '#E9F3EC'
    },
    ice: {
      name: 'Ice', leaf: ['#CBE7F5', '#9CCDE5', '#6FACD0'], edge: '#4E87AC',
      trunk: '#8A7561', tinsel: '#FFFFFF', lights: ['#FFFFFF', '#D9F4FF', '#9FE0FF', '#FFF0C9'],
      accent: '#7FD4F2', bg: '#EAF6FB'
    },
    rose: {
      name: 'Rose', leaf: ['#F3AEC8', '#E58BB0', '#CE6E95'], edge: '#AC5577',
      trunk: '#9A6A52', tinsel: '#FFF0E2', lights: ['#FFF0E2', '#FFD1E2', '#FFC96B', '#FFE3D0'],
      accent: '#C34F7B', bg: '#FBEDF2'
    },
    midnight: {
      name: 'Midnight', leaf: ['#3C5A96', '#2C4477', '#1F3159'], edge: '#16223F',
      trunk: '#5E5147', tinsel: '#F6D992', lights: ['#FFD873', '#FFE9B0', '#9EC8FF', '#FFC4B8'],
      accent: '#F6D992', bg: '#E9EDF6', stars: true
    },
    candy: {
      name: 'Candy', leaf: ['#E8554B', '#CE3A34', '#B02B29'], edge: '#8E1F1F',
      trunk: '#7A5233', tinsel: '#FFF6EC', lights: ['#FFFFFF', '#FFE1D6', '#FFD873', '#FFFFFF'],
      accent: '#FFF6EC', stripes: true, bg: '#FCEDEA'
    },
    snow: {
      name: 'Snow', leaf: ['#FFFFFF', '#E9F4F9', '#D2E5EE'], edge: '#9CC2D2',
      trunk: '#95816C', tinsel: '#CBE6F2', lights: ['#9FE0FF', '#FFF3D0', '#FFFFFF', '#BFE9FF'],
      accent: '#9FD0E4', bg: '#F2F9FC', flakes: true
    },
    gold: {
      name: 'Gold', leaf: ['#E4B65C', '#C99B3F', '#AB7E2B'], edge: '#8A631F',
      trunk: '#7A5233', tinsel: '#FFF3CE', lights: ['#FFF7DE', '#FFE9A8', '#FFFDF5', '#F7D98A'],
      accent: '#FFF3CE', bg: '#FBF3E2', stars: true
    },
    noel: {
      name: 'Noel', leaf: ['#B63546', '#982636', '#7C1B29'], edge: '#611220',
      trunk: '#6F4A2F', tinsel: '#F3D489', lights: ['#F3D489', '#FFEBC2', '#FFE9B0', '#FFD873'],
      accent: '#F3D489', bg: '#F8ECEA'
    }
  };

  const TOPPERS = {
    star: { name: 'Star' }, northstar: { name: 'North star' }, bell: { name: 'Bell' },
    bow: { name: 'Bow' }, crown: { name: 'Crown' }, snowflake: { name: 'Snowflake' }
  };

  /* ------------------------------ tree geometry ----------------------------- */

  const CX = 170, TOP_Y = 100;
  const TIERS = [
    { top: 100, h: 100, hw: 78 },
    { top: 172, h: 108, hw: 112 },
    { top: 252, h: 106, hw: 144 },
    { top: 328, h: 104, hw: 163 }
  ];

  // 12 hanging spots, laid out in rows and guaranteed inside the canopy.
  const ANCHORS = [
    { x: CX - 22, y: 158 }, { x: CX + 22, y: 158 },
    { x: CX - 46, y: 230 }, { x: CX, y: 234 }, { x: CX + 46, y: 230 },
    { x: CX - 70, y: 310 }, { x: CX, y: 316 }, { x: CX + 70, y: 310 },
    { x: CX - 102, y: 396 }, { x: CX - 36, y: 400 }, { x: CX + 36, y: 400 }, { x: CX + 102, y: 396 }
  ];

  function tierPath(cx, topY, halfW, h, bumps) {
    const baseY = topY + h;
    let d = `M${cx} ${topY}`;
    d += ` Q${cx + halfW * 0.52} ${topY + h * 0.42} ${cx + halfW} ${baseY}`;
    const n = bumps || 4;
    const step = (halfW * 2) / n;
    let x = cx + halfW;
    for (let i = 0; i < n; i++) {
      const nx = x - step;
      d += ` Q${(x + nx) / 2} ${baseY + h * 0.17} ${nx} ${baseY}`;
      x = nx;
    }
    d += ` Q${cx - halfW * 0.52} ${topY + h * 0.42} ${cx} ${topY} Z`;
    return d;
  }

  function lightsFor(st) {
    let out = '';
    let n = 0;
    TIERS.forEach((t, ti) => {
      const count = ti === 0 ? 3 : ti + 2;
      const tt = ti === 0 ? 0.66 : 0.72;
      const half = t.hw * tt;
      const y = t.top + t.h * tt;
      const xs = [];
      for (let i = 0; i < count; i++) {
        const f = count === 1 ? 0 : (i / (count - 1)) * 2 - 1;
        xs.push(CX + f * half * 0.82);
      }
      xs.forEach(x => {
        const c = st.lights[n % st.lights.length];
        out += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="5.4" fill="${c}" opacity=".28"/>`
             + `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.9" fill="${c}"/>`;
        n++;
      });
    });
    return out;
  }

  function sparkles(st) {
    if (!st.stars) return '';
    const pts = [[92, 190], [252, 214], [120, 300], [236, 336], [70, 358], [268, 128]];
    return pts.map(([x, y], i) => {
      const s = i % 2 ? 4.4 : 6;
      return `<path d="M${x} ${y - s}Q${x + s * 0.18} ${y - s * 0.18} ${x + s} ${y}Q${x + s * 0.18} ${y + s * 0.18} ${x} ${y + s}Q${x - s * 0.18} ${y + s * 0.18} ${x - s} ${y}Q${x - s * 0.18} ${y - s * 0.18} ${x} ${y - s}Z" fill="${st.tinsel}" opacity=".8"/>`;
    }).join('');
  }

  function flakes(st) {
    if (!st.flakes) return '';
    const pts = [[100, 170], [230, 160], [140, 250], [250, 280], [84, 330], [210, 380], [150, 410], [286, 350]];
    return pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.6" fill="#fff" opacity=".9"/>`).join('');
  }

  function stripes(st) {
    if (!st.stripes) return '';
    // candy-cane diagonal stripes clipped to the canopy
    let s = '';
    for (let i = 0; i < 9; i++) {
      const y = 84 + i * 42;
      s += `<path d="M-10 ${y}Q170 ${y + 30} 350 ${y - 12}" stroke="#FFEDE2" stroke-width="7" fill="none" opacity=".9" stroke-linecap="round" stroke-dasharray="14 11"/>`;
    }
    return s;
  }

  function topperSVG(id, opts) {
    opts = opts || {};
    const size = opts.size || 64;
    const g = opts.glow === false ? '' : `<circle cx="100" cy="100" r="72" fill="url(#tglow${opts.uid || 0})"/>`;
    const bodies = {
      star: `<path d="M100 22l17.6 43.6 46.9 3.9-35.5 31 10.7 45.9L100 121.9l-39.7 24.5 10.7-45.9-35.5-31 46.9-3.9z" fill="url(#tgold${opts.uid || 0})" stroke="#C98A21" stroke-width="5" stroke-linejoin="round"/><path d="M100 48l9 22.3 24 2-18.2 15.8 5.5 23.5-20.3-12.5-20.3 12.5 5.5-23.5L66.9 72.3l24-2z" fill="#FFF3C4" opacity=".55"/>`,
      northstar: `<g stroke="#C98A21" stroke-width="4" stroke-linejoin="round"><path d="M100 14l13 42 42 13-42 13-13 42-13-42-42-13 42-13z" fill="url(#tgold${opts.uid || 0})"/><path d="M100 48l7 22 22 7-22 7-7 22-7-22-22-7 22-7z" fill="#FFF6D8"/></g><circle cx="100" cy="84" r="7" fill="#FFE9A8"/>`,
      bell: `<path d="M100 34c-4 0-7 3-7 7v4c-16 5-27 20-27 38v26l-12 14h92l-12-14V83c0-18-11-33-27-38v-4c0-4-3-7-7-7z" fill="url(#tgold${opts.uid || 0})" stroke="#B87F1E" stroke-width="5" stroke-linejoin="round"/><path d="M100 44c-13 4-22 16-24 30" stroke="#FFF6D8" stroke-width="6" fill="none" stroke-linecap="round" opacity=".8"/><circle cx="100" cy="132" r="9" fill="#C98A21"/><rect x="84" y="24" width="32" height="12" rx="6" fill="#E9B24C" stroke="#B87F1E" stroke-width="4"/>`,
      bow: `<g stroke="#A8322A" stroke-width="5" stroke-linejoin="round"><path d="M100 96C74 60 40 62 34 82c-6 20 30 34 66 14z" fill="#D7443A"/><path d="M100 96c26-36 60-34 66-14 6 20-30 34-66 14z" fill="#D7443A"/><path d="M92 108l-34 44 26 4 16-34z" fill="#C6372E"/><path d="M108 108l34 44-26 4-16-34z" fill="#C6372E"/></g><circle cx="100" cy="98" r="15" fill="#E8554B" stroke="#A8322A" stroke-width="5"/><path d="M46 76c8-6 22-4 34 6" stroke="#F5B6AE" stroke-width="5" fill="none" stroke-linecap="round"/>`,
      crown: `<path d="M42 128l-10-62 34 24 34-42 34 42 34-24-10 62z" fill="url(#tgold${opts.uid || 0})" stroke="#B87F1E" stroke-width="5" stroke-linejoin="round"/><rect x="38" y="126" width="124" height="16" rx="7" fill="#E9B24C" stroke="#B87F1E" stroke-width="4"/><circle cx="66" cy="112" r="6" fill="#D7443A"/><circle cx="100" cy="116" r="6" fill="#4E9AD0"/><circle cx="134" cy="112" r="6" fill="#3E9C6F"/><circle cx="100" cy="44" r="7" fill="#FFF3C4"/>`,
      snowflake: `<g stroke="#8FC6E4" stroke-width="8" stroke-linecap="round"><path d="M100 38v100M57 63l86 50M57 113l86-50"/></g><g stroke="#FFFFFF" stroke-width="7" stroke-linecap="round"><path d="M100 38v100M57 63l86 50M57 113l86-50"/></g><g stroke="#8FC6E4" stroke-width="5" stroke-linecap="round"><path d="M100 52l-11 11M100 52l11 11M100 124l-11-11M100 124l11-11M66 74l2 15M134 74l-2 15M66 102l2-15M134 102l-2-15"/></g><circle cx="100" cy="88" r="9" fill="#fff" stroke="#8FC6E4" stroke-width="5"/>`
    };
    return `<svg viewBox="0 0 200 150" width="${size}" height="${Math.round(size * 0.75)}" aria-hidden="true">
      <defs>
        <radialGradient id="tglow${opts.uid || 0}"><stop offset="0" stop-color="#FFE9A8" stop-opacity=".85"/><stop offset="1" stop-color="#FFE9A8" stop-opacity="0"/></radialGradient>
        <linearGradient id="tgold${opts.uid || 0}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFE08A"/><stop offset="1" stop-color="#E3A83C"/></linearGradient>
      </defs>${g}${bodies[id] || bodies.star}</svg>`;
  }

  /* ------------------------------ ornaments ------------------------------ */

  const INK = '#5B3A2A';

  const ORNAMENTS = {
    'bauble-red': { name: 'Red bauble', svg: `
      <rect x="27" y="8" width="10" height="8" rx="3" fill="#E3A83C" stroke="${INK}" stroke-width="2.4"/>
      <circle cx="32" cy="36" r="21" fill="#D7443A" stroke="${INK}" stroke-width="2.6"/>
      <path d="M13 40c4 6 12 9 19 9s15-3 19-9" stroke="#FFF3EA" stroke-width="4" fill="none"/>
      <path d="M21 25c4-4 8-6 13-7" stroke="#FFB3A6" stroke-width="4" fill="none" stroke-linecap="round"/>
      <circle cx="24" cy="24" r="4" fill="#fff" opacity=".55"/>` },
    'bauble-blue': { name: 'Blue bauble', svg: `
      <rect x="27" y="8" width="10" height="8" rx="3" fill="#E3A83C" stroke="${INK}" stroke-width="2.4"/>
      <circle cx="32" cy="36" r="21" fill="#4E9AD0" stroke="${INK}" stroke-width="2.6"/>
      <path d="M13 38h38" stroke="#CBEBFF" stroke-width="4"/><path d="M15 46h34" stroke="#CBEBFF" stroke-width="3" opacity=".7"/>
      <circle cx="24" cy="27" r="3" fill="#fff"/><circle cx="34" cy="24" r="2" fill="#fff"/><circle cx="40" cy="30" r="2.4" fill="#fff"/>` },
    bell: { name: 'Bell', svg: `
      <path d="M32 10c-1.6 0-3 1.4-3 3v2c-7 2.4-12 9-12 17v12l-5 6h40l-5-6V32c0-8-5-14.6-12-17v-2c0-1.6-1.4-3-3-3z" fill="#EFC15B" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M32 17c-6 2-10 8-11 14" stroke="#FFF6D8" stroke-width="4" fill="none" stroke-linecap="round"/>
      <circle cx="32" cy="55" r="5" fill="#D9A94C" stroke="${INK}" stroke-width="2.4"/>
      <rect x="25" y="6" width="14" height="6" rx="3" fill="#D9A94C" stroke="${INK}" stroke-width="2.2"/>` },
    'candy-cane': { name: 'Candy cane', svg: `
      <path d="M40 12c-9 0-16 7-16 16v22a4 4 0 0 0 8 0V28c0-4.4 3.6-8 8-8" fill="none" stroke="#E8554B" stroke-width="9" stroke-linecap="round"/>
      <path d="M40 12c-9 0-16 7-16 16v22a4 4 0 0 0 8 0V28c0-4.4 3.6-8 8-8" fill="none" stroke="#FFF3EA" stroke-width="9" stroke-linecap="round" stroke-dasharray="4 6"/>
      <path d="M25 52a7 7 0 0 0 14 0" fill="none" stroke="#E8554B" stroke-width="9" stroke-linecap="round"/>
      <circle cx="28" cy="15" r="3" fill="#fff"/>` },
    snowflake: { name: 'Snowflake', svg: `
      <g stroke="#7FB9DA" stroke-width="3.4" stroke-linecap="round">
        <path d="M32 8v48M11 20l42 24M53 20L11 44"/>
        <path d="M32 16l-6 6M32 16l6 6M32 48l-6-6M32 48l6-6M17 25l-1 8M47 25l1 8M17 39l-1-8M47 39l1-8"/>
      </g>
      <g stroke="#FFFFFF" stroke-width="3.4" stroke-linecap="round" opacity=".85">
        <path d="M32 8v48M11 20l42 24M53 20L11 44"/>
      </g>
      <circle cx="32" cy="32" r="5" fill="#fff" stroke="#7FB9DA" stroke-width="3"/>` },
    gingerbread: { name: 'Gingerbread', svg: `
      <circle cx="32" cy="17" r="9" fill="#C08050" stroke="${INK}" stroke-width="2.4"/>
      <path d="M23 27h18l4 14-5 3-3-8v14l-6 5-6-5V36l-3 8-5-3z" fill="#C08050" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
      <circle cx="29" cy="15" r="1.7" fill="${INK}"/><circle cx="35" cy="15" r="1.7" fill="${INK}"/>
      <path d="M29 20c2 1.6 4 1.6 6 0" stroke="#FFF3EA" stroke-width="2" fill="none" stroke-linecap="round"/>
      <circle cx="29" cy="33" r="1.8" fill="#D7443A"/><circle cx="35" cy="40" r="1.8" fill="#4E9AD0"/>
      <path d="M24 26c2 1 4 1 6 0" stroke="#FFF3EA" stroke-width="2.4" fill="none" stroke-linecap="round"/>` },
    snowman: { name: 'Snowman', svg: `
      <circle cx="32" cy="44" r="14" fill="#FDFEFF" stroke="#9FB8C6" stroke-width="2.4"/>
      <circle cx="32" cy="27" r="10" fill="#FDFEFF" stroke="#9FB8C6" stroke-width="2.4"/>
      <rect x="24" y="13" width="16" height="4" rx="2" fill="#3B4250"/>
      <rect x="27" y="5" width="10" height="9" rx="2" fill="#3B4250"/>
      <path d="M31 27l7 3-7 3z" fill="#F08A3C" stroke="${INK}" stroke-width="1.4"/>
      <circle cx="28" cy="25" r="1.6" fill="#3B4250"/><circle cx="36" cy="25" r="1.6" fill="#3B4250"/>
      <path d="M22 34c4 3 16 3 20 0" stroke="#D7443A" stroke-width="4" fill="none" stroke-linecap="round"/>
      <circle cx="32" cy="41" r="1.8" fill="#9FB8C6"/><circle cx="32" cy="47" r="1.8" fill="#9FB8C6"/>
      <path d="M24 53h16" stroke="#D7443A" stroke-width="3" stroke-linecap="round"/>` },
    santa: { name: 'Santa', svg: `
      <path d="M32 52c-12 0-19-7-19-15 0-6 4-9 7-10 5-4 10-5 12-5s7 1 12 5c3 1 7 4 7 10 0 8-7 15-19 15z" fill="#FDFEFF" stroke="#9FB8C6" stroke-width="2.4"/>
      <circle cx="32" cy="29" r="10" fill="#FFD9BF" stroke="${INK}" stroke-width="2.2"/>
      <path d="M20 24c0-9 5-14 12-14s12 5 12 14c-2-4-6-6-12-6s-10 2-12 6z" fill="#D7443A" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
      <rect x="19" y="22" width="26" height="6" rx="3" fill="#FDFEFF" stroke="${INK}" stroke-width="2"/>
      <circle cx="45" cy="16" r="4.5" fill="#FDFEFF" stroke="${INK}" stroke-width="2"/>
      <circle cx="28" cy="31" r="1.6" fill="${INK}"/><circle cx="36" cy="31" r="1.6" fill="${INK}"/>
      <circle cx="32" cy="35" r="2.6" fill="#F08A3C"/>
      <path d="M26 41c4 3 8 3 12 0" stroke="${INK}" stroke-width="1.8" fill="none" stroke-linecap="round"/>` },
    reindeer: { name: 'Reindeer', svg: `
      <path d="M22 16l-4-10 8 4M42 16l4-10-8 4" fill="none" stroke="#8A5A34" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M18 16c-4 4-6 8-6 12M46 16c4 4 6 8 6 12" fill="none" stroke="#8A5A34" stroke-width="2.6" stroke-linecap="round"/>
      <ellipse cx="18" cy="26" rx="5" ry="8" fill="#A9713F" stroke="${INK}" stroke-width="2.2"/>
      <ellipse cx="46" cy="26" rx="5" ry="8" fill="#A9713F" stroke="${INK}" stroke-width="2.2"/>
      <circle cx="32" cy="31" r="14" fill="#A9713F" stroke="${INK}" stroke-width="2.4"/>
      <ellipse cx="32" cy="38" rx="8" ry="6" fill="#EBC39B" stroke="${INK}" stroke-width="2"/>
      <circle cx="27" cy="28" r="1.7" fill="${INK}"/><circle cx="37" cy="28" r="1.7" fill="${INK}"/>
      <circle cx="32" cy="36" r="3.4" fill="#D7443A" stroke="${INK}" stroke-width="1.8"/>
      <path d="M32 12v6" stroke="${INK}" stroke-width="0"/>` },
    penguin: { name: 'Penguin', svg: `
      <ellipse cx="32" cy="36" rx="16" ry="19" fill="#3B4250" stroke="${INK}" stroke-width="2.4"/>
      <ellipse cx="32" cy="40" rx="10" ry="13" fill="#FDFEFF"/>
      <ellipse cx="16.5" cy="36" rx="4" ry="9" fill="#2E3440" stroke="${INK}" stroke-width="2"/>
      <ellipse cx="47.5" cy="36" rx="4" ry="9" fill="#2E3440" stroke="${INK}" stroke-width="2"/>
      <circle cx="27" cy="26" r="1.8" fill="#FDFEFF"/><circle cx="37" cy="26" r="1.8" fill="#FDFEFF"/>
      <path d="M29 30l3 4 3-4z" fill="#F08A3C" stroke="${INK}" stroke-width="1.6"/>
      <path d="M25 34h6M33 34h6" stroke="#E8554B" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M24 55l-4 4h8zM40 55l4 4h-8z" fill="#F08A3C" stroke="${INK}" stroke-width="1.4"/>` },
    stocking: { name: 'Stocking', svg: `
      <path d="M26 8h16v6H26z" fill="#FDFEFF" stroke="${INK}" stroke-width="2.2"/>
      <path d="M26 14h16v22c9 2 15 8 15 14 0 4-3 6-7 6H24c-5 0-9-4-9-9 0-5 4-8 11-9z" fill="#D7443A" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M17 40c4 3 8 4 12 1" stroke="#FFF3EA" stroke-width="3" fill="none" stroke-linecap="round"/>
      <circle cx="35" cy="34" r="3" fill="#FFF3EA" opacity=".9"/>` },
    gift: { name: 'Gift', svg: `
      <rect x="12" y="26" width="40" height="28" rx="3" fill="#3E9C6F" stroke="${INK}" stroke-width="2.4"/>
      <rect x="9" y="18" width="46" height="10" rx="3" fill="#2C7E57" stroke="${INK}" stroke-width="2.4"/>
      <path d="M32 18v36M32 12c-6-6-14-2-12 4 1 4 8 4 12 2 4 2 11 2 12-2 2-6-6-10-12-4z" fill="#E8554B" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
      <circle cx="32" cy="17" r="3.4" fill="#D7443A" stroke="${INK}" stroke-width="1.8"/>` },
    envelope: { name: 'Envelope', svg: `
      <rect x="8" y="17" width="48" height="32" rx="4" fill="#FFF6E6" stroke="${INK}" stroke-width="2.4"/>
      <path d="M8 21l24 17 24-17" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M32 38c-5-4-9-7-9-11 0-4 6-5 9-1 3-4 9-3 9 1 0 4-4 7-9 11z" fill="#D7443A"/>
      <circle cx="32" cy="46" r="2" fill="#E3A83C"/>` },
    mittens: { name: 'Mittens', svg: `
      <path d="M18 14c4-3 9 0 9 5v9h-11c-4 0-5-6-1-9zM44 14c4 3 6 9 1 9H34v-4c0-5 4-8 10-5z" fill="#4E9AD0" stroke="${INK}" stroke-width="2.2"/>
      <path d="M16 28h13v14a5 5 0 0 1-5 5h-3a5 5 0 0 1-5-5z" fill="#4E9AD0" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M35 28h13v14a5 5 0 0 1-5 5h-3a5 5 0 0 1-5-5z" fill="#4E9AD0" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M16 28h13M35 28h13" stroke="#FDFEFF" stroke-width="3"/>
      <path d="M29 34c2 3 4 4 6 4" fill="none" stroke="#E3A83C" stroke-width="2" stroke-dasharray="3 3"/>` },
    bow: { name: 'Bow', svg: `
      <path d="M32 32C22 18 6 20 6 30s14 16 26 6zM32 32c10-14 26-12 26-2S44 46 32 38z" fill="#D7443A" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M28 38L16 54l8 2 10-14zM36 38l12 16-8 2-10-14z" fill="#C6372E" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
      <circle cx="32" cy="33" r="7" fill="#E8554B" stroke="${INK}" stroke-width="2.4"/>
      <path d="M14 28c3-3 8-3 12 1" stroke="#F5B6AE" stroke-width="2.6" fill="none" stroke-linecap="round"/>` },
    holly: { name: 'Holly', svg: `
      <path d="M32 34C28 22 18 12 6 10c2 12 10 22 20 26z" fill="#2C7E57" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
      <path d="M32 34c4-12 14-22 26-24-2 12-10 22-20 26z" fill="#3E9C6F" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
      <path d="M32 34c-6-2-14 0-20 6 8 4 18 4 24-2z" fill="#2C7E57" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
      <path d="M32 34c6-2 14 0 20 6-8 4-18 4-24-2z" fill="#3E9C6F" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
      <circle cx="24" cy="45" r="4.4" fill="#D7443A" stroke="${INK}" stroke-width="2"/>
      <circle cx="34" cy="47" r="4.4" fill="#D7443A" stroke="${INK}" stroke-width="2"/>
      <circle cx="29" cy="52" r="4.4" fill="#D7443A" stroke="${INK}" stroke-width="2"/>` },
    pinecone: { name: 'Pinecone', svg: `
      <ellipse cx="32" cy="34" rx="15" ry="21" fill="#A9713F" stroke="${INK}" stroke-width="2.4"/>
      <g stroke="#8A5A34" stroke-width="1.8" fill="none">
        <path d="M20 24l24 0M17 31l30 0M17 38l30 0M19 45l26 0M23 51l18 0"/>
        <path d="M26 17c3 5 9 5 12 0M31 15v-4"/>
      </g>
      <path d="M32 7v6" stroke="#2C7E57" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M32 10c3-2 6-1 7 1" stroke="#2C7E57" stroke-width="2.4" fill="none" stroke-linecap="round"/>` },
    house: { name: 'Gingerbread house', svg: `
      <path d="M10 30L32 12l22 18v22a3 3 0 0 1-3 3H13a3 3 0 0 1-3-3z" fill="#C08050" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M8 30c8-2 16-8 24-16 8 8 16 14 24 16" fill="#FFF6E6" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
      <path d="M12 25c6-1 12-6 16-11" stroke="#F3D489" stroke-width="2.4" fill="none" stroke-dasharray="3 4"/>
      <rect x="28" y="38" width="9" height="15" rx="2" fill="#7C4A2A" stroke="${INK}" stroke-width="1.8"/>
      <circle cx="35" cy="45" r="1.2" fill="#F3D489"/>
      <rect x="17" y="36" width="7" height="6" rx="1" fill="#FFE9A8" stroke="${INK}" stroke-width="1.6"/>
      <rect x="41" y="36" width="7" height="6" rx="1" fill="#FFE9A8" stroke="${INK}" stroke-width="1.6"/>
      <circle cx="15" cy="26" r="2" fill="#D7443A"/><circle cx="25" cy="20" r="2" fill="#3E9C6F"/><circle cx="49" cy="26" r="2" fill="#D7443A"/><circle cx="40" cy="20" r="2" fill="#4E9AD0"/>` },
    cocoa: { name: 'Cocoa', svg: `
      <rect x="14" y="22" width="34" height="30" rx="5" fill="#D7443A" stroke="${INK}" stroke-width="2.4"/>
      <path d="M48 28h4a4 4 0 0 1 0 8h-4" fill="none" stroke="${INK}" stroke-width="2.6"/>
      <ellipse cx="31" cy="24" rx="15" ry="4.5" fill="#7C4A2A" stroke="${INK}" stroke-width="2"/>
      <ellipse cx="25" cy="23" rx="4" ry="2.4" fill="#FDFEFF"/><ellipse cx="35" cy="24" rx="4.5" ry="2.6" fill="#FDFEFF"/>
      <path d="M31 36c-3-2.4-6-4-6-6.4 0-2.4 3.4-3 6-.6 2.6-2.4 6-1.8 6 .6 0 2.4-3 4-6 6.4z" fill="#FFF6E6"/>
      <path d="M24 13c-2-3 2-4 0-7M31 14c-2-3 2-4 0-7M38 13c-2-3 2-4 0-7" stroke="#C8D8E0" stroke-width="2" fill="none" stroke-linecap="round"/>` },
    horse: { name: 'Rocking horse', svg: `
      <path d="M10 52c10 4 34 4 44 0" stroke="#8A5A34" stroke-width="3.4" fill="none" stroke-linecap="round"/>
      <path d="M22 48L18 54M42 48l4 6" stroke="#8A5A34" stroke-width="3" stroke-linecap="round"/>
      <path d="M20 34c0-6 4-9 8-11l-2-9 7 5c3-1 7-1 10 1l6-7-1 10c3 3 3 7 1 9l-8 3-2 12-4-1v-8H26v9l-4 1z" fill="#C08050" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
      <path d="M41 15l6-2" stroke="#8A5A34" stroke-width="2.4" stroke-linecap="round"/>
      <circle cx="35" cy="20" r="1.6" fill="${INK}"/>
      <path d="M38 24c1 1 2 1 3 0" stroke="${INK}" stroke-width="1.4" fill="none"/>
      <path d="M24 12c2 2 5 3 8 3" stroke="#D7443A" stroke-width="3" fill="none" stroke-linecap="round"/>` }
  };

  const ORNAMENT_IDS = Object.keys(ORNAMENTS);

  function ornamentSVG(id, opts) {
    opts = opts || {};
    const o = ORNAMENTS[id] || ORNAMENTS['bauble-red'];
    const size = opts.size ? ` width="${opts.size}" height="${opts.size}"` : '';
    return `<svg viewBox="0 0 64 64"${size} aria-hidden="true" style="overflow:visible">${o.svg}</svg>`;
  }

  /* --------------------------------- trees -------------------------------- */

  function treeSVG(cfg) {
    cfg = cfg || {};
    const st = STYLES[cfg.style] || STYLES.forest;
    const topper = TOPPERS[cfg.topper] ? cfg.topper : 'star';
    const wishes = Array.isArray(cfg.wishes) ? cfg.wishes.slice(0, 12) : [];
    const order = cfg.order || ANCHORS.map((_, i) => i);
    const uid = ++UID;
    const grad = `g${uid}`;

    let canopy = '';
    for (let i = TIERS.length - 1; i >= 0; i--) {
      const t = TIERS[i];
      const fill = st.leaf[i % st.leaf.length];
      canopy += `<path d="${tierPath(CX, t.top, t.hw, t.h, 4 + i)}" fill="${fill}" stroke="${st.edge}" stroke-width="2.6" stroke-linejoin="round"/>`;
      // lighter sheen along the left edge
      canopy += `<path d="${tierPath(CX, t.top + 4, t.hw * 0.82, t.h * 0.82, 3 + i)}" fill="#ffffff" opacity="${st.name === 'Snow' ? 0 : 0.06}"/>`;
    }

    const trimLines = st.stripes ? `<g clip-path="url(#clip${uid})">${stripes(st)}</g>` : '';

    // garland dots on every tier
    const garland = lightsFor(st);

    // hanging wishes
    let hangs = '';
    const spots = wishes.map((w, i) => ({ w, a: ANCHORS[order[i % ANCHORS.length]] }));
    spots.forEach(({ w, a }) => {
      hangs += `<line x1="${a.x}" y1="${a.y - 36}" x2="${a.x}" y2="${a.y - 16}" stroke="${st.edge}" stroke-width="1.4" opacity=".55"/>`;
      hangs += `<g class="hung-orn" data-wish="${w.id || ''}" transform="translate(${a.x - 16} ${a.y - 16})" style="cursor:pointer">`
        + `<g>${ornamentSVG(w.ornament).replace(/^<svg[^>]*>|<\/svg>$/g, '')}</g></g>`;
    });

    const moundY = 452;
    const TOPPER_SIZE = 80;
    const topperH = Math.round(TOPPER_SIZE * 0.75);
    return `<svg class="deco-tree" viewBox="0 0 340 470" role="img" aria-label="Christmas tree">
      <defs>
        <clipPath id="clip${uid}"><path d="${TIERS.map(t => tierPath(CX, t.top, t.hw, t.h, 4)).join(' ')}"/></clipPath>
        <radialGradient id="${grad}glow"><stop offset="0" stop-color="#FFF3C4" stop-opacity=".9"/><stop offset="1" stop-color="#FFF3C4" stop-opacity="0"/></radialGradient>
      </defs>
      ${st.stars ? `<g opacity=".7">${[[60, 110], [286, 90], [46, 250], [300, 240], [70, 410], [272, 396]].map(([x, y], i) => `<path d="M${x} ${y - 5}Q${x + 1} ${y - 1} ${x + 5} ${y}Q${x + 1} ${y + 1} ${x} ${y + 5}Q${x - 1} ${y + 1} ${x - 5} ${y}Q${x - 1} ${y - 1} ${x} ${y - 5}Z" fill="${st.tinsel}"/>`).join('')}</g>` : ''}
      ${sparkles(st)}
      <rect x="160" y="406" width="20" height="38" rx="3" fill="${st.trunk}"/>
      ${canopy}
      ${trimLines}
      ${flakes(st)}
      ${garland}
      ${hangs}
      <g class="deco-topper">${topperSVG(topper, { uid, size: TOPPER_SIZE }).replace('<svg', `<svg x="${170 - TOPPER_SIZE / 2}" y="${Math.round(TOP_Y + 8 - topperH * 0.84)}"`)}</g>
      <ellipse cx="170" cy="${moundY + 8}" rx="150" ry="16" fill="#DCEAF2" opacity=".85"/>
      <ellipse cx="170" cy="${moundY + 5}" rx="132" ry="12" fill="#F7FBFD"/>
    </svg>`;
  }

  window.DecoArt = {
    treeSVG, ornamentSVG, topperSVG,
    styles: STYLES, toppers: TOPPERS, ornaments: ORNAMENTS,
    ornamentIds: ORNAMENT_IDS,
    anchors: ANCHORS
  };
})();
