/* Deco My Tree — AI Gesture Tree (on-device hand gestures, WebGL tree) */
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
    if (!tree.fallback) tree.setWishes(wishes);
    ornCountEl.textContent = `${wishes.length} ${wishes.length === 1 ? 'ornament' : 'ornaments'}`;
  }

  function hangNext() {
    if (wishes.length >= 20) return toast('That\’s a full tree — 20 ornaments!');
    wishes.push({ id: 'g' + wishes.length, ornament: ids[wishes.length % ids.length] });
    refresh();
    toast('Ornament hung ✨');
  }

  document.getElementById('hangNext').addEventListener('click', hangNext);
  document.getElementById('shakeTree').addEventListener('click', () => {
    // little wiggle: rotate the canvas as a friendly animation
    canvas.animate(
      [{ transform: 'rotate(0)' }, { transform: 'rotate(-1.2deg)' }, { transform: 'rotate(1.2deg)' }, { transform: 'rotate(0)' }],
      { duration: 520, easing: 'ease-in-out' }
    );
    toast('🧦 A shimmy!');
  });

  /* ---------------- camera + on-device gesture "AI" ----------------
     No model downloads: we estimate a moving hand region from frame
     difference energy and map horizontal motion to the tree's spin.
     Frames never leave the device. */
  let stream = null, raf = null, prevFrame = null, lastPos = null;
  const proc = document.createElement('canvas');
  proc.width = 62; proc.height = 42;
  const pctx = proc.getContext('2d', { willReadFrequently: true });

  function centroidDiff() {
    if (!video.videoWidth) return null;
    pctx.drawImage(video, 0, 0, proc.width, proc.height);
    const cur = pctx.getImageData(0, 0, proc.width, proc.height).data;
    if (!prevFrame) { prevFrame = cur; return null; }
    let sx = 0, n = 0;
    for (let i = 0; i < cur.length; i += 4) {
      const d = Math.abs(cur[i] - prevFrame[i]) + Math.abs(cur[i + 1] - prevFrame[i + 1]) + Math.abs(cur[i + 2] - prevFrame[i + 2]);
      if (d > 70) {
        const px = (i / 4) % proc.width;
        sx += px;
        n++;
      }
    }
    prevFrame = cur;
    return n > 18 ? sx / n : null;
  }

  function loop() {
    raf = requestAnimationFrame(loop);
    const cx = centroidDiff();
    if (cx == null) return;
    if (lastPos != null) {
      const dx = cx - lastPos;
      if (Math.abs(dx) > 1.4) {
        treeOrbit(dx);
        hintEl.textContent = dx > 0 ? '👋 wave → spin right' : '👋 wave ← spin left';
      }
    }
    lastPos = cx;
  }

  // small helper: reach into the scene by dispatching wheel-free orbit events
  // (the engine exposes orbit through pointer events; emulate with keyboard-less nudge)
  let nudge = 0;
  function treeOrbit(dx) {
    nudge += dx * 0.02;
    canvas.dispatchEvent(new CustomEvent('gesture-orbit', { detail: dx }));
    // simple direct orbit via simulated pointer drag
    const ev = (type, x) => canvas.dispatchEvent(new PointerEvent(type, {
      bubbles: true, clientX: x, clientY: 10, pointerId: 99, isPrimary: true
    }));
    ev('pointerdown', 100);
    ev('pointermove', 100 + dx * 6);
    ev('pointerup', 100 + dx * 6);
  }

  document.getElementById('startCam').addEventListener('click', async () => {
    if (stream) {
      stream.getTracks().forEach(t => t.stop());
      stream = null; cancelAnimationFrame(raf);
      video.hidden = true;
      statusEl.textContent = 'Camera off — demo mode';
      return;
    }
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { width: 320, height: 240, facingMode: 'user' }, audio: false });
      video.srcObject = stream;
      video.hidden = false;
      statusEl.textContent = 'Live — wave your hand';
      prevFrame = null; lastPos = null;
      loop();
      toast('Camera on — wave and watch 🎄');
    } catch (err) {
      statusEl.textContent = 'Camera unavailable';
      treeOrbit(3);
      toast('No camera access — try the buttons or drag the tree.');
    }
  });

  refresh();
})();
