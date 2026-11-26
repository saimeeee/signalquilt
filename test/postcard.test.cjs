const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFile } = require("node:fs/promises");
const path = require("node:path");
globalThis.Quilt = require("../engine.js");
require("../postcard.js");

const samples = path.join(__dirname, "..", "docs", "postcards");

test("every published postcard restores the preset advertised on its cover", async () => {
  for (const [i, preset] of Quilt.PRESETS.entries()) {
    const slug = preset.name.toLowerCase().replaceAll(" ", "-");
    const contents = await readFile(path.join(samples, slug + ".png"));
    assert.equal(contents.readUInt32BE(16), 1200);
    assert.equal(contents.readUInt32BE(20), 1200);
    assert.deepEqual(await QuiltPostcard.read(new Blob([contents])), Quilt.preset(i));
  }
});

test("a damaged or missing postcard score produces a readable import error", async () => {
  const image = await readFile(path.join(samples, "sunroom.png"));
  const offset = image.indexOf(Buffer.from(Quilt.encode(Quilt.preset(0))));
  assert.ok(offset > 0);
  image[offset + 3] ^= 1;
  await assert.rejects(QuiltPostcard.read(new Blob([image])), /original Signal Quilt PNG/);
  await assert.rejects(QuiltPostcard.read(new Blob(["not an image"])), /original Signal Quilt PNG/);
});
