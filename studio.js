(() => {
  "use strict";
  const Q = globalThis.Quilt;
  const $ = id => document.getElementById(id);
  const storageKey = "signal-quilt-v1";
  const canonical = "https://saimeeee.github.io/signalquilt/";
  const mobile = matchMedia("(max-width: 540px)");
  function savedPattern() {
    try { return Q.decode(localStorage.getItem(storageKey)); } catch { return null; }
  }
  let state = Q.decode(location.hash.slice(1)) || savedPattern() || Q.preset(0);
  let cells = [], ticks = [], page = 0, focusRow = 0, focusStep = 0;
  let player = null, context = null, playing = false, playRequest = 0, renderTimer, paintFrame;
  let cacheKey, cacheAudio, lastStep = -1, drawing = null, noticeTimer;
  const historyStack = [];
  let tempoGesture = null;
  const instrument = document.querySelector(".instrument");
  const sampler = Array.from({ length: Q.STEPS }, () => {
    const tile = document.createElement("i");
    $("sampler").append(tile);
    return tile;
  });

  function updateSampler() {
    for (let step = 0; step < Q.STEPS; step++) {
      const active = state.rows.flatMap((bits, row) => bits & (1 << step) ? [row] : []);
      const motif = active.length ? "r" + active[step % active.length] : "blank";
      sampler[step].className = "swatch " + motif;
      sampler[step].classList.toggle("current", step === lastStep);
    }
  }

  function announce(message) {
    clearTimeout(noticeTimer);
    $("notice").textContent = message;
    $("notice").classList.add("shown");
    noticeTimer = setTimeout(() => $("notice").classList.remove("shown"), 2600);
  }

  function activePreset() {
    return Q.PRESETS.findIndex((p, i) => Q.preset(i).rows.every((value, row) => value === state.rows[row]));
  }

  function remember() {
    const previous = Q.encode(state);
    if (historyStack.at(-1) === previous) return;
    historyStack.push(previous);
    if (historyStack.length > 80) historyStack.shift();
  }

  function undoEdit() {
    if (!historyStack.length) return;
    const previous = Q.decode(historyStack.pop());
    applyState(previous, false);
    announce("Last edit undone");
  }

  function renderInfo() {
    const index = activePreset();
    $("pattern-title").textContent = index < 0 ? "Your quilt" : Q.PRESETS[index].name;
    $("count").textContent = state.rows.reduce((n, value) => n + value.toString(2).replace(/0/g, "").length, 0);
    $("tempo").value = state.bpm;
    $("bpm").textContent = state.bpm + " BPM";
    document.querySelectorAll(".preset").forEach((btn, i) => btn.setAttribute("aria-pressed", i === index));
    document.querySelectorAll(".tone").forEach((btn, i) => btn.setAttribute("aria-pressed", i === state.voice));
    $("undo").disabled = historyStack.length === 0;
    $("clear").disabled = !state.rows.some(Boolean);
    updateSampler();
  }

  function persist() {
    const encoded = Q.encode(state);
    try { localStorage.setItem(storageKey, encoded); } catch { /* File mode can disable local storage. */ }
    if (location.hash) {
      try { history.replaceState(null, "", "#" + encoded); } catch { /* Some file origins prohibit URL updates. */ }
    }
    if (playing) {
      clearTimeout(renderTimer);
      renderTimer = setTimeout(syncAudio, 45);
    }
  }

  function updateCell(row, step) {
    const cell = cells[row][step];
    const on = !!(state.rows[row] & (1 << step));
    cell.classList.toggle("on", on);
    cell.setAttribute("aria-pressed", on);
  }

  function paint(row, step, value) {
    const bit = 1 << step;
    const old = !!(state.rows[row] & bit);
    if (old === value) return;
    state.rows[row] ^= bit;
    updateCell(row, step);
    renderInfo();
    persist();
  }

  function selectPage(next) {
    page = next;
    $("score").dataset.page = String(next);
    document.querySelectorAll(".mobile-pages button").forEach((button, i) => button.setAttribute("aria-pressed", i === next));
    if (mobile.matches && Math.floor(focusStep / 8) !== page) setFocus(focusRow, focusStep % 8 + page * 8);
  }

  function setFocus(row, step, move = false) {
    cells[focusRow][focusStep].tabIndex = -1;
    focusRow = row; focusStep = step;
    if (mobile.matches && Math.floor(step / 8) !== page) selectPage(Math.floor(step / 8));
    cells[row][step].tabIndex = 0;
    if (move) cells[row][step].focus({ preventScroll: true });
  }

  function buildGrid() {
    $("ruler").append(document.createElement("span"));
    for (let step = 0; step < Q.STEPS; step++) {
      const tick = document.createElement("span");
      tick.textContent = String(step + 1).padStart(2, "0");
      tick.dataset.half = step >> 3;
      tick.classList.toggle("beat", step % 4 === 0);
      ticks.push(tick); $("ruler").append(tick);
    }
    for (let row = 0; row < Q.ROWS; row++) {
      const line = document.createElement("div");
      line.className = "note-row"; line.setAttribute("role", "row");
      line.setAttribute("aria-rowindex", row + 1);
      const pitch = document.createElement("span");
      pitch.setAttribute("aria-hidden", "true"); pitch.className = "pitch"; pitch.textContent = Q.NOTES[row]; line.append(pitch);
      cells.push([]);
      for (let step = 0; step < Q.STEPS; step++) {
        const wrapper = document.createElement("div");
        wrapper.setAttribute("role", "gridcell"); wrapper.setAttribute("aria-colindex", step + 1);
        wrapper.dataset.half = step >> 3; wrapper.style.display = "contents";
        const cell = document.createElement("button");
        cell.className = "cell r" + row + (step % 4 ? "" : " beat");
        cell.dataset.row = row; cell.dataset.step = step; cell.dataset.half = step >> 3;
        cell.setAttribute("aria-label", Q.NOTES[row] + ", step " + (step + 1));
        cell.tabIndex = row === 0 && step === 0 ? 0 : -1;
        wrapper.append(cell); line.append(wrapper); cells[row].push(cell);
        updateCell(row, step);
      }
      $("grid").append(line);
    }
  }

  function installLibrary() {
    const mini = [[0,1,2,3,4,5,6,7], [7,-1,3,-1,-1,7,-1,1], [2,4,2,4,4,2,4,2]];
    Q.PRESETS.forEach((p, index) => {
      const btn = document.createElement("button"); btn.className = "preset";
      const art = document.createElement("span"); art.className = "tiny-quilt"; art.setAttribute("aria-hidden", "true");
      mini[index].forEach(row => { const tile = document.createElement("i"); tile.className = "swatch " + (row < 0 ? "blank" : "r" + row); art.append(tile); });
      btn.append(art, document.createTextNode(p.name));
      btn.addEventListener("click", () => applyState(Q.preset(index)));
      $("presets").append(btn);
    });
    Q.VOICES.forEach((name, i) => {
      const btn = document.createElement("button"); btn.className = "tone"; btn.textContent = name;
      btn.addEventListener("click", () => {
        if (i === state.voice) return;
        remember();
        state.voice = i;
        renderInfo();
        persist();
      });
      $("voices").append(btn);
    });
  }

  function applyState(next, record = true) {
    if (record && Q.encode(next) !== Q.encode(state)) remember();
    state = next;
    for (let row = 0; row < Q.ROWS; row++) for (let step = 0; step < Q.STEPS; step++) updateCell(row, step);
    renderInfo(); persist();
  }

  function getAudio() {
    const key = Q.encode(state);
    if (cacheKey !== key) { cacheAudio = Q.render(state); cacheKey = key; }
    return cacheAudio;
  }

  function releasePlayer(old, now) {
    if (!old) return;
    old.gain.gain.cancelScheduledValues(now);
    old.gain.gain.setValueAtTime(old.gain.gain.value, now);
    old.gain.gain.linearRampToValueAtTime(0, now + 0.015);
    old.source.stop(now + 0.02);
  }

  function syncAudio() {
    if (!playing) return;
    const audio = getAudio();
    const buffer = context.createBuffer(2, audio.left.length, audio.rate);
    buffer.copyToChannel(audio.left, 0); buffer.copyToChannel(audio.right, 1);
    const source = context.createBufferSource(); source.buffer = buffer; source.loop = true;
    const gain = context.createGain(); source.connect(gain); gain.connect(context.destination);
    source.onended = () => { source.disconnect(); gain.disconnect(); };
    const now = context.currentTime;
    const start = now + 0.008;
    const phase = player ? Math.max(0, (start - player.origin) / player.duration) % 1 : 0;
    gain.gain.setValueAtTime(0, now); gain.gain.linearRampToValueAtTime(1, start + 0.012);
    source.start(start, phase * buffer.duration);
    releasePlayer(player, start);
    player = { source, gain, duration: buffer.duration, origin: start - phase * buffer.duration };
  }

  function indicate(step) {
    if (step === lastStep) return;
    if (lastStep >= 0) {
      sampler[lastStep].classList.remove("current");
      ticks[lastStep].classList.remove("current");
      cells.forEach(row => row[lastStep].classList.remove("current"));
    }
    if (step >= 0) {
      sampler[step].classList.add("current");
      ticks[step].classList.add("current");
      cells.forEach(row => {
        row[step].classList.add("current");
        if (row[step].classList.contains("on")) row[step].classList.add("sounding");
      });
    }
    $("position").firstChild.textContent = String(Math.max(0, step) + 1).padStart(2, "0") + " ";
    lastStep = step;
  }

  function tick() {
    if (!playing || !player) return;
    const elapsed = Math.max(0, context.currentTime - player.origin);
    indicate(Math.floor(elapsed / player.duration * Q.STEPS) % Q.STEPS);
    paintFrame = requestAnimationFrame(tick);
  }

  function stop() {
    playRequest++; playing = false;
    clearTimeout(renderTimer); cancelAnimationFrame(paintFrame);
    if (player) releasePlayer(player, context.currentTime);
    player = null; indicate(-1);
    instrument.classList.remove("playing");
    $("play").lastElementChild.textContent = "Play loop";
  }

  async function togglePlay() {
    if (playing) { stop(); return; }
    const id = ++playRequest;
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) throw new Error("unsupported");
      context ||= new Audio();
      await context.resume();
      if (id !== playRequest) return;
      playing = true; syncAudio(); tick();
      $("play").lastElementChild.textContent = "Stop loop";
      instrument.classList.add("playing");
    } catch { stop(); announce("Audio playback is unavailable in this browser."); }
  }

  document.querySelector(".brand").href = location.href.split("#")[0];
  buildGrid(); installLibrary(); renderInfo();
  $("grid").addEventListener("animationend", event => {
    if (event.animationName === "stitch-pulse") event.target.classList.remove("sounding");
  });
  $("grid").addEventListener("click", event => {
    const cell = event.target.closest(".cell");
    if (!cell || event.detail !== 0) return;
    const row = +cell.dataset.row, step = +cell.dataset.step;
    remember();
    paint(row, step, !(state.rows[row] & (1 << step)));
  });
  $("grid").addEventListener("pointerdown", event => {
    const cell = event.target.closest(".cell");
    if (!cell || event.button !== 0 || drawing) return;
    event.preventDefault();
    const row = +cell.dataset.row, step = +cell.dataset.step;
    setFocus(row, step, true);
    drawing = { pointer: event.pointerId, value: !(state.rows[row] & (1 << step)) };
    $("grid").setPointerCapture(event.pointerId);
    remember();
    paint(row, step, drawing.value);
  });
  $("grid").addEventListener("pointermove", event => {
    if (drawing?.pointer !== event.pointerId) return;
    const cell = document.elementFromPoint(event.clientX, event.clientY)?.closest(".cell");
    if (cell) paint(+cell.dataset.row, +cell.dataset.step, drawing.value);
  });
  $("grid").addEventListener("lostpointercapture", () => { drawing = null; });
  $("grid").addEventListener("keydown", event => {
    const delta = { ArrowLeft:[0,-1], ArrowRight:[0,1], ArrowUp:[-1,0], ArrowDown:[1,0] }[event.key];
    if (!delta) return;
    event.preventDefault();
    setFocus(Math.max(0, Math.min(7, focusRow + delta[0])), Math.max(0, Math.min(15, focusStep + delta[1])), true);
  });
  document.querySelectorAll(".mobile-pages button").forEach(btn => btn.addEventListener("click", () => selectPage(+btn.dataset.page)));
  mobile.addEventListener("change", () => selectPage(page));
  $("play").addEventListener("click", togglePlay);
  $("undo").addEventListener("click", undoEdit);
  $("clear").addEventListener("click", () => {
    applyState({ ...state, rows: Array(Q.ROWS).fill(0) });
    announce("Quilt cleared");
  });
  $("tempo").addEventListener("pointerdown", () => { tempoGesture = { changed: false }; });
  document.addEventListener("pointerup", () => { tempoGesture = null; });
  document.addEventListener("pointercancel", () => { tempoGesture = null; });
  $("tempo").addEventListener("input", () => {
    const bpm = +$("tempo").value;
    if (bpm === state.bpm) return;
    if (!tempoGesture?.changed) remember();
    if (tempoGesture) tempoGesture.changed = true;
    state.bpm = bpm;
    renderInfo();
    persist();
  });
  document.addEventListener("keydown", event => {
    if ((event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey && event.key.toLowerCase() === "z" && !event.target.closest("textarea,input[type=text],[contenteditable=true],dialog")) {
      event.preventDefault();
      undoEdit();
      return;
    }
    if (event.code === "Space" && !event.repeat && !event.target.closest("button,a,input,dialog") && !document.querySelector("dialog[open]")) { event.preventDefault(); togglePlay(); }
  });
  $("guide").addEventListener("click", () => $("help-dialog").showModal());
  document.querySelectorAll("[data-close]").forEach(btn => btn.addEventListener("click", () => btn.closest("dialog").close()));
  document.querySelectorAll("dialog").forEach(d => d.addEventListener("click", e => { if (e.target !== d) return; const box = d.getBoundingClientRect(); if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) d.close(); }));
  $("share").addEventListener("click", async () => {
    const url = new URL(location.protocol === "file:" ? canonical : location.href);
    url.hash = Q.encode(state);
    try { await navigator.clipboard.writeText(url.href); announce("Pattern link copied"); }
    catch { $("share-url").value = url.href; $("share-dialog").showModal(); $("share-url").select(); }
  });
  $("export").addEventListener("click", () => {
    const audio = Q.wav(getAudio());
    const url = URL.createObjectURL(new Blob([audio], { type: "audio/wav" }));
    const a = document.createElement("a"); a.href = url;
    a.download = "signal-quilt-" + state.bpm + "bpm.wav"; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    announce("Stereo WAV exported");
  });
  $("save-art").addEventListener("click", async () => {
    try {
      await QuiltPostcard.save(state, $("pattern-title").textContent);
      announce("Playable artwork saved");
    } catch {
      announce("This browser could not save the artwork.");
    }
  });
  async function openArtwork(file) {
    if (!file) return;
    try {
      const score = await QuiltPostcard.read(file);
      applyState(score);
      announce("Artwork opened. Your quilt is ready to play.");
    } catch (error) {
      announce(error.message || "Could not read this postcard.");
    }
  }
  $("open-art").addEventListener("click", () => $("art-file").click());
  $("art-file").addEventListener("change", event => {
    openArtwork(event.target.files[0]);
    event.target.value = "";
  });
  let dragDepth = 0;
  document.addEventListener("dragenter", event => {
    if (!event.dataTransfer.types.includes("Files")) return;
    event.preventDefault();
    dragDepth++;
    document.body.classList.add("drop-active");
  });
  document.addEventListener("dragover", event => {
    if (!event.dataTransfer.types.includes("Files")) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
  });
  document.addEventListener("dragleave", () => {
    dragDepth = Math.max(0, dragDepth - 1);
    if (!dragDepth) document.body.classList.remove("drop-active");
  });
  document.addEventListener("drop", event => {
    if (!event.dataTransfer.files.length) return;
    event.preventDefault();
    dragDepth = 0;
    document.body.classList.remove("drop-active");
    openArtwork(event.dataTransfer.files[0]);
  });
  window.addEventListener("hashchange", () => { const next = Q.decode(location.hash.slice(1)); if (next) applyState(next); });
  window.addEventListener("pagehide", stop);
  if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
    navigator.serviceWorker.register("./sw.js").catch(() => { /* Downloaded projects work offline without a worker. */ });
  }
})();
