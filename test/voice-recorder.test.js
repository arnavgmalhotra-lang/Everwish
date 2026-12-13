const test = require('node:test');
const assert = require('node:assert/strict');
const { attach } = require('../public/js/voice-recorder');
function button() { return { disabled: false, addEventListener(_, cb) { this.click = cb; } }; }
test('late microphone permission is released after closing', async () => {
  const start = button(), stop = button(), status = {};
  let resolve, stops = 0;
  const controller = attach({ start, stop, status, onClip: () => assert.fail('closed recorder emitted clip'), MediaRecorder: function(){}, navigator: { mediaDevices: { getUserMedia: () => new Promise(r => resolve = r) } } });
  const pending = start.click(); controller.destroy();
  resolve({ getTracks: () => [{ stop: () => stops++ }] }); await pending;
  assert.equal(stops, 1);
});
test('recording stops tracks and only produces a clip on stop', async () => {
  const start = button(), stop = button(), status = {}; let stops = 0, clip;
  class Recorder {
    constructor() { this.state = 'inactive'; this.mimeType = 'audio/webm'; }
    start() { this.state = 'recording'; }
    stop() { this.state = 'inactive'; this.ondataavailable({ data: new Blob(['voice']) }); this.onstop(); }
  }
  const controller = attach({ start, stop, status, onClip: b => clip = b, MediaRecorder: Recorder, navigator: { mediaDevices: { getUserMedia: async () => ({ getTracks: () => [{ stop: () => stops++ }] }) } } });
  await start.click(); assert.equal(clip, undefined); stop.click();
  assert.equal(stops, 1); assert.equal(clip.size, 5); controller.destroy();
});
