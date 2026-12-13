const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const gestureCode = fs.readFileSync('public/js/gesture.js', 'utf8');
const glCode = fs.readFileSync('public/js/gl3d.js', 'utf8');

function setup(options = {}) {
  const elements = {};
  for (const id of ['gestureCanvas', 'gestureStatus', 'ornCount', 'gestureHint', 'camVideo', 'gestureStage', 'handDot', 'motionLevel', 'startCam', 'hangNext', 'shakeTree', 'cameraHelp', 'gestureSensitivity', 'sensitivityValue']) {
    elements[id] = { style: {}, dataset: {}, hidden: false, listeners: {}, addEventListener(name, fn) { this.listeners[name] = fn; }, animate() {} };
  }
  elements.gestureSensitivity.value = '2';
  const video = elements.camVideo;
  video.pause = () => { video.paused = true; };
  video.play = options.play || (() => Promise.resolve());
  video.videoWidth = 320; video.readyState = 2;
  const listeners = {};
  const document = {
    hidden: false, head: { appendChild: script => options.tracking ? script.onload() : script.onerror() }, getElementById: id => elements[id], querySelectorAll: () => [],
    addEventListener: (name, fn) => { listeners[name] = fn; },
    createElement: () => ({ getContext: () => ({ drawImage() {}, getImageData: () => ({ data: options.frame() }) }) })
  };
  let rafCallback, handCallback, time = 0;
  const tree = { reset() { this.resets = (this.resets || 0) + 1; }, fallback: !!options.fallback, setGestureActive(active) { this.gestureActive = active; }, setWishes(w) { this.wishes = w.slice(); }, orbit(x, y) { this.moves.push([x, y]); }, moves: [] };
  const context = { document, navigator: { mediaDevices: { getUserMedia: options.getUserMedia || (() => Promise.resolve(options.stream)) } },
    DM: { toast() {}, fitStage: () => 400 }, DMChrome: { mount() {} }, DecoArt: { ornamentIds: ['bell'] },
    GL3D: { createTree: () => tree }, requestAnimationFrame: fn => { rafCallback = fn; return 1; }, cancelAnimationFrame() {},
    window: { addEventListener(name, fn) { listeners[name] = fn; } },
    performance: { now: () => time }, HandControls: { classify: () => ({ type: options.gestureType || 'palm', pinch: .4 }) }, console };
  if (options.tracking) context.window.Hands = class { setOptions() {} onResults(fn) { handCallback = fn; } initialize() { return Promise.resolve(); } send() { return Promise.resolve(); } close() {} };
  context.window.DM = context.DM;
  vm.runInNewContext(gestureCode, context);
  return { elements, document, listeners, tree, frame: now => rafCallback(now), result: points => handCallback({ multiHandLandmarks: points ? [points] : [] }), time: n => { time = n; } };
}
function stream() {
  const track = { stopped: false, stop() { this.stopped = true; }, addEventListener(name, fn) { this[name] = fn; } };
  return { track, getTracks: () => [track], getVideoTracks: () => [track] };
}
function image(x) {
  const data = new Uint8ClampedArray(40 * 28 * 4);
  if (x != null) for (let y = 7; y < 17; y++) for (let col = x; col < x + 4; col++) {
    const i = (y * 40 + col) * 4; data[i] = data[i + 1] = data[i + 2] = 255;
  }
  return data;
}

test('camera responds to movement, releases stream on hide, and restarts', async () => {
  let current = image(null); let active = stream();
  const ui = setup({ getUserMedia: () => Promise.resolve(active), frame: () => current });
  await ui.elements.startCam.listeners.click();
  assert.equal(ui.elements.startCam.dataset.state, 'on');
  ui.frame(100); current = image(8); ui.frame(140); current = image(12); ui.frame(180);
  assert.ok(ui.tree.moves.length > 0);
  assert.match(ui.elements.handDot.style.left, /%/);
  ui.document.hidden = true; ui.listeners.visibilitychange();
  assert.equal(active.track.stopped, true); assert.equal(ui.elements.camVideo.srcObject, null);
  ui.document.hidden = false; active = stream(); await ui.elements.startCam.listeners.click();
  assert.equal(ui.elements.startCam.dataset.state, 'on');
  ui.elements.startCam.listeners.click(); assert.equal(active.track.stopped, true);
});

