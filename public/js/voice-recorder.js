/* Optional in-browser voice recorder. No microphone access until the visitor
   clicks Record; the resulting blob is not uploaded until they click Save. */
(function (root) {
  'use strict';
  function attach(options) {
    const { start, stop, status, onClip, onBusy } = options;
    const nav = options.navigator || root.navigator;
    const Recorder = options.MediaRecorder || root.MediaRecorder;
    const MAX_BYTES = 2 * 1024 * 1024;
    let closed = false, pending = false, stream = null, recorder = null, timer = null, chunks = [], bytes = 0, tooLarge = false;
    const setBusy = value => { if (onBusy) onBusy(value); };
    const release = () => { if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; };
    function finish() {
      if (timer) clearTimeout(timer); timer = null;
      if (recorder && recorder.state !== 'inactive') recorder.stop();
      release();
      if (!closed) { start.disabled = true; stop.disabled = true; status.textContent = 'Finishing recording…'; }
    }
    start.addEventListener('click', async () => {
      if (closed || pending || (recorder && recorder.state !== 'inactive')) return;
      if (!Recorder || !nav || !nav.mediaDevices || !nav.mediaDevices.getUserMedia) {
        status.textContent = 'Recording is unavailable in this browser. You can upload an audio file instead.'; return;
      }
      if (options.onStart) options.onStart();
      pending = true; setBusy(true); start.disabled = true;
      status.textContent = 'Waiting for microphone permission…';
      try {
        const acquired = await nav.mediaDevices.getUserMedia({ audio: true, video: false });
        if (closed) { acquired.getTracks().forEach(t => t.stop()); return; }
        stream = acquired; chunks = []; bytes = 0; tooLarge = false;
        const formats = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4'];
        const mimeType = typeof Recorder.isTypeSupported === 'function' ? formats.find(type => Recorder.isTypeSupported(type)) : null;
        recorder = mimeType ? new Recorder(stream, { mimeType }) : new Recorder(stream);
        recorder.ondataavailable = event => {
          if (!event.data || !event.data.size || closed) return;
          bytes += event.data.size;
          if (bytes > MAX_BYTES) { tooLarge = true; chunks = []; finish(); return; }
          chunks.push(event.data);
        };
        recorder.onerror = () => { tooLarge = true; if (!closed) status.textContent = 'Recording failed. Try uploading an audio file instead.'; finish(); };
        recorder.onstop = () => {
          release(); if (closed) return;
          start.disabled = false; stop.disabled = true; setBusy(false);
          if (tooLarge) { status.textContent = 'Recording failed or exceeded 2 MB. Try a shorter clip.'; return; }
          const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
          if (!blob.size) { status.textContent = 'No audio was captured. Try again.'; return; }
          onClip(blob);
          status.textContent = 'Recording ready. Preview it below, then choose Save voice wish.';
        };
        recorder.start(1000);
        stop.disabled = false;
        status.textContent = 'Recording… up to 30 seconds. Press Stop when finished.';
        timer = setTimeout(finish, 30000);
      } catch (err) {
        release();
        if (!closed) { start.disabled = false; stop.disabled = true; setBusy(false); status.textContent = 'Microphone unavailable or blocked. Check permissions or upload an audio file.'; }
      } finally { pending = false; }
    });
    stop.addEventListener('click', finish);
    return {
      destroy() { closed = true; if (timer) clearTimeout(timer); timer = null; if (recorder && recorder.state !== 'inactive') { try { recorder.stop(); } catch (e) {} } release(); }
    };
  }
  const api = { attach };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.VoiceRecorder = api;
})(typeof window !== 'undefined' ? window : globalThis);
