# Signal Quilt

Draw a quilt. Play it as music. Send someone the PNG and they can open your tune.

[Play in your browser](https://saimeeee.github.io/signalquilt/) · [Download the single-file studio](https://github.com/saimeeee/signalquilt/releases/latest/download/signalquilt.html) · [简体中文](README.zh-CN.md)

[![Signal Quilt studio with a colorful sixteen-step pattern, a pattern library, and audio controls](docs/preview.png)](https://saimeeee.github.io/signalquilt/)

## Make your first quilt

1. Press **Play loop** and listen to **Sunroom**. Click a dark square to stitch in a note. Drag from a lit square to erase a line.
2. Change the tempo or try **Glass** for a bell-like tone. The playhead keeps its place while you edit.
3. Choose **Save artwork** to download a 1200 × 1200 album sleeve. Send the original PNG to a friend. They can drag it onto the studio or use **Open artwork** to recover every stitch, the tempo, and the synth tone.

**Share pattern** copies the entire score into a short URL fragment. **Export WAV** downloads two bars of stereo, 16-bit PCM audio at 44.1 kHz. The synth wraps note tails across the loop boundary, so you can repeat the file in a DAW.

Each column is an eighth note. The eight rows use notes from the C major pentatonic scale. Choose from three starting patterns and three synthesized voices. On a phone, switch between steps 1–8 and 9–16 to give your fingers room to draw.

## Play a postcard

Click a sleeve to open its score. You can also save its original image and drop it into the studio.

<p>
  <a href="https://saimeeee.github.io/signalquilt/#q1.104.0.81814242242418181101222254540101"><img src="docs/postcards/sunroom.png" width="32%" alt="Play Sunroom, a 104 BPM linen patchwork"></a>
  <a href="https://saimeeee.github.io/signalquilt/#q1.82.1.00802008082082021090050540400101"><img src="docs/postcards/night-ferry.png" width="32%" alt="Play Night ferry, an 82 BPM glass melody"></a>
  <a href="https://saimeeee.github.io/signalquilt/#q1.126.2.88084404222211118888444422221111"><img src="docs/postcards/switchback.png" width="32%" alt="Play Switchback, a 126 BPM reed pattern"></a>
</p>

## Play offline

Open the [single-file studio](https://github.com/saimeeee/signalquilt/releases/latest/download/signalquilt.html) in a modern browser. You can also clone or download this repository and open `index.html` directly. The hosted studio caches its files after the first successful visit. Your last quilt is kept in local browser storage when available.

The postcard carries its score in a PNG text chunk. Send the original file to preserve it. Services that compress images, screenshots, and image editors can remove that chunk. A pattern link works as a fallback.

## Keyboard controls

| Action | Control |
| --- | --- |
| Move through the quilt | Focus the grid, then use the arrow keys |
| Toggle the focused stitch | Enter or Space |
| Undo a stroke, clear, preset, or imported artwork | Ctrl/Command + Z, or **Undo** |
| Start or stop playback | Focus **Play loop**, or press Space outside a control |
| Close a dialog | Escape |

## Development

The studio uses vanilla JavaScript, CSS, Web Audio, and the Canvas API. The browser synthesizes every sample locally. The source tree works directly without a build step.

```sh
# Test score encoding, synthesis, and WAV export with Node.js 18+.
node --test test/engine.test.cjs test/postcard.test.cjs

# Build a self-contained HTML release.
node tools/build-portable.mjs signalquilt.html
```

For optional end-to-end checks, make Playwright available to Node and run `node test/browser.cjs`. Set `CHROME_PATH` to use an installed Chromium executable. Append `--preview` to refresh the README screenshot.

Audio synthesis and the compact score format live in `engine.js`. The interactive sequencer lives in `studio.js`, and `postcard.js` handles the playable artwork.

## License

[MIT](LICENSE)
