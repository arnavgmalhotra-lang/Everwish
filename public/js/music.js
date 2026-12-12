/* Deco My Tree — soft Christmas ambience.
 *
 * Why generated instead of an mp3:
 *   · no audio file to host, no bandwidth, no licensing — stays free (₹0)
 *   · no network request, so it works offline and in the preview sandbox
 *   · loops forever without a seam, and never gets "stuck" like a looping file
 *
 * It's a slow celesta-style motif (original melody, not a copyrighted carol)
 * over a warm pad, played through a gentle lowpass so it sits *under* the page.
 * Nothing starts until the visitor presses the ♪ button — browsers require a
 * user gesture before audio may play, and nobody wants surprise sound.
 */
(function () {
  'use strict';

  const KEY = 'deco:music';
  const TARGET_VOL = 0.16;          // deliberately quiet — background only

  let ctx = null, master = null, timer = null;
  let playing = false;
  let btn = null;

  /* A original 8-bar phrase in F major — bright, wintry, unresolved at the end
     so the loop feels like it keeps going rather than restarting. */
  const MELODY = [
    // [semitone offset from F4, beats]
    [0, 1], [4, 1], [7, 1.5], [9, .5], [7, 1], [4, 1],
    [5, 1], [9, 1], [12, 1.5], [11, .5], [9, 1], [7, 1],
    [7, 1], [11, 1], [14, 1.5], [12, .5], [11, 1], [9, 1],
    [5, 1], [9, 1], [12, 2], [7, 2]
  ];
  const BPM = 66;
  const BEAT = 60 / BPM;

  // warm sustained pad — root, fifth, octave, held for the whole phrase
  const PAD = [0, 7, 12, 16];

  function midiToHz(semiFromF4) {
    // F4 = MIDI 65 = 349.23 Hz
    return 349.23 * Math.pow(2, semiFromF4 / 12);
  }

  function buildGraph() {
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC();

    master = ctx.createGain();
    master.gain.value = 0;

    // gentle lowpass keeps it soft and non-fatiguing on cheap phone speakers
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2600;
    lp.Q.value = 0.4;

    // a touch of room, made with a short convolver fed by noise
    const len = Math.floor(ctx.sampleRate * 1.8);
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      for (let i = 0; i < len; i++) {
        d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6) * 0.5;
      }
    }
    const verb = ctx.createConvolver();
    verb.buffer = ir;
    const verbGain = ctx.createGain();
    verbGain.gain.value = 0.32;

    master.connect(lp);
    lp.connect(ctx.destination);
    lp.connect(verb);
    verb.connect(verbGain);
    verbGain.connect(ctx.destination);
  }

  /* one celesta-ish note: sine + soft triangle partial, fast attack, long tail */
  function note(freq, when, dur, gain) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(gain, when + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);

    const o1 = ctx.createOscillator();
    o1.type = 'sine';
    o1.frequency.value = freq;

    const o2 = ctx.createOscillator();
    o2.type = 'triangle';
    o2.frequency.value = freq * 2.002;      // slight detune = shimmer
    const g2 = ctx.createGain();
    g2.gain.value = 0.16;

    o1.connect(g); o2.connect(g2); g2.connect(g);
    g.connect(master);

    o1.start(when); o2.start(when);
    o1.stop(when + dur + 0.05); o2.stop(when + dur + 0.05);
  }

  /* pad: two detuned saws through a slow swell, held for the phrase */
  function pad(startAt, beatsHeld) {
    const dur = beatsHeld * BEAT;
    PAD.forEach((semi, i) => {
      const f = midiToHz(semi) / 2;         // an octave down — it's the bed
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f;

      const g = ctx.createGain();
      g.gain.setValueAtTime(0, startAt);
      g.gain.linearRampToValueAtTime(0.028 / (i + 1), startAt + dur * 0.35);
      g.gain.linearRampToValueAtTime(0, startAt + dur);

      const filt = ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.value = 700 + i * 90;

      o.connect(filt); filt.connect(g); g.connect(master);
      o.start(startAt); o.stop(startAt + dur + 0.1);
    });
  }

  function schedulePhrase() {
    if (!playing) return;
    const t0 = ctx.currentTime + 0.08;
    let beat = 0;
    let totalBeats = 0;
    MELODY.forEach(([semi, len]) => { totalBeats += len; });

    pad(t0, totalBeats);

    MELODY.forEach(([semi, len]) => {
      const when = t0 + beat * BEAT;
      const dur = Math.max(0.9, len * BEAT * 1.7);
      note(midiToHz(semi), when, dur, 0.115);
      // soft inner voice an octave below on longer notes — fills it out
      if (len >= 1) note(midiToHz(semi) / 2, when, dur * 0.85, 0.05);
      beat += len;
    });

    const phraseMs = totalBeats * BEAT * 1000;
    // slight gap between phrases = breathing room
    timer = setTimeout(schedulePhrase, phraseMs + 900);
  }

  function fadeTo(target, seconds) {
    const now = ctx.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(master.gain.value, now);
    master.gain.linearRampToValueAtTime(target, now + seconds);
  }

  function startGenerated() {
    if (!ctx) buildGraph();
    if (ctx.state === 'suspended') ctx.resume();
    playing = true;
    fadeTo(TARGET_VOL, 2.2);
    schedulePhrase();
    paint(true);
    try { localStorage.setItem(KEY, 'on'); } catch (e) {}
  }

  function stopGenerated() {
    playing = false;
    clearTimeout(timer);
    timer = null;
    if (ctx) fadeTo(0, 0.8);
    paint(false);
    try { localStorage.setItem(KEY, 'off'); } catch (e) {}
  }

  // Fetch the current site-wide setting once per page. The MP3 is only fetched
  // when a visitor chooses to play it, never automatically on page load.
  let audio = null;
  let startRequest = 0;
  const musicConfig = fetch('/api/music', { cache: 'no-store' })
    .then(r => { if (!r.ok) throw new Error('Music settings unavailable'); return r.json(); });
  // Attach a handler immediately so a network failure never becomes unhandled.
  musicConfig.catch(() => {});

  async function start() {
    const request = ++startRequest;
    let config;
    try { config = await musicConfig; }
    catch (e) { console.error('Could not load music settings', e); return; }
    if (request !== startRequest) return;
    if (!config.custom) { startGenerated(); return; }
    if (!audio) {
      audio = new Audio('/api/music/audio?v=' + encodeURIComponent(config.version));
      audio.addEventListener('ended', () => { playing = false; paint(false); });
    }
    audio.volume = config.volume;
    audio.loop = config.loop;
    try {
      await audio.play();
      if (request !== startRequest) { audio.pause(); return; }
      playing = true; paint(true);
      try { localStorage.setItem(KEY, 'on'); } catch (e) {}
    } catch (e) { console.error('Could not play background music', e); paint(false); }
  }
  function stop() {
    ++startRequest;
    if (audio) { audio.pause(); playing = false; paint(false); try { localStorage.setItem(KEY, 'off'); } catch (e) {} }
    else stopGenerated();
  }
  function toggle() { playing ? stop() : start(); }

  /* ───────────────────────────── the button ───────────────────────────── */

  const ICON_ON = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V5l10-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="16" cy="16" r="3"/><path d="M2 8c1.2-1.2 2.4-1.2 3.6 0"/></svg>';
  const ICON_OFF = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V5l10-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="16" cy="16" r="3"/><path d="M3 3l18 18"/></svg>';

  function paint(on) {
    if (typeof on !== 'boolean') on = playing;
    if (!btn) return;
    btn.innerHTML = on ? ICON_ON : ICON_OFF;
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    btn.setAttribute('aria-label', on ? 'Turn background music off' : 'Turn background music on');
    btn.title = on ? 'Music on' : 'Play soft music';
    btn.classList.toggle('music-on', on);
  }

  function mountButton() {
    const bar = document.querySelector('.topbar');
    if (!bar) return;
    // Pages that hide the site header (the wizard) draw their own control and
    // call DMMusic.toggle() directly — don't add an invisible duplicate here.
    if (getComputedStyle(bar).display === 'none') {
      const stale = document.getElementById('musicToggle');
      if (stale) stale.remove();
      return;
    }

    // The header can be rebuilt more than once (chrome.mount runs again after
    // a soft nav). Reuse our own button if it survived; otherwise drop any
    // stale copy first so we never end up with two.
    let existing = document.getElementById('musicToggle');
    if (existing && existing.isConnected) {
      btn = existing;
      paint(playing);
      return;
    }
    document.querySelectorAll('#musicToggle').forEach(n => n.remove());

    btn = document.createElement('button');
    btn.id = 'musicToggle';
    btn.className = 'icon-btn music-btn';
    btn.type = 'button';
    btn.addEventListener('click', toggle);
    const themeBtn = bar.querySelector('#themeBtn, [data-theme-toggle], .theme-btn');
    if (themeBtn && themeBtn.parentElement) themeBtn.parentElement.insertBefore(btn, themeBtn);
    else bar.appendChild(btn);
    paint(playing);   // keep the state through a header re-render
  }

  function mount() { mountButton(); }
  window.DMMusic = { toggle, start, stop, isPlaying: () => playing, mount };

  // The header may already exist (chrome mounted first) or still be building.
  if (document.querySelector('.topbar')) mount();
  else if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();
  // and once more after layout settles, in case the header was re-rendered
  setTimeout(mount, 60);

  // Pause when the tab is hidden so nothing plays in the background.
  document.addEventListener('visibilitychange', () => {
    if (!playing) return;
    if (audio) {
      if (document.hidden) audio.pause();
      else audio.play().catch(() => { playing = false; paint(false); });
    } else if (ctx) {
      if (document.hidden) ctx.suspend(); else ctx.resume();
    }
  });
})();