test('late camera permission cannot leak a stream after leaving', async () => {
  let resolve; const active = stream();
  const ui = setup({ getUserMedia: () => new Promise(r => { resolve = r; }), frame: () => image(null) });
  const pending = ui.elements.startCam.listeners.click();
  ui.document.hidden = true; ui.listeners.visibilitychange(); resolve(active); await pending;
  assert.equal(active.track.stopped, true); assert.equal(ui.elements.camVideo.srcObject, null);
  assert.equal(ui.elements.startCam.dataset.state, 'off');
});

test('failed video playback stops the acquired camera', async () => {
  const active = stream();
  const ui = setup({ stream: active, frame: () => image(null), play: () => Promise.reject(new Error('play failed')) });
  await ui.elements.startCam.listeners.click();
  assert.equal(active.track.stopped, true); assert.equal(ui.elements.startCam.dataset.state, 'off');
});

test('2D fallback retains controls and can add ornaments', () => {
  const ui = setup({ fallback: true, frame: () => image(null) });
  assert.equal(ui.elements.startCam.disabled, true);
  ui.elements.hangNext.listeners.click(); assert.equal(ui.tree.wishes.length, 1);
  ui.elements.shakeTree.listeners.click();
});

test('WebGL fallback replaces only the canvas and remains updateable', () => {
  const art = { innerHTML: '', remove() {} }; let replaced;
  const window = { DecoArt: true };
  const context = { window, document: { createElement: () => art }, DecoArt: { treeSVG: ({ wishes }) => 'ornaments:' + wishes.length } };
  vm.runInNewContext(glCode, context);
  const tree = window.GL3D.createTree({ getContext: () => null, replaceWith: x => { replaced = x; } }, { wishes: [] });
  assert.equal(replaced, art); tree.setWishes([{ id: 'one' }]); assert.equal(art.innerHTML, 'ornaments:1');
  assert.doesNotThrow(() => tree.orbit(1, 0));
});


test('camera retries with browser defaults if preferred settings fail', async () => {
  let attempts = 0; const active = stream();
  const ui = setup({ getUserMedia: constraints => {
    attempts++;
    if (attempts === 1) return Promise.reject(Object.assign(new Error('unsupported'), { name: 'OverconstrainedError' }));
    assert.equal(constraints.video, true);
    return Promise.resolve(active);
  }, frame: () => image(null) });
  await ui.elements.startCam.listeners.click();
  assert.equal(attempts, 2); assert.equal(ui.elements.startCam.dataset.state, 'on');
});

test('camera errors explain the cause without retrying permission denial', async () => {
  let attempts = 0;
  const ui = setup({ getUserMedia: () => { attempts++; return Promise.reject(Object.assign(new Error('denied'), { name: 'NotAllowedError' })); }, frame: () => image(null) });
  await ui.elements.startCam.listeners.click();
  assert.equal(attempts, 1); assert.match(ui.elements.cameraHelp.textContent, /permission was denied/);
  assert.equal(ui.elements.cameraHelp.hidden, false);
});

test('busy camera gives specific help', async () => {
  const ui = setup({ getUserMedia: () => Promise.reject(Object.assign(new Error('busy'), { name: 'NotReadableError' })), frame: () => image(null) });
  await ui.elements.startCam.listeners.click();
  assert.match(ui.elements.cameraHelp.textContent, /other apps or tabs/);
  assert.match(ui.elements.cameraHelp.textContent, /NotReadableError/);
});

