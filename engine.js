/* Shared by the browser and the dependency-free Node tests. */
(function (root) {
  "use strict";
  const ROWS = 8;
  const STEPS = 16;
  const NOTES = ["C5", "A4", "G4", "E4", "D4", "C4", "A3", "G3"];
  const MIDI = [72, 69, 67, 64, 62, 60, 57, 55];
  const VOICES = ["Linen", "Glass", "Reed"];
  const PRESETS = [
    { name: "Sunroom", bpm: 104, voice: 0, rows: ["1000000110000001", "0100001001000010", "0010010000100100", "0001100000011000", "1000000010001000", "0100010001000100", "0010101000101010", "1000000010000000"] },
    { name: "Night ferry", bpm: 82, voice: 1, rows: ["0000000100000000", "0001000000000100", "0000010000010000", "0100000001000001", "0000100100001000", "1010000010100000", "0000001000000010", "1000000010000000"] },
    { name: "Switchback", bpm: 126, voice: 2, rows: ["0001000000010001", "0010000000100010", "0100010001000100", "1000100010001000", "0001000100010001", "0010001000100010", "0100010001000100", "1000100010001000"] }
  ];

  function preset(index) {
    const p = PRESETS[index];
    return { bpm: p.bpm, voice: p.voice, rows: p.rows.map(row => parseInt(row.split("").reverse().join(""), 2)) };
  }

  function encode(s) {
    return ["q1", s.bpm, s.voice, s.rows.map(row => row.toString(16).padStart(4, "0")).join("")].join(".");
  }

  function decode(input) {
    const match = /^q1\.(\d{2,3})\.([0-2])\.([\da-f]{32})$/i.exec(input || "");
    if (!match || +match[1] < 50 || +match[1] > 180) return null;
    return { bpm: +match[1], voice: +match[2], rows: match[3].match(/.{4}/g).map(row => parseInt(row, 16)) };
  }

  function voiceSample(midi, voice, stepSeconds, rate) {
    const frequency = 440 * 2 ** ((midi - 69) / 12);
    const duration = Math.min(1.65, stepSeconds * (voice === 1 ? 4.8 : 2.8));
    const frames = Math.ceil(duration * rate);
    const samples = new Float32Array(frames);
    const tau = 2 * Math.PI;
    for (let frame = 0; frame < frames; frame++) {
      const t = frame / rate;
      const phase = tau * frequency * t;
      const attack = Math.min(1, t / (voice === 2 ? 0.035 : 0.008));
      const envelope = attack * Math.exp(-4.6 * t / duration) * Math.min(1, (duration - t) / 0.02);
      let sound;
      if (voice === 0) {
        sound = Math.sin(phase) + 0.34 * Math.sin(phase * 2) * Math.exp(-12 * t) + 0.1 * Math.sin(phase * 3);
      } else if (voice === 1) {
        sound = Math.sin(phase + 1.6 * Math.exp(-7 * t) * Math.sin(phase * 2.01)) + 0.16 * Math.sin(phase * 3.98);
      } else {
        sound = Math.sin(phase + 0.07 * Math.sin(tau * 4.5 * t)) + 0.29 * Math.sin(phase * 3) + 0.12 * Math.sin(phase * 5);
      }
      samples[frame] = 0.24 * envelope * sound;
    }
    return samples;
  }

  // Wrap note tails at the bar line so the download and the repeating buffer join cleanly.
  function render(s, rate = 44100) {
    const stepSeconds = 30 / s.bpm;
    const frames = Math.round(STEPS * stepSeconds * rate);
    const left = new Float32Array(frames);
    const right = new Float32Array(frames);
    for (let row = 0; row < ROWS; row++) {
      if (!s.rows[row]) continue;
      const tone = voiceSample(MIDI[row], s.voice, stepSeconds, rate);
      const pan = (0.24 + ((row * 3) % ROWS) * 0.07) * Math.PI / 2;
      for (let step = 0; step < STEPS; step++) {
        if (!(s.rows[row] & (1 << step))) continue;
        const start = Math.round(step * frames / STEPS);
        const accent = step % 4 === 0 ? 1 : step % 2 === 0 ? 0.88 : 0.78;
        const gainL = Math.cos(pan) * accent;
        const gainR = Math.sin(pan) * accent;
        for (let i = 0; i < tone.length; i++) {
          const k = (start + i) % frames;
          left[k] += tone[i] * gainL;
          right[k] += tone[i] * gainR;
        }
      }
    }
    for (let i = 0; i < frames; i++) {
      left[i] = Math.tanh(left[i] * 1.5) * 0.92;
      right[i] = Math.tanh(right[i] * 1.5) * 0.92;
    }
    return { left, right, rate };
  }

  function wav({ left, right, rate }) {
    const bytes = new ArrayBuffer(44 + left.length * 4);
    const view = new DataView(bytes);
    const tag = (at, text) => { for (let i = 0; i < text.length; i++) view.setUint8(at+i, text.charCodeAt(i)); };
    tag(0, "RIFF"); view.setUint32(4, bytes.byteLength - 8, true); tag(8, "WAVE");
    tag(12, "fmt "); view.setUint32(16, 16, true); view.setUint16(20, 1, true);
    view.setUint16(22, 2, true); view.setUint32(24, rate, true);
    view.setUint32(28, rate * 4, true); view.setUint16(32, 4, true); view.setUint16(34, 16, true);
    tag(36, "data"); view.setUint32(40, bytes.byteLength - 44, true);
    for (let i = 0; i < left.length; i++) {
      view.setInt16(44 + i * 4, Math.round(left[i] * 32767), true);
      view.setInt16(46 + i * 4, Math.round(right[i] * 32767), true);
    }
    return bytes;
  }

  const api = { ROWS, STEPS, NOTES, VOICES, PRESETS, preset, encode, decode, render, wav };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Quilt = api;
})(globalThis);
