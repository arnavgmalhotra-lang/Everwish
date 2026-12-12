/* Deco My Tree — hand-gesture tree.
 *
 * Performance design (this is the part that was lagging before):
 *  · Camera frames are analysed on a tiny 40x28 buffer, not the full frame.
 *  · `getImageData` is called once per frame on that tiny buffer, and the
 *    whole frame-difference loop is a single pass over ~1,120 RGBA pixels
 *    instead of 2,604 — and it runs at a fixed 30 fps cap, not the display
 *    refresh rate, so a 120 Hz phone doesn't do 4x the work.
 *  · Motion drives `tree.orbit()` directly. The old code dispatched 6 fake
 *    PointerEvents per frame to simulate a drag, which forced layout and
 *    pointer-capture work 180 times a second.
 *  · Everything is smoothed with an exponential filter so the tree glides
 *    instead of snapping, and a small dead-zone ignores camera noise.
 *  · Frames never leave the device. No model downloads, no network calls.
 */
(function () {
  'use strict';
  const { toast } = window.DM;
  DMChrome.mount({ active: 'gesture' });
  document.querySelectorAll('[data-icon]').forEach(el => { el.innerHTML = DM.icon(el.dataset.icon); });

  const canvas = document.getElementById('gestureCanvas');
  const statusEl = document.getElementById('gestureStatus');
  const ornCountEl = document.getElementById('ornCount');
  const hintEl = document.getElementById('gestureHint');
  const video = document.getElementById('camVideo');
  const stage = document.getElementById('gestureStage');
  const handDot = document.getElementById('handDot');
  const levelBar = document.getElementById('motionLevel');

  const ids = DecoArt.ornamentIds;
  const wishes = [];

  const stageH = DM.fitStage(canvas, { max: 520, pad: 280, min: 300 });
  stage.style.height = stageH + 'px';
  stage.style.aspectRatio = 'auto';

  const tree = GL3D.createTree(canvas, {
    style: 'midnight', topper: 'northstar', wishes,
    dist: 8.6, interactive: true, autoRotate: false
  });

  function refresh() {
    tree.setWishes(wishes);
    ornCountEl.textContent = wishes.length + ' ' + (wishes.length === 1 ? 'ornament' : 'ornaments');
  }

  function hangNext() {
    if (wishes.length >= 20) return toast('That’s a full tree — 20 ornaments!');
    wishes.push({ id: 'g' + wishes.length, ornament: ids[wishes.length % ids.length] });
    refresh();
    toast('Ornament hung ✨');
  }

  document.getElementById('hangNext').addEventListener('click', hangNext);
  document.getElementById('shakeTree').addEventListener('click', () => {
    tree.orbit(0.55, 0);
    canvas.animate(
      [{ transform: 'rotate(0)' }, { transform: 'rotate(-1.2deg)' }, { transform: 'rotate(1.2deg)' }, { transform: 'rotate(0)' }],
      { duration: 520, easing: 'ease-in-out' }
    );
    toast('🧦 A shimmy!');
  });

  /* ────────────────────────── gesture engine ────────────────────────── */

  // 40x28 = 1,120 pixels. Small enough that the whole analysis costs <1 ms.
  const PW = 40, PH = 28;
  const proc = document.createElement('canvas');
  proc.width = PW; proc.height = PH;
  const pctx = proc.getContext('2d', { willReadFrequently: true, alpha: false });

  const FPS_CAP = 30;              // analyse at most 30 frames/second
  const FRAME_MS = 1000 / FPS_CAP;
  const DEAD_ZONE = 0.12;           // pixels of centroid movement to ignore
  const SMOOTH = 0.45;             // 0..1 — lower = smoother/slower
  const ORBIT_GAIN = 0.065;        // centroid px → radians
  const MOTION_GATE = 22;          // changed pixels needed to count as "motion"

  let stream = null, raf = 0, prev = null, lastAnalysed = 0;
  let smoothX = null;              // exponentially smoothed centroid
  let motionLevel = 0;             // 0..1 for the level meter
  let lastWave = 0;                // debounce for the "wave" toast
  let cameraRequest = 0;
  let armed = false;               // true once we've seen enough motion

  function analyse(now) {
    if (now - lastAnalysed < FRAME_MS) return;
    lastAnalysed = now;
    if (!video.videoWidth || video.readyState < 2) return;

    // one tiny downscale per frame — the browser does this on the GPU
    pctx.drawImage(video, 0, 0, PW, PH);
    const cur = pctx.getImageData(0, 0, PW, PH).data;

    if (!prev) { prev = cur; return; }

    let sx = 0, sy = 0, n = 0;
    // single pass, no function calls inside the loop
    for (let i = 0, px = 0; i < cur.length; i += 4) {
      const d = Math.abs(cur[i] - prev[i]) + Math.abs(cur[i + 1] - prev[i + 1]) + Math.abs(cur[i + 2] - prev[i + 2]);
      if (d > 54) {
        const x = px % PW;
        sx += x;
        sy += (px / PW) | 0;
        n++;
      }
      px++;
    }
    prev = cur;

    const ratio = n / (PW * PH);
    // smooth the level meter so it doesn't flicker
    motionLevel += (Math.min(1, ratio * 9) - motionLevel) * 0.25;
    if (levelBar) levelBar.style.transform = 'scaleX(' + motionLevel.toFixed(3) + ')';

    if (n < MOTION_GATE || ratio > 0.65) {
      armed = false; smoothX = null;
      if (handDot) handDot.style.opacity = '0';
      return;
    }

    const cx = sx / n;
    const cy = sy / n;

    if (smoothX === null) { smoothX = cx; }
    const delta = cx - smoothX;
    smoothX += delta * SMOOTH;

    // move the little hand indicator on screen
    if (handDot) {
      handDot.style.opacity = '1';
      handDot.style.left = ((1 - cx / (PW - 1)) * 100).toFixed(2) + '%';
      handDot.style.top = (cy / (PH - 1) * 100).toFixed(2) + '%';
    }

    if (Math.abs(delta) < DEAD_ZONE) return;

    // direct camera nudge — no synthetic events
    // The front-camera preview is mirrored; match the direction the user sees.
    tree.orbit(-Math.max(-3, Math.min(3, delta)) * ORBIT_GAIN, 0);

    // gentle vertical tilt keeps it feeling alive
    tree.orbit(0, ((PH / 2 - cy) / PH) * 0.004);

    if (hintEl) {
      hintEl.textContent = delta < 0 ? '👋 motion right → tree spins right' : '👋 motion left → tree spins left';
    }

    // first big wave of the session gets a one-time confirmation
    if (!armed && now - lastWave > 6000 && n > MOTION_GATE * 2.2) {
      armed = true; lastWave = now;
      toast('Motion detected — keep waving 🎄');
    }
  }

  function loop(now) {
    raf = requestAnimationFrame(loop);
    analyse(now);
  }

  /* ────────────────────────── camera controls ────────────────────────── */

  const startBtn = document.getElementById('startCam');
  const cameraHelp = document.getElementById('cameraHelp');

  function stopCamera() {
    ++cameraRequest;
    if (stream) stream.getTracks().forEach(t => t.stop());
    stream = null;
    cancelAnimationFrame(raf); raf = 0;
    prev = null; smoothX = null; motionLevel = 0;
    if (handDot) handDot.style.opacity = '0';
    if (levelBar) levelBar.style.transform = 'scaleX(0)';
    video.pause();
    video.srcObject = null;
    video.hidden = true;
    state('off');
    statusEl.textContent = 'Camera off — demo mode';
  }

  function state(s) {
    if (startBtn) {
      startBtn.dataset.state = s;
      startBtn.textContent =
        s === 'on' ? 'Stop camera' :
        s === 'starting' ? 'Starting…' :
        'Start hand control';
      startBtn.disabled = s === 'starting';
    }
  }

  startBtn.addEventListener('click', async () => {
    if (stream) { stopCamera(); toast('Camera off'); return; }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      statusEl.textContent = 'Camera unavailable';
      cameraHelp.textContent = 'Camera access requires HTTPS and a supported browser. Open this page directly in Chrome, Safari, or Firefox.';
      cameraHelp.hidden = false;
      toast('Camera needs a secure connection and a supported browser.');
      return;
    }
    cameraHelp.hidden = true;
    const request = ++cameraRequest;
    const constraints = { video: { width: { ideal: 320 }, height: { ideal: 240 }, frameRate: { ideal: 24, max: 30 }, facingMode: 'user' }, audio: false };
    state('starting');
    statusEl.textContent = 'Starting camera…';
    let acquired = null;
    let phase = 'camera';
    try {
      try {
        acquired = await navigator.mediaDevices.getUserMedia(constraints);
      } catch (err) {
        // Some cameras reject even ideal settings. Retry using browser defaults.
        if (!err || !['OverconstrainedError', 'ConstraintNotSatisfiedError', 'NotFoundError'].includes(err.name) || request !== cameraRequest || document.hidden) throw err;
        acquired = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      }
      if (request !== cameraRequest || document.hidden) {
        acquired.getTracks().forEach(t => t.stop());
        if (request === cameraRequest) stopCamera();
        return;
      }
      stream = acquired;
      video.srcObject = stream;
      video.hidden = false;
      phase = 'preview';
      await video.play();
      if (request !== cameraRequest) return;
      const track = stream.getVideoTracks()[0];
      if (track) track.addEventListener('ended', () => {
        if (stream === acquired) {
          stopCamera();
          statusEl.textContent = 'Camera disconnected — start again';
        }
      }, { once: true });
      statusEl.textContent = 'Live — wave in front of the camera';
      state('on');
      prev = null; smoothX = null; lastAnalysed = 0;
      raf = requestAnimationFrame(loop);
      toast('Camera on — wave and watch 🎄');
    } catch (err) {
      if (request !== cameraRequest) return;
      stopCamera();
      const name = (err && err.name) || 'UnknownError';
      let message;
      if (phase === 'preview') {
        message = 'Camera opened but the preview could not play. Reload this page and try again.';
      } else if (name === 'NotAllowedError' || name === 'SecurityError' || name === 'PermissionDeniedError') {
        message = 'Camera permission was denied. Allow camera access in the browser site settings and your device privacy settings, then try again.';
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        message = 'No camera was found. Check that your camera is connected and available to your browser.';
      } else if (name === 'NotReadableError' || name === 'TrackStartError' || name === 'AbortError') {
        message = 'The camera could not be opened. Close other apps or tabs using it, check device privacy settings, then try again.';
      } else if (name === 'OverconstrainedError' || name === 'ConstraintNotSatisfiedError') {
        message = 'This camera does not support the requested video settings. Try another camera or browser.';
      } else {
        message = 'The browser could not start the camera. Check camera permissions, close other camera apps, and try again.';
      }
      statusEl.textContent = 'Camera unavailable';
      cameraHelp.textContent = message + ' (Browser error: ' + name + ')';
      cameraHelp.hidden = false;
      toast('Camera could not start — see the help below the button.');
    }
  });

  // release the camera when the user leaves the page (was leaking before)
  window.addEventListener('pagehide', stopCamera);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && (stream || startBtn.dataset.state === 'starting')) { stopCamera(); toast('Camera paused'); }
  });

  refresh();
  state('off');
  if (tree.fallback) {
    startBtn.disabled = true;
    startBtn.textContent = '3D not supported';
    statusEl.textContent = '3D unavailable — showing a 2D tree';
    hintEl.textContent = 'Try another browser or enable WebGL for 3D';
  }
})();