function renderer(reduced = false) {
  let now = 0, nextFrame;
  const gl = new Proxy({}, { get(target, key) {
    if (typeof key === 'string' && /^[A-Z_0-9]+$/.test(key)) return 1;
    if (key === 'getShaderParameter' || key === 'getProgramParameter') return () => true;
    if (key === 'getAttribLocation') return () => 0;
    return () => ({});
  } });
  const events = {};
  const canvas = { clientWidth: 400, clientHeight: 400, getContext: () => gl, addEventListener(name, fn) { events[name] = fn; }, setPointerCapture() {} };
  const window = { matchMedia: () => ({ matches: reduced }), devicePixelRatio: 1 };
  const context = { window, document: { documentElement: { getAttribute: () => 'dark' } }, performance: { now: () => now }, requestAnimationFrame: fn => { nextFrame = fn; return 1; }, cancelAnimationFrame() {} };
  vm.runInNewContext(glCode, context);
  const tree = window.GL3D.createTree(canvas, { autoRotate: true, autoRotateSpeed: .1 });
  return { tree, events, frame(time) { now = time; nextFrame(time); }, time(time) { now = time; } };
}

test('idle 3D tree spins, pauses for gestures, and resumes after a delay', () => {
  const view = renderer();
  const initial = view.tree.camera().yaw;
  view.frame(2300); assert.ok(view.tree.camera().yaw > initial);
  view.time(2400); view.tree.setGestureActive(true);
  const paused = view.tree.camera().yaw; view.frame(5000);
  assert.equal(view.tree.camera().yaw, paused);
  view.time(5100); view.tree.setGestureActive(false);
  view.frame(7000); assert.equal(view.tree.camera().yaw, paused);
  view.frame(7400); assert.ok(view.tree.camera().yaw > paused);
  view.time(7500); view.tree.orbit(.2, 0);
  const manual = view.tree.camera().yaw; view.frame(8000); assert.equal(view.tree.camera().yaw, manual);
});

test('idle spinning respects reduced motion', () => {
  const view = renderer(true); const initial = view.tree.camera().yaw;
  view.frame(3000); view.frame(5000);
  assert.equal(view.tree.camera().yaw, initial);
});


test('one finger rotates and a two-finger pinch zooms without a jump', () => {
  const view = renderer();
  const event = (pointerId, x, y) => ({ pointerId, pointerType: 'touch', button: 0, clientX: x, clientY: y });
  view.events.pointerdown(event(1, 100, 100));
  view.events.pointermove(event(1, 120, 100));
  const beforePinch = view.tree.camera();
  assert.ok(beforePinch.yaw > .5);
  view.events.pointerdown(event(2, 180, 100));
  view.events.pointermove(event(2, 210, 100));
  assert.ok(view.tree.camera().dist < beforePinch.dist);
  assert.equal(view.tree.camera().yaw, beforePinch.yaw);
  view.events.pointerup(event(2, 210, 100));
  view.events.pointermove(event(1, 121, 100));
  assert.ok(view.tree.camera().yaw - beforePinch.yaw < .02);
  view.events.pointercancel(event(1, 121, 100));
  const stopped = view.tree.camera().yaw;
  view.events.pointermove(event(1, 200, 100));
  assert.equal(view.tree.camera().yaw, stopped);
});


test('stationary tracked hand does not indefinitely suppress idle spin', async () => {
  const opts = { tracking: true, stream: stream(), gestureType: 'palm', frame: () => image(null) };
  const ui = setup(opts); await ui.elements.startCam.listeners.click();
  const hand = Array.from({ length: 21 }, () => ({ x: .5, y: .5 }));
  ui.time(100); ui.result(hand); assert.equal(ui.tree.gestureActive, false);
  ui.time(4000); ui.result(hand); assert.equal(ui.tree.gestureActive, false);
  hand[9] = { x: .35, y: .5 }; ui.result(hand); assert.ok(ui.tree.moves.length > 0);
  opts.gestureType = 'thumbs-up'; ui.time(5000); ui.result(hand); assert.equal(ui.tree.gestureActive, true);
  ui.time(6001); ui.result(hand); assert.equal(ui.tree.resets, 1); assert.equal(ui.tree.gestureActive, false);
  ui.time(9000); ui.result(hand); assert.equal(ui.tree.resets, 1); assert.equal(ui.tree.gestureActive, false);
  ui.result(null); assert.equal(ui.tree.gestureActive, false);
});
