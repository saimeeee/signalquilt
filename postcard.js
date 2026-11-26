/* A playable sleeve uses ordinary PNG pixels and a standard, editable tEXt chunk. */
(() => {
  "use strict";
  const colors = [
    ["#ff7958", "#ffe5aa"], ["#afbfff", "#3b57cb"], ["#ffd160", "#e06132"],
    ["#d6bef4", "#8457a9"], ["#ffc4a4", "#e76d41"], ["#e3d9ff", "#7065b8"],
    ["#f4bc40", "#ffe7ac"], ["#b2d7fb", "#3877bb"]
  ];
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();
  const key = "SignalQuiltScore";
  const pngSignature = [137, 80, 78, 71, 13, 10, 26, 10];
  const ink = "#222222";
  const mono = "Consolas, 'Courier New', monospace";
  const sans = "'Arial Black', 'Arial', sans-serif";

  function fingerprint(text) {
    let value = 2166136261;
    for (const ch of text) value = Math.imul(value ^ ch.charCodeAt(0), 16777619);
    return (value >>> 0).toString(16).padStart(8, "0").toUpperCase();
  }

  function triangle(ctx, ax, ay, bx, by, cx, cy) {
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.lineTo(cx, cy);
    ctx.closePath();
    ctx.fill();
  }

  function patch(ctx, x, y, size, row) {
    const [base, print] = colors[row];
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size, size);
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 1, 1);
    ctx.beginPath();
    ctx.rect(0, 0, 1, 1);
    ctx.clip();
    ctx.fillStyle = print;
    ctx.strokeStyle = print;
    if (row === 0 || row === 5) {
      const n = row === 0 ? 2 : 4;
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) {
          if ((i + j) % 2 === 0) ctx.fillRect(i / n, j / n, 1 / n, 1 / n);
        }
      }
    } else if (row === 1 || row === 4) {
      const origin = row === 1 ? [0, 1] : [1, 0];
      ctx.lineWidth = 0.14;
      for (let radius = 0.07; radius < 1.5; radius += 0.29) {
        ctx.beginPath();
        ctx.arc(...origin, radius, 0, 2 * Math.PI);
        ctx.stroke();
      }
    } else if (row === 2) {
      for (const x0 of [0, 0.5]) triangle(ctx, x0, 1, x0 + 0.5, 0, x0 + 0.5, 1);
    } else if (row === 3 || row === 6) {
      if (row === 6) {
        ctx.translate(1, 0);
        ctx.rotate(Math.PI / 2);
      }
      triangle(ctx, 0, 0, 1, 0, 0.5, 0.5);
      triangle(ctx, 0, 1, 1, 1, 0.5, 0.5);
    } else {
      ctx.lineWidth = 0.14;
      for (let i = -1; i < 2; i += 0.31) {
        ctx.beginPath();
        ctx.moveTo(i, 1);
        ctx.lineTo(i + 1, 0);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function letter(ctx, content, x, y, font, color = ink, align = "left") {
    ctx.fillStyle = color;
    ctx.font = font;
    ctx.textAlign = align;
    ctx.fillText(content, x, y);
  }

  function sleeve(state, title, id) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1200;
    const ctx = canvas.getContext("2d");
    const paper = ["#faf7ef", "#edf0fc", "#faf0db"][state.voice];
    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, 1200, 1200);
    patch(ctx, 56, 45, 36, 3);
    letter(ctx, "Signal Quilt", 105, 74, "bold 29px " + sans);
    letter(ctx, "PLAYABLE POSTCARD   /   SQ–" + id.slice(0, 6), 1144, 70,
      "20px " + mono, ink, "right");
    ctx.fillStyle = ink;
    ctx.fillRect(56, 106, 1088, 2);
    letter(ctx, title, 49, 235, "bold 126px Arial, sans-serif");

    ctx.fillStyle = "#242424";
    ctx.fillRect(55, 277, 1090, 623);
    let stitchCount = 0;
    for (let step = 0; step < 16; step++) {
      const x = 72 + step * 66;
      const accent = step % 4 === 0;
      letter(ctx, String(step + 1).padStart(2, "0"), x + 32, 316, "17px " + mono,
        accent ? "#ffe5aa" : "#c0c0c0", "center");
      for (let row = 0; row < 8; row++) {
        const y = 336 + row * 66;
        if (state.rows[row] & (1 << step)) {
          patch(ctx, x, y, 63, row);
          stitchCount++;
        } else {
          ctx.fillStyle = accent ? "#444444" : "#383838";
          ctx.fillRect(x, y, 63, 63);
          ctx.strokeStyle = "#535353";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(x + 29, y + 35);
          ctx.lineTo(x + 34, y + 29);
          ctx.stroke();
        }
      }
    }
    const details = [
      ["TEMPO", state.bpm + " BPM"], ["THREAD", Quilt.VOICES[state.voice]], ["STITCHES", String(stitchCount)]
    ];
    details.forEach(([label, value], i) => {
      const x = 56 + i * 311;
      letter(ctx, label, x, 950, "18px " + mono);
      letter(ctx, value, x - 2, 1017, "bold 52px Arial, sans-serif");
    });
    for (let i = 0; i < 8; i++) patch(ctx, 1018 + (i % 4) * 31, 953 + Math.floor(i / 4) * 31, 31, i);
    ctx.fillStyle = ink;
    ctx.fillRect(56, 1065, 1088, 2);
    letter(ctx, "Drop this PNG into Signal Quilt to play it.", 56, 1122, "25px Arial, sans-serif");
    letter(ctx, "saimeeee.github.io/signalquilt", 1144, 1164, "20px " + mono, ink, "right");
    return canvas;
  }

  function crc32(bytes) {
    let sum = 0xffffffff;
    for (const byte of bytes) {
      sum ^= byte;
      for (let bit = 0; bit < 8; bit++) sum = (sum >>> 1) ^ (sum & 1 ? 0xedb88320 : 0);
    }
    return (sum ^ 0xffffffff) >>> 0;
  }

  function scoreChunk(score) {
    const text = encoder.encode(key + "\0" + score);
    const chunk = new Uint8Array(text.length + 12);
    const view = new DataView(chunk.buffer);
    view.setUint32(0, text.length);
    chunk.set(encoder.encode("tEXt"), 4);
    chunk.set(text, 8);
    view.setUint32(text.length + 8, crc32(chunk.subarray(4, text.length + 8)));
    return chunk;
  }

  async function make(state, title) {
    const score = Quilt.encode(state);
    const id = fingerprint(score);
    const canvas = sleeve(state, title, id);
    const raw = await new Promise(resolve => canvas.toBlob(resolve, "image/png"));
    if (!raw) throw new Error("The browser could not create a PNG.");
    // IHDR is always the first chunk and has a fixed 13-byte payload.
    const png = new Blob([raw.slice(0, 33), scoreChunk(score), raw.slice(33)], { type: "image/png" });
    return { png, id };
  }

  async function read(file) {
    const failure = "Choose an original Signal Quilt PNG with its score intact.";
    if (!file || file.size < 45 || file.size > 20 * 1024 * 1024) throw new Error(failure);
    const data = new Uint8Array(await file.arrayBuffer());
    if (!pngSignature.every((b, i) => data[i] === b)) throw new Error(failure);
    const view = new DataView(data.buffer);
    for (let at = 8; at + 12 <= data.length;) {
      const size = view.getUint32(at);
      const end = at + size + 12;
      if (end > data.length) break;
      if (size < 160 && decoder.decode(data.subarray(at + 4, at + 8)) === "tEXt") {
        const value = decoder.decode(data.subarray(at + 8, end - 4));
        if (value.startsWith(key + "\0") && crc32(data.subarray(at + 4, end - 4)) === view.getUint32(end - 4)) {
          const state = Quilt.decode(value.slice(key.length + 1));
          if (state) return state;
        }
      }
      at = end;
    }
    throw new Error(failure);
  }

  async function save(state, title) {
    const { png, id } = await make(state, title);
    const url = URL.createObjectURL(png);
    const link = document.createElement("a");
    link.href = url;
    link.download = "signal-quilt-" + id.toLowerCase() + ".png";
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  globalThis.QuiltPostcard = { make, read, save };
})();
