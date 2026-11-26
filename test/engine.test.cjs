const { test } = require("node:test");
const assert = require("node:assert/strict");
const Q = require("../engine.js");

test("compact scores preserve every cell, tempo and instrument", () => {
  for (let i = 0; i < Q.PRESETS.length; i++) {
    const p = Q.preset(i);
    assert.deepEqual(Q.decode(Q.encode(p)), p);
    assert.equal(p.rows[0] & 1, Number(Q.PRESETS[i].rows[0][0]));
  }
  for (const bpm of [50, 180]) {
    const s = { bpm, voice: 2, rows: Array(Q.ROWS).fill(65535) };
    assert.deepEqual(Q.decode(Q.encode(s)), s);
  }
});

test("malformed links never create invalid note or tempo values", () => {
  const valid = Q.encode(Q.preset(0));
  for (const bad of [null, "", valid.slice(1), valid + "0", valid.replace("104", "181"), valid.replace(".0.", ".9."), valid.replace("104", "49")]) {
    assert.equal(Q.decode(bad), null);
  }
});

test("rendered stereo loops fit exactly sixteen eighth notes and the PCM header", () => {
  for (let i = 0; i < Q.PRESETS.length; i++) {
    const s = Q.preset(i);
    const audio = Q.render(s, 11025);
    const frames = Math.round(16 * 30 / s.bpm * 11025);
    assert.equal(audio.left.length, frames);
    assert.equal(audio.right.length, frames);
    assert.ok(audio.left.some(x => Math.abs(x) > 0.2));
    assert.ok(audio.left.every(x => Number.isFinite(x) && Math.abs(x) <= 1));
    assert.ok(audio.left.some((x, frame) => x !== audio.right[frame]));
    const buffer = Buffer.from(Q.wav(audio));
    assert.equal(buffer.toString("ascii", 0, 4), "RIFF");
    assert.equal(buffer.toString("ascii", 8, 12), "WAVE");
    assert.equal(buffer.length, 44 + frames * 4);
    assert.equal(buffer.readUInt32LE(4), buffer.length - 8);
    assert.equal(buffer.readUInt16LE(22), 2);
    assert.equal(buffer.readUInt32LE(24), 11025);
    assert.equal(buffer.readUInt16LE(34), 16);
    assert.equal(buffer.readUInt32LE(40), frames * 4);
  }
});

test("empty scores are silent and end-of-loop stitches carry their decay into the next bar", () => {
  const s = { bpm: 120, voice: 1, rows: Array(Q.ROWS).fill(0) };
  assert.ok(Q.render(s, 8000).left.every(x => x === 0));
  s.rows[0] = 1 << 15;
  assert.ok(Q.render(s, 8000).left.slice(0, 500).some(x => Math.abs(x) > 0.025));
});
