/* Deco My Tree — tiny dependency-free WebGL engine.
   Draws the tree as real 3D geometry (tiers, trunk, ~15 ornament shapes,
   toppers, twinkle lights, snow mound, drifting snow, starfield) with orbit
   controls. Falls back to the SVG tree when WebGL is unavailable. */
(function () {
  'use strict';

  /* ------------------------------ mat4 (column major) ------------------------------ */
  const M = {
    ident: () => new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]),
    mul(a, b) {
      const o = new Float32Array(16);
      for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
        let s = 0;
        for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
        o[c * 4 + r] = s;
      }
      return o;
    },
    persp(fovy, aspect, near, far) {
      const f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far);
      return new Float32Array([f / aspect,0,0,0, 0,f,0,0, 0,0,(far + near) * nf,-1, 0,0,2 * far * near * nf,0]);
    },
    lookAt(eye, center, up) {
      const z = norm(sub(eye, center)), x = norm(cross(up, z)), y = cross(z, x);
      return new Float32Array([
        x[0], y[0], z[0], 0,
        x[1], y[1], z[1], 0,
        x[2], y[2], z[2], 0,
        -dot(x, eye), -dot(y, eye), -dot(z, eye), 1
      ]);
    }
  };
  const sub = (a, b) => [a[0]-b[0], a[1]-b[1], a[2]-b[2]];
  const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  const dot = (a, b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const norm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0]/l, v[1]/l, v[2]/l]; };
  const hex = h => [parseInt(h.slice(1,3),16)/255, parseInt(h.slice(3,5),16)/255, parseInt(h.slice(5,7),16)/255];
  const mix = (a, b, t) => [a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t, a[2]+(b[2]-a[2])*t];
  const scaleCol = (a, s) => [Math.min(1,a[0]*s), Math.min(1,a[1]*s), Math.min(1,a[2]*s)];

  /* --------------------------------- geometry --------------------------------- */
  function Builder() { this.pos = []; this.nor = []; this.col = []; this.emi = []; }
  Builder.prototype.tri = function (a, b, c, n, col, emi) {
    this.pos.push(...a, ...b, ...c);
    for (let i = 0; i < 3; i++) this.nor.push(...n);
    for (let i = 0; i < 3; i++) this.col.push(...col);
    for (let i = 0; i < 3; i++) this.emi.push(emi || 0);
  };
  Builder.prototype.quadN = function (a, b, c, d, n, col, emi) {
    this.tri(a, b, c, n, col, emi); this.tri(a, c, d, n, col, emi);
  };
  Builder.prototype.array = function () {
    const n = this.pos.length / 3, out = new Float32Array(n * 10);
    for (let i = 0; i < n; i++) {
      out[i*10] = this.pos[i*3]; out[i*10+1] = this.pos[i*3+1]; out[i*10+2] = this.pos[i*3+2];
      out[i*10+3] = this.nor[i*3]; out[i*10+4] = this.nor[i*3+1]; out[i*10+5] = this.nor[i*3+2];
      out[i*10+6] = this.col[i*3]; out[i*10+7] = this.col[i*3+1]; out[i*10+8] = this.col[i*3+2];
      out[i*10+9] = this.emi[i];
    }
    return out;
  };

  const F = (x, y, z) => [x, y, z];
  function addSphere(B, cx, cy, cz, rx, ry, rz, col, emi, seg) {
    seg = seg || 14;
    for (let i = 0; i < seg; i++) {
      const th0 = Math.PI * i / seg, th1 = Math.PI * (i + 1) / seg;
      for (let j = 0; j < seg; j++) {
        const ph0 = 2 * Math.PI * j / seg, ph1 = 2 * Math.PI * (j + 1) / seg;
        const p = (t, p2) => F(cx + rx * Math.sin(t) * Math.cos(p2), cy + ry * Math.cos(t), cz + rz * Math.sin(t) * Math.sin(p2));
        const n = (t, p2) => norm(F(Math.sin(t) * Math.cos(p2) / (rx || 1), Math.cos(t) / (ry || 1), Math.sin(t) * Math.sin(p2) / (rz || 1)));
        B.quadN(p(th0, ph0), p(th1, ph0), p(th1, ph1), p(th0, ph1), n((th0+th1)/2, (ph0+ph1)/2), col, emi);
      }
    }
  }
  function addCone(B, cx, baseY, r, h, col, emi, seg, rTop) {
    seg = seg || 20; rTop = rTop == null ? 0 : rTop;
    const apex = F(cx, baseY + h, 0);
    for (let j = 0; j < seg; j++) {
      const a0 = 2 * Math.PI * j / seg, a1 = 2 * Math.PI * (j + 1) / seg;
      const b0 = F(cx + r * Math.cos(a0), baseY, r * Math.sin(a0));
      const b1 = F(cx + r * Math.cos(a1), baseY, r * Math.sin(a1));
      if (rTop > 0) {
        const t0 = F(cx + rTop * Math.cos(a0), baseY + h, rTop * Math.sin(a0));
        const t1 = F(cx + rTop * Math.cos(a1), baseY + h, rTop * Math.sin(a1));
        const n = norm(F(Math.cos((a0+a1)/2), (r - rTop) / h, Math.sin((a0+a1)/2)));
        B.quadN(b0, b1, t1, t0, n, col, emi);
      } else {
        const n = norm(F(Math.cos((a0+a1)/2) * h, r, Math.sin((a0+a1)/2) * h));
        B.tri(b0, b1, apex, n, col, emi);
      }
    }
    // bottom cap
    for (let j = 0; j < seg; j++) {
      const a0 = 2 * Math.PI * j / seg, a1 = 2 * Math.PI * (j + 1) / seg;
      B.tri(F(cx, baseY, 0),
        F(cx + r * Math.cos(a1), baseY, r * Math.sin(a1)),
        F(cx + r * Math.cos(a0), baseY, r * Math.sin(a0)), F(0,-1,0), scaleCol(col, .72), emi);
    }
  }
  function addBox(B, cx, cy, cz, sx, sy, sz, col, emi, ry) {
    ry = ry || 0;
    const hx = sx/2, hy = sy/2, hz = sz/2;
    const rot = (x, y, z) => F(cx + x*Math.cos(ry) + z*Math.sin(ry), cy + y, cz - x*Math.sin(ry) + z*Math.cos(ry));
    const faces = [
      [[-hx,-hy, hz],[ hx,-hy, hz],[ hx, hy, hz],[-hx, hy, hz], F(0,0,1)],
      [[ hx,-hy,-hz],[-hx,-hy,-hz],[-hx, hy,-hz],[ hx, hy,-hz], F(0,0,-1)],
      [[ hx,-hy, hz],[ hx,-hy,-hz],[ hx, hy,-hz],[ hx, hy, hz], F(1,0,0)],
      [[-hx,-hy,-hz],[-hx,-hy, hz],[-hx, hy, hz],[-hx, hy,-hz], F(-1,0,0)],
      [[-hx, hy, hz],[ hx, hy, hz],[ hx, hy,-hz],[-hx, hy,-hz], F(0,1,0)],
      [[-hx,-hy,-hz],[ hx,-hy,-hz],[ hx,-hy, hz],[-hx,-hy, hz], F(0,-1,0)]
    ];
    faces.forEach(f => {
      B.quadN(rot(...f[0]), rot(...f[1]), rot(...f[2]), rot(...f[3]), f[4], col, emi);
    });
  }
  function addExtrudedStar(B, cx, cy, cz, R, r2, pts, thick, col, emi, spin) {
    spin = spin || 0;
    const ring = [];
    for (let i = 0; i < pts * 2; i++) {
      const a = spin + Math.PI * i / pts;
      const rr = i % 2 === 0 ? R : r2;
      ring.push([Math.cos(a) * rr, Math.sin(a) * rr]);
    }
    const front = [], back = [];
    ring.forEach(([x, y]) => {
      front.push(F(cx + x, cy + y, cz + thick / 2));
      back.push(F(cx + x, cy + y, cz - thick / 2));
    });
    const c1 = F(cx, cy, cz + thick/2), c2 = F(cx, cy, cz - thick/2);
    for (let i = 0; i < ring.length; i++) {
      const j = (i + 1) % ring.length;
      B.tri(c1, front[i], front[j], F(0,0,1), col, emi);
      B.tri(c2, back[j], back[i], F(0,0,-1), col, emi);
      const n = norm(F((ring[i][0]+ring[j][0]), (ring[i][1]+ring[j][1]), 0));
      B.quadN(front[i], back[i], back[j], front[j], n, scaleCol(col, .84), emi);
    }
  }
  function addTorus(B, cx, cy, cz, R, r, col, emi, axisY, arc) {
    arc = arc || Math.PI * 2;
    const seg = 22, seg2 = 10;
    for (let i = 0; i < seg; i++) {
      const a0 = arc * i / seg, a1 = arc * (i + 1) / seg;
      for (let j = 0; j < seg2; j++) {
        const b0 = 2 * Math.PI * j / seg2, b1 = 2 * Math.PI * (j + 1) / seg2;
        const P = (a, b) => {
          const x = (R + r * Math.cos(b)) * Math.cos(a);
          const y = r * Math.sin(b);
          const z = (R + r * Math.cos(b)) * Math.sin(a);
          return axisY === false ? F(cx + x, cy + z, cz + y) : F(cx + x, cy + y, cz + z);
        };
        const N = (a, b) => {
          const nx = Math.cos(b) * Math.cos(a), ny = Math.sin(b), nz = Math.cos(b) * Math.sin(a);
          return axisY === false ? F(nx, nz, ny) : F(nx, ny, nz);
        };
        B.quadN(P(a0, b0), P(a1, b0), P(a1, b1), P(a0, b1), N((a0+a1)/2, (b0+b1)/2), col, emi);
      }
    }
  }

  /* --------------------------- ornament shape kit --------------------------- */
  const C = { red: '#D7443A', dored: '#B3342B', blue: '#4E9AD0', green: '#2C7E57', gold: '#E3A83C',
    white: '#FDFEFF', ink: '#3B4250', brown: '#A9713F', skin: '#FFD9BF', orange: '#F08A3C',
    cream: '#FFF6E6', pink: '#F3AEC8', teal: '#3E9C6F', dark: '#2E3440' };

  const FALLBACK = (B, o, p) => addSphere(B, o.x, o.y, o.z, .14, .14, .14, hex(C.red));

  const ORN = {
    'bauble-red': (B, o) => {
      addSphere(B, o.x, o.y, o.z, .15, .15, .15, hex(C.red), 0, 16);
      addCone(B, o.x, o.y + .13, .06, .035, hex(C.gold), 0, 10, .035);
    },
    'bauble-blue': (B, o) => {
      addSphere(B, o.x, o.y, o.z, .15, .15, .15, hex(C.blue), 0, 16);
      addCone(B, o.x, o.y + .13, .06, .035, hex(C.gold), 0, 10, .035);
    },
    bell: (B, o) => {
      addSphere(B, o.x, o.y, o.z, .12, .15, .12, hex(C.gold), 0, 14);
      addTorus(B, o.x, o.y - .02, o.z, .12, .022, hex('#C98A21'), 0, true);
      addSphere(B, o.x, o.y - .14, o.z, .05, .05, .05, hex('#C98A21'), 0, 8);
    },
    'candy-cane': (B, o) => {
      addCone(B, o.x, o.y - .17, .055, .30, hex(C.white), 0, 12, .055);
      for (let i = 0; i < 3; i++) {
        addTorus(B, o.x, o.y - .13 + i * .088, o.z, .058, .018, hex(C.red), 0, false);
      }
      addSphere(B, o.x, o.y + .14, o.z, .055, .055, .055, hex(C.red));
    },
    snowflake: (B, o) => {
      for (let i = 0; i < 3; i++) {
        const a = i * Math.PI / 3;
        const b2 = new Builder();
        addBox(b2, 0, 0, 0, .30, .035, .035, hex('#BFE9FF'), .55);
        const arr = b2.array();
        for (let k = 0; k < arr.length; k += 10) {
          const x = arr[k], y = arr[k+1], z = arr[k+2];
          B.pos.push(o.x + x*Math.cos(a) - y*Math.sin(a), o.y + x*Math.sin(a) + y*Math.cos(a), o.z + z);
          B.nor.push(arr[k+3], arr[k+4], arr[k+5]);
          B.col.push(arr[k+6], arr[k+7], arr[k+8]);
          B.emi.push(arr[k+9]);
        }
      }
    },
    gingerbread: (B, o) => {
      addSphere(B, o.x, o.y + .10, o.z, .07, .07, .05, hex('#C08050'), 0, 10);
      addBox(B, o.x, o.y - .03, o.z, .20, .17, .07, hex('#C08050'), 0, 0);
      addSphere(B, o.x - .07, o.y + .06, o.z + .03, .018, .018, .01, hex(C.white), .3);
      addSphere(B, o.x + .07, o.y + .06, o.z + .03, .018, .018, .01, hex(C.white), .3);
    },
    snowman: (B, o) => {
      addSphere(B, o.x, o.y - .09, o.z, .10, .09, .10, hex(C.white));
      addSphere(B, o.x, o.y + .03, o.z, .075, .07, .075, hex(C.white));
      addSphere(B, o.x, o.y + .13, o.z, .055, .055, .055, hex(C.white));
      addBox(B, o.x, o.y + .19, o.z, .10, .016, .10, hex(C.ink));
      addBox(B, o.x, o.y + .215, o.z, .062, .05, .062, hex(C.ink));
      addBox(B, o.x, o.y + .03, o.z + .005, .11, .04, .1, hex(C.red));
    },
    santa: (B, o) => {
      addSphere(B, o.x, o.y - .05, o.z, .10, .10, .09, hex(C.white));
      addSphere(B, o.x, o.y + .06, o.z, .075, .075, .075, hex(C.skin));
      addCone(B, o.x, o.y + .07, .09, .13, hex(C.red), 0, 14, .02);
      addSphere(B, o.x, o.y + .21, o.z, .033, .033, .033, hex(C.white));
      addBox(B, o.x, o.y + .045, o.z + .04, .13, .035, .05, hex(C.white));
      addSphere(B, o.x, o.y + .07, o.z + .075, .02, .02, .02, hex(C.orange));
    },
    reindeer: (B, o) => {
      addSphere(B, o.x, o.y, o.z, .11, .12, .10, hex(C.brown));
      addSphere(B, o.x, o.y - .01, o.z + .085, .055, .045, .04, hex('#EBC39B'));
      addSphere(B, o.x, o.y - .01, o.z + .12, .025, .025, .02, hex(C.red), .25);
      addCone(B, o.x - .05, o.y + .09, .012, .10, hex('#8A5A34'), 0, 6);
      addCone(B, o.x + .05, o.y + .09, .012, .10, hex('#8A5A34'), 0, 6);
      addSphere(B, o.x - .055, o.y + .02, o.z + .07, .015, .015, .012, hex(C.ink));
      addSphere(B, o.x + .055, o.y + .02, o.z + .07, .015, .015, .012, hex(C.ink));
    },
    penguin: (B, o) => {
      addSphere(B, o.x, o.y, o.z, .105, .135, .10, hex(C.dark));
      addSphere(B, o.x, o.y - .015, o.z + .055, .07, .09, .055, hex(C.white));
      addCone(B, o.x, o.y + .10, .035, .06, hex(C.orange));
      addSphere(B, o.x, o.y + .13, o.z, .03, .03, .03, hex(C.dark));
    },
    stocking: (B, o) => {
      addCone(B, o.x, o.y - .12, .075, .22, hex(C.red), 0, 12, .07);
      addBox(B, o.x, o.y + .11, o.z, .17, .05, .10, hex(C.white));
      addSphere(B, o.x + .06, o.y - .14, o.z + .04, .05, .05, .05, hex(C.red), 0, 10);
    },
    gift: (B, o) => {
      addBox(B, o.x, o.y, o.z, .19, .16, .19, hex(C.green), 0, .3);
      addBox(B, o.x, o.y, o.z, .21, .17, .035, hex(C.gold), 0, .3);
      addBox(B, o.x, o.y, o.z, .035, .17, .21, hex(C.gold), 0, .3);
      addBox(B, o.x, o.y + .14, o.z, .22, .05, .22, hex('#256B49'), 0, .3);
    },
    envelope: (B, o) => {
      addBox(B, o.x, o.y, o.z, .22, .15, .03, hex(C.cream), 0, .1);
      addBox(B, o.x, o.y - .01, o.z + .018, .05, .05, .01, hex(C.red), 0, .1);
    },
    mittens: (B, o) => {
      addBox(B, o.x - .055, o.y, o.z, .09, .15, .07, hex(C.blue), 0, .2);
      addBox(B, o.x + .055, o.y, o.z, .09, .15, .07, hex(C.blue), 0, -.2);
      addBox(B, o.x - .055, o.y + .085, o.z, .10, .03, .08, hex(C.white), 0, .2);
      addBox(B, o.x + .055, o.y + .085, o.z, .10, .03, .08, hex(C.white), 0, -.2);
    },
    bow: (B, o) => {
      addSphere(B, o.x - .07, o.y, o.z, .075, .05, .035, hex(C.red), 0, 10);
      addSphere(B, o.x + .07, o.y, o.z, .075, .05, .035, hex(C.red), 0, 10);
      addSphere(B, o.x, o.y, o.z, .04, .04, .035, hex('#C6372E'), 0, 10);
    },
    holly: (B, o) => {
      addSphere(B, o.x - .05, o.y, o.z, .06, .10, .03, hex(C.green), 0, 8);
      addSphere(B, o.x + .05, o.y, o.z, .06, .10, .03, hex(C.teal), 0, 8);
      addSphere(B, o.x, o.y - .07, o.z + .03, .035, .035, .035, hex(C.red));
      addSphere(B, o.x + .03, o.y - .09, o.z + .03, .032, .032, .032, hex(C.red));
    },
    pinecone: (B, o) => {
      addSphere(B, o.x, o.y, o.z, .085, .14, .085, hex(C.brown), 0, 10);
      addSphere(B, o.x, o.y + .15, o.z, .015, .015, .015, hex(C.green));
    },
    house: (B, o) => {
      addBox(B, o.x, o.y - .03, o.z, .17, .13, .14, hex('#C08050'), 0, 0);
      addCone(B, o.x, o.y + .035, .15, .10, hex(C.cream), 0, 4, 0);
      addBox(B, o.x, o.y - .05, o.z + .072, .05, .07, .01, hex('#7C4A2A'), 0, 0);
    },
    cocoa: (B, o) => {
      addCone(B, o.x, o.y - .09, .085, .19, hex(C.red), 0, 14, .085);
      addCone(B, o.x, o.y + .095, .078, .012, hex(C.cream), 0, 14, .078);
      addTorus(B, o.x + .09, o.y, o.z, .045, .014, hex(C.red), 0, false);
      addSphere(B, o.x - .02, o.y + .105, o.z, .028, .012, .028, hex(C.white));
      addSphere(B, o.x + .025, o.y + .105, o.z, .022, .012, .022, hex(C.white));
    },
    horse: (B, o) => {
      addBox(B, o.x, o.y - .01, o.z, .20, .10, .07, hex('#C08050'), 0, 0);
      addBox(B, o.x + .11, o.y + .07, o.z, .06, .11, .06, hex('#C08050'), 0, 0);
      addBox(B, o.x - .09, o.y - .075, o.z, .035, .10, .035, hex('#8A5A34'), 0, 0);
      addBox(B, o.x + .08, o.y - .075, o.z, .035, .10, .035, hex('#8A5A34'), 0, 0);
      addTorus(B, o.x, o.y - .14, o.z, .10, .012, hex('#8A5A34'), 0, false, Math.PI);
    }
  };
  function drawOrnament(B, id, x, y, z) {
    const fn = ORN[id] || FALLBACK;
    fn(B, { x, y, z });
  }
  // build the ornament at the origin, then scale + translate its vertices
  function addScaled(B, id, x, y, z, s) {
    const tmp = new Builder();
    drawOrnament(tmp, id, 0, 0, 0);
    const n = tmp.pos.length / 3;
    for (let i = 0; i < n; i++) {
      B.pos.push(tmp.pos[i*3] * s + x, tmp.pos[i*3+1] * s + y, tmp.pos[i*3+2] * s + z);
      B.nor.push(tmp.nor[i*3], tmp.nor[i*3+1], tmp.nor[i*3+2]);
      B.col.push(tmp.col[i*3], tmp.col[i*3+1], tmp.col[i*3+2]);
      B.emi.push(tmp.emi[i]);
    }
  }

  /* -------------------------------- shaders -------------------------------- */
  const VS = `
    attribute vec3 aPos; attribute vec3 aNor; attribute vec3 aCol; attribute float aEmi;
    uniform mat4 uProj; uniform mat4 uView;
    varying vec3 vNor; varying vec3 vCol; varying float vEmi; varying vec3 vPos;
    void main() {
      vNor = aNor; vCol = aCol; vEmi = aEmi; vPos = aPos;
      gl_Position = uProj * uView * vec4(aPos, 1.0);
    }`;
  const FS = `
    precision mediump float;
    varying vec3 vNor; varying vec3 vCol; varying float vEmi; varying vec3 vPos;
    uniform vec3 uLight; uniform vec3 uAmb;
    void main() {
      vec3 n = normalize(vNor);
      vec3 L = normalize(uLight);
      float diff = max(dot(n, L), 0.0);
      vec3 V = normalize(vec3(0.0, 2.0, 6.0) - vPos);
      vec3 H = normalize(L + V);
      float spec = pow(max(dot(n, H), 0.0), 34.0) * 0.45;
      vec3 col = vCol * (uAmb + diff * 0.95) + spec;
      col = mix(col, vCol * 1.5 + 0.12, vEmi);
      col = pow(col, vec3(0.98));
    gl_FragColor = vec4(col, 1.0);
    }`;
  const PVS = `
    attribute vec3 aPos; attribute vec4 aCol; uniform mat4 uProj; uniform mat4 uView;
    uniform float uSize; varying vec4 vCol;
    void main() {
      vCol = aCol;
      vec4 mv = uView * vec4(aPos, 1.0);
      gl_PointSize = uSize * (14.0 / max(0.6, -mv.z));
      gl_Position = uProj * mv;
    }`;
  const PFS = `
    precision mediump float; varying vec4 vCol;
    void main() {
      vec2 d = gl_PointCoord - vec2(0.5);
      if (dot(d, d) > 0.25) discard;
      gl_FragColor = vCol;
    }`;

  function compile(gl, type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  function program(gl, vs, fs) {
    const p = gl.createProgram();
    gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, vs));
    gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    return p;
  }

  /* --------------------------------- builder -------------------------------- */
  const TIER_COUNT = 7;
  const TREE_H = 4.7;
  const BASE_Y = 0.58;

  function buildTree(opts) {
    const st = (window.DecoArt && DecoArt.styles[opts.style]) || { leaf: ['#3E9C6F','#2C7E57','#1E6143'], trunk: '#7A5233', lights: ['#FFD873'], edge: '#154A33' };
    const B = new Builder();
    const lights = [];
    const lightTheme = document.documentElement.getAttribute('data-theme') === 'light';
    // emissive floor so bulbs never wash out into white
    const bulbEmi = lightTheme ? 0.62 : 1.0;

    // snow mound (cool shadowed snow that reads on cream and on night)
    addSphere(B, 0, -0.30, 0, 2.30, 0.42, 2.30, lightTheme ? hex('#CFE2EC') : hex('#B9CFDB'), 0.10, 28);
    // trunk
    addCone(B, 0, -0.05, 0.22, 0.9, hex(st.trunk), 0, 14, 0.19);

    // tiers
    const leafCols = st.leaf.map(h => mix(hex(h), [1, 1, 1], 0.06));
    const R0 = 1.82, R1 = 0.34;
    for (let i = 0; i < TIER_COUNT; i++) {
      const t = i / TIER_COUNT;
      const r = R1 + (R0 - R1) * Math.pow(1 - t, 1.05);
      const y = BASE_Y + t * (TREE_H - BASE_Y - 0.46);
      const h = (TREE_H - BASE_Y) / TIER_COUNT * 1.46;
      const col = leafCols[i % leafCols.length];
      // under-skirt gives each tier a crisp scalloped edge
      addCone(B, 0, y - 0.05, r * 1.015, h * 1.02, scaleCol(col, .72), 0, 28, r * 0.31);
      addCone(B, 0, y, r, h, col, 0, 28, r * 0.30);
      // lights along the tier rim
      const nLights = 4 + (i % 4);
      for (let k = 0; k < nLights; k++) {
        const a = (k / nLights) * Math.PI * 2 + i * 0.8;
        const rr = r * 0.9;
        lights.push({
          x: Math.cos(a) * rr, y: y + 0.05 + Math.random() * 0.04, z: Math.sin(a) * rr,
          c: st.lights[(i + k) % st.lights.length]
        });
      }
    }

    // topper
    const ty = TREE_H - 0.10;
    const gold = hex('#F0C766');
    switch (opts.topper) {
      case 'northstar':
        addExtrudedStar(B, 0, ty + 0.26, 0, 0.34, 0.09, 4, 0.07, hex('#FFE29A'), 0.55);
        addSphere(B, 0, ty + 0.3, 0, 0.08, 0.08, 0.08, hex('#FFF3CE'), 1);
        break;
      case 'bell':
        addSphere(B, 0, ty + 0.22, 0, 0.22, 0.26, 0.22, gold, 0.4, 16);
        addTorus(B, 0, ty + 0.16, 0, 0.22, 0.035, hex('#C98A21'), 0.3);
        addSphere(B, 0, ty + 0.02, 0, 0.07, 0.07, 0.07, hex('#C98A21'), 0.3);
        break;
      case 'bow':
        addSphere(B, -0.14, ty + 0.18, 0, 0.15, 0.09, 0.07, hex('#D7443A'), 0.15);
        addSphere(B, 0.14, ty + 0.18, 0, 0.15, 0.09, 0.07, hex('#D7443A'), 0.15);
        addSphere(B, 0, ty + 0.18, 0, 0.07, 0.07, 0.06, hex('#C6372E'), 0.15);
        break;
      case 'crown':
        addCone(B, 0, ty + 0.05, 0.26, 0.24, gold, 0.5, 5, 0.16);
        for (let i = 0; i < 5; i++) {
          const a = i * Math.PI * 2 / 5;
          addSphere(B, Math.cos(a) * 0.19, ty + 0.33, Math.sin(a) * 0.19, 0.035, 0.05, 0.035, hex('#E8554B'), .3);
        }
        break;
      case 'snowflake':
        addExtrudedStar(B, 0, ty + 0.28, 0, 0.36, 0.14, 6, 0.06, hex('#DFF3FF'), 0.85);
        break;
      default:
        addExtrudedStar(B, 0, ty + 0.24, 0, 0.33, 0.135, 5, 0.07, hex('#FFD873'), 0.55);
        addSphere(B, 0, ty + 0.24, 0, 0.055, 0.055, 0.055, hex('#FFF6DA'), 0.9);
    }

    // ornaments
    const orns = (opts.wishes || []).slice(0, 20);
    orns.forEach((w, i) => {
      const t = 0.12 + 0.76 * (i + 0.5) / Math.max(1, orns.length);
      const y = BASE_Y + (1 - Math.pow(t, 0.8)) * (TREE_H - 1.5);
      // radius of the visual cone at this height, pulled in so ornaments sit ON the branches
      const prof = R1 + (R0 - R1) * Math.max(0, Math.min(1, 1 - (y - BASE_Y) / (TREE_H - BASE_Y)));
      const rad = prof * 0.80;
      const a = i * 2.399963 + 0.6;
      addScaled(B, w.ornament, Math.cos(a) * rad, y, Math.sin(a) * rad, 1.5);
    });

    return { geo: B.array(), lights };
  }

  function buildLightGeo(lights) {
    const B = new Builder();
    const lightTheme = document.documentElement.getAttribute('data-theme') === 'light';
    const emi = lightTheme ? 0.55 : 0.9;
    const WARM = hex('#FFC65C');
    lights.forEach(l => {
      // A bulb with the light colour as a glow, but the core always warm gold so
      // white bulbs never read as blank white blobs (bad on the ice/snow trees).
      let c = hex(l.c);
      // desaturate near-white bulb colours slightly towards the light mix
      const lum = (c[0] + c[1] + c[2]) / 3;
      if (lum > 0.9) c = mix(c, WARM, 0.55);
      addSphere(B, l.x, l.y, l.z, 0.07, 0.07, 0.07, scaleCol(c, 0.62), Math.min(1, emi * 0.55), 8);
      addSphere(B, l.x, l.y, l.z, 0.036, 0.036, 0.036, mix(c, [1, 1, 1], 0.22), Math.min(1, emi * 0.9), 8);
    });
    return B.array();
  }

  function buildSnow() {
    const n = 220, arr = new Float32Array(n * 7), data = [];
    for (let i = 0; i < n; i++) {
      data.push({
        x: (Math.random() - .5) * 9, y: Math.random() * 7, z: (Math.random() - .5) * 9,
        v: 0.25 + Math.random() * 0.5, s: 0.4 + Math.random() * 0.9
      });
    }
    return { arr, data, n };
  }
  function buildStars() {
    const n = 170, arr = new Float32Array(n * 7);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, b = Math.random() * Math.PI;
      const r = 26 + Math.random() * 12;
      const x = r * Math.sin(b) * Math.cos(a);
      const y = Math.abs(r * Math.cos(b)) * 0.9 + 1;
      const z = r * Math.sin(b) * Math.sin(a);
      const warm = Math.random() > .5;
      arr[i*7] = x; arr[i*7+1] = y; arr[i*7+2] = z;
      arr[i*7+3] = warm ? 1 : .8; arr[i*7+4] = warm ? .94 : .9; arr[i*7+5] = warm ? .78 : 1;
      arr[i*7+6] = .35 + Math.random() * .5;
    }
    return arr;
  }

  /* -------------------------------- renderer -------------------------------- */
  function createTree(canvas, opts) {
    opts = opts || {};
    let gl = null;
    try {
      gl = canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: false })
        || canvas.getContext('experimental-webgl');
    } catch (e) { gl = null; }

    if (!gl) {
      // Replace only the canvas: other controls and camera overlays may share
      // its parent. Keep the fallback updateable when ornaments are added.
      const art = document.createElement('div');
      art.className = 'gl-fallback';
      const look = { style: opts.style, topper: opts.topper, wishes: opts.wishes || [] };
      const render = () => { art.innerHTML = window.DecoArt ? DecoArt.treeSVG(look) : ''; };
      render();
      canvas.replaceWith(art);
      return {
        fallback: true,
        setWishes(wishes) { look.wishes = wishes || []; render(); },
        setLook(style, topper) { look.style = style || look.style; look.topper = topper || look.topper; render(); },
        orbit() {}, zoom() {}, reset() {}, setGestureActive() {}, resize() {},
        destroy() { art.remove(); }
      };
    }

    const tri = program(gl, VS, FS);
    const pts = program(gl, PVS, PFS);
    const loc = {
      aPos: gl.getAttribLocation(tri, 'aPos'), aNor: gl.getAttribLocation(tri, 'aNor'),
      aCol: gl.getAttribLocation(tri, 'aCol'), aEmi: gl.getAttribLocation(tri, 'aEmi'),
      uProj: gl.getUniformLocation(tri, 'uProj'), uView: gl.getUniformLocation(tri, 'uView'),
      uLight: gl.getUniformLocation(tri, 'uLight'), uAmb: gl.getUniformLocation(tri, 'uAmb')
    };
    const ploc = {
      aPos: gl.getAttribLocation(pts, 'aPos'), aCol: gl.getAttribLocation(pts, 'aCol'),
      uProj: gl.getUniformLocation(pts, 'uProj'), uView: gl.getUniformLocation(pts, 'uView'),
      uSize: gl.getUniformLocation(pts, 'uSize')
    };

    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    const buffers = { tree: gl.createBuffer(), lights: gl.createBuffer(), snow: gl.createBuffer(), stars: gl.createBuffer() };
    let treeCount = 0, lightCount = 0;
    const snow = buildSnow();
    const stars = buildStars();
    const look = { style: opts.style || 'forest', topper: opts.topper || 'star', wishes: opts.wishes || [] };

    function uploadTree() {
      const built = buildTree(look);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffers.tree);
      gl.bufferData(gl.ARRAY_BUFFER, built.geo, gl.STATIC_DRAW);
      treeCount = built.geo.length / 10;
      const lg = buildLightGeo(built.lights);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffers.lights);
      gl.bufferData(gl.ARRAY_BUFFER, lg, gl.STATIC_DRAW);
      lightCount = lg.length / 10;
    }
    uploadTree();

    gl.bindBuffer(gl.ARRAY_BUFFER, buffers.stars);
    gl.bufferData(gl.ARRAY_BUFFER, stars, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffers.snow);
    gl.bufferData(gl.ARRAY_BUFFER, snow.arr, gl.DYNAMIC_DRAW);

    /* camera */
    const cam = { yaw: 0.5, pitch: 0.14, dist: opts.dist || 9.6, target: [0, 2.5, 0] };
    let dragging = false, lastX = 0, lastY = 0, lastMove = performance.now(), running = true, raf = 0;
    let gestureActive = false;
    const interactive = opts.interactive !== false;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const allowAutoRotate = opts.autoRotate !== false && !reduced;

    if (interactive) {
      const pointers = new Map();
      let pinchDistance = null;
      const gap = () => {
        const [a, b] = Array.from(pointers.values());
        return Math.hypot(a.x - b.x, a.y - b.y);
      };
      canvas.addEventListener('pointerdown', e => {
        // Keep mouse drags and one/two-finger gestures independent.
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        dragging = true; lastX = e.clientX; lastY = e.clientY; lastMove = performance.now();
        if (pointers.size === 2) pinchDistance = gap();
        try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
      });
      canvas.addEventListener('pointermove', e => {
        if (!pointers.has(e.pointerId)) return;
        pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        lastMove = performance.now();
        if (pointers.size === 2) {
          const next = gap();
          if (pinchDistance !== null) cam.dist = Math.max(5.2, Math.min(14, cam.dist - (next - pinchDistance) * 0.012));
          pinchDistance = next;
        } else if (pointers.size === 1) {
          cam.yaw += (e.clientX - lastX) * 0.0075;
          cam.pitch = Math.max(-0.25, Math.min(0.85, cam.pitch + (e.clientY - lastY) * 0.005));
          lastX = e.clientX; lastY = e.clientY;
        }
      });
      const end = e => {
        if (!pointers.has(e.pointerId)) return;
        pointers.delete(e.pointerId);
        pinchDistance = null;
        dragging = pointers.size > 0;
        // When a pinch ends, seed the remaining finger so it doesn't jump.
        if (pointers.size === 1) { const p = pointers.values().next().value; lastX = p.x; lastY = p.y; }
        else if (pointers.size === 2) pinchDistance = gap();
      };
      canvas.addEventListener('pointerup', end);
      canvas.addEventListener('pointercancel', end);
      canvas.addEventListener('lostpointercapture', end);
      canvas.addEventListener('wheel', e => {
        e.preventDefault();
        lastMove = performance.now();
        cam.dist = Math.max(5.2, Math.min(14, cam.dist + Math.sign(e.deltaY) * 0.6));
      }, { passive: false });
      canvas.addEventListener('dblclick', () => { lastMove = performance.now(); cam.yaw = 0.5; cam.pitch = 0.14; cam.dist = opts.dist || 9.6; });
    }

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth || 400, h = canvas.clientHeight || 460;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
    }
    const ro = ('ResizeObserver' in window) ? new ResizeObserver(resize) : null;
    if (ro) ro.observe(canvas);

    let visible = true;
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(en => { visible = en[0].isIntersecting; }, { threshold: 0 }).observe(canvas);
    }

    function bindTri(buf) {
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.enableVertexAttribArray(loc.aPos); gl.vertexAttribPointer(loc.aPos, 3, gl.FLOAT, false, 40, 0);
      gl.enableVertexAttribArray(loc.aNor); gl.vertexAttribPointer(loc.aNor, 3, gl.FLOAT, false, 40, 12);
      gl.enableVertexAttribArray(loc.aCol); gl.vertexAttribPointer(loc.aCol, 3, gl.FLOAT, false, 40, 24);
      gl.enableVertexAttribArray(loc.aEmi); gl.vertexAttribPointer(loc.aEmi, 1, gl.FLOAT, false, 40, 36);
    }
    function bindPts(buf) {
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.enableVertexAttribArray(ploc.aPos); gl.vertexAttribPointer(ploc.aPos, 3, gl.FLOAT, false, 28, 0);
      gl.enableVertexAttribArray(ploc.aCol); gl.vertexAttribPointer(ploc.aCol, 4, gl.FLOAT, false, 28, 12);
    }
    function disableTri() {
      [loc.aPos, loc.aNor, loc.aCol, loc.aEmi].forEach(a => gl.disableVertexAttribArray(a));
    }
    function disablePts() {
      [ploc.aPos, ploc.aCol].forEach(a => gl.disableVertexAttribArray(a));
    }

    let t0 = performance.now();
    function frame(now) {
      raf = requestAnimationFrame(frame);
      if (!running) return;
      const dt = Math.min(0.05, (now - t0) / 1000);
      t0 = now;
      if (!visible) return;

      resize();
      const w = canvas.width, h = canvas.height;
      gl.viewport(0, 0, w, h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      if (allowAutoRotate && !dragging && !gestureActive && now - lastMove > 2200) cam.yaw += dt * (opts.autoRotateSpeed == null ? 0.16 : opts.autoRotateSpeed);

      const proj = M.persp(Math.PI / 4.7, w / Math.max(1, h), 0.1, 90);
      const eye = [
        cam.target[0] + cam.dist * Math.cos(cam.pitch) * Math.sin(cam.yaw),
        cam.target[1] + cam.dist * Math.sin(cam.pitch) + 0.9,
        cam.target[2] + cam.dist * Math.cos(cam.pitch) * Math.cos(cam.yaw)
      ];
      const view = M.lookAt(eye, cam.target, [0, 1, 0]);

      /* stars */
      gl.useProgram(pts);
      gl.uniformMatrix4fv(ploc.uProj, false, proj);
      gl.uniformMatrix4fv(ploc.uView, false, view);
      gl.uniform1f(ploc.uSize, 2.1);
      gl.depthMask(false);
      bindPts(buffers.stars);
      gl.drawArrays(gl.POINTS, 0, stars.length / 7);
      disablePts();

      /* snow */
      for (let i = 0; i < snow.n; i++) {
        const s = snow.data[i];
        s.y -= s.v * dt;
        if (s.y < -0.4) { s.y = 7; s.x = (Math.random() - .5) * 9; s.z = (Math.random() - .5) * 9; }
        snow.arr[i*7] = s.x + Math.sin(now / 1400 + i) * 0.14;
        snow.arr[i*7+1] = s.y;
        snow.arr[i*7+2] = s.z;
        snow.arr[i*7+3] = 1; snow.arr[i*7+4] = 1; snow.arr[i*7+5] = 1;
        snow.arr[i*7+6] = 0.75;
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, buffers.snow);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, snow.arr);
      gl.uniform1f(ploc.uSize, 1.0);
      bindPts(buffers.snow);
      gl.drawArrays(gl.POINTS, 0, snow.n);
      disablePts();
      gl.depthMask(true);

      /* tree + lights */
      gl.useProgram(tri);
      gl.uniformMatrix4fv(loc.uProj, false, proj);
      gl.uniformMatrix4fv(loc.uView, false, view);
      gl.uniform3f(loc.uLight, -0.5, 0.9, 0.8);
      gl.uniform3f(loc.uAmb, 0.62, 0.66, 0.68);
      bindTri(buffers.tree);
      gl.drawArrays(gl.TRIANGLES, 0, treeCount);
      bindTri(buffers.lights);
      gl.drawArrays(gl.TRIANGLES, 0, lightCount);
      disableTri();
    }
    raf = requestAnimationFrame(frame);

    return {
      fallback: false,
      setWishes(wishes) { look.wishes = wishes || []; uploadTree(); },
      setLook(style, topper) {
        if (style) look.style = style;
        if (topper) look.topper = topper;
        uploadTree();
      },
      // Direct camera control for external drivers (hand gestures, keyboard,
      // on-screen sliders). Bypasses synthetic pointer events entirely.
      orbit(dYaw, dPitch) {
        lastMove = performance.now();
        if (typeof dYaw === 'number') cam.yaw += dYaw;
        if (typeof dPitch === 'number') {
          cam.pitch = Math.max(-0.25, Math.min(0.85, cam.pitch + dPitch));
        }
      },
      zoom(delta) {
        lastMove = performance.now();
        cam.dist = Math.max(5.2, Math.min(14, cam.dist + delta));
      },
      reset() { lastMove = performance.now(); cam.yaw = 0.5; cam.pitch = 0.14; cam.dist = opts.dist || 9.6; },
      setGestureActive(active) {
        active = !!active;
        if (active || gestureActive !== active) lastMove = performance.now();
        gestureActive = active;
      },
      camera() { return { yaw: cam.yaw, pitch: cam.pitch, dist: cam.dist }; },
      resize,
      destroy() {
        running = false;
        cancelAnimationFrame(raf);
        if (ro) ro.disconnect();
      }
    };
  }

  window.GL3D = { createTree };
})();
