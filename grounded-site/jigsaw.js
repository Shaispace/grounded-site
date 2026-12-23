/* The puzzle: a calm picture puzzle to do with your hands while you listen. One picture a day (data/jigsaw.json),
   cut into 16, 36 or 64 tiles; tap one tile, then another, and they swap. Opened from a small jigsaw outline.
   Pictures of Shai are drawn as stipple (tiny dots) here in the browser; old engravings are shown as they are. */
(() => {
  const css = `
.jz-veil{position:fixed;inset:0;z-index:60;background:rgba(20,18,16,.28);display:grid;place-items:center;padding:16px;animation:jz-in .35s ease}
.jz-box{background:var(--paper,#F0ECE3);color:var(--ink,#141210);width:min(560px,100%);max-height:calc(100vh - 32px);overflow:auto;border-radius:14px;box-shadow:0 18px 60px rgba(20,18,16,.25);padding:18px 18px 16px}
.jz-top{display:flex;justify-content:space-between;align-items:baseline;gap:12px;margin-bottom:12px}
.jz-top .cap{font-size:13px}
.jz-x{font:inherit;font-style:italic;font-size:19px;background:none;border:0;padding:0;cursor:pointer;color:var(--ink,#141210)}
.jz-sizes{display:flex;gap:16px;font-style:italic;font-size:17px;margin-bottom:12px}
.jz-sizes button{font:inherit;color:var(--mute,#7a7268);background:none;border:0;padding:0;cursor:pointer}
.jz-sizes button[aria-pressed=true]{color:var(--ink,#141210)}
.jz-sizes button[aria-pressed=true]::before{content:"";display:inline-block;width:6px;height:6px;border-radius:50%;background:var(--accent,#D9581F);margin-right:6px;vertical-align:.15em}
.jz-grid{display:grid;gap:3px;aspect-ratio:1;width:100%;transition:gap .9s ease}
.jz-grid.done{gap:0}
.jz-t{appearance:none;border:0;padding:0;margin:0;border-radius:2px;background-repeat:no-repeat;cursor:pointer;position:relative;outline:none;transition:border-radius .9s ease,transform .15s ease}
.jz-grid.done .jz-t{border-radius:0;cursor:default}
.jz-t:focus-visible{box-shadow:0 0 0 2px var(--paper,#F0ECE3),0 0 0 4px var(--ink,#141210);z-index:2}
.jz-t[aria-pressed=true]{box-shadow:0 0 0 2px var(--paper,#F0ECE3),0 0 0 4px var(--accent,#D9581F);transform:scale(.94);z-index:3}
.jz-say{margin:12px 0 0;font-style:italic;font-size:17px;color:var(--mute,#7a7268);min-height:1.4em}
.jz-done{margin:6px 0 0;font-size:18px}
.jz-done a{color:var(--ink,#141210)}
.jz-wait{aspect-ratio:1;display:grid;place-items:center;font-style:italic;color:var(--mute,#7a7268)}
@keyframes jz-in{from{opacity:0}to{opacity:1}}
@media (prefers-reduced-motion:reduce){.jz-veil{animation:none}.jz-grid,.jz-t{transition:none}}`;
  if (!document.getElementById("jz-css")) { const s = document.createElement("style"); s.id = "jz-css"; s.textContent = css; document.head.appendChild(s); }

  const SIZES = [4, 6, 8];
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Europe/London" });
  const rng = seed => () => { seed = seed + 0x6D2B79F5 | 0; let x = Math.imul(seed ^ seed >>> 15, 1 | seed); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; };
  const hash = s => [...String(s)].reduce((a, c) => (Math.imul(a, 31) + c.charCodeAt(0)) | 0, 7);

  /* today's picture: one a day, down the list from the "from" date, and round again when it runs out */
  function pick(data) {
    const pics = ((data && data.pictures) || []).filter(p => p && p.image);
    if (!pics.length) return null;
    const t = today(), from = Date.parse((data.from || t) + "T00:00:00Z") || Date.parse(t + "T00:00:00Z");
    const d = Math.round((Date.parse(t + "T00:00:00Z") - from) / 864e5), L = pics.length;
    return Object.assign({ day: t }, pics[((d % L) + L) % L]);
  }

  /* pictures of Shai become stipple: tiny dots, closer together where it's darker, with a fine outline */
  const drawn = new Map();
  function stipple(src, seed) {
    if (drawn.has(src)) return drawn.get(src);
    const job = new Promise((ok, no) => {
      const img = new Image(); img.onerror = no;
      img.onload = () => {
        const S = 900, c = document.createElement("canvas"); c.width = c.height = S;
        const x = c.getContext("2d", { willReadFrequently: true }), m = Math.min(img.naturalWidth, img.naturalHeight);
        x.filter = "grayscale(1) blur(1.2px)";
        x.drawImage(img, (img.naturalWidth - m) / 2, (img.naturalHeight - m) / 2, m, m, 0, 0, S, S);
        const d = x.getImageData(0, 0, S, S).data, g = new Float32Array(S * S), hist = new Uint32Array(256);
        for (let i = 0; i < S * S; i++) { const v = d[i * 4]; g[i] = v; hist[v]++; }
        const cdf = new Float32Array(256); let run = 0; for (let v = 0; v < 256; v++) { run += hist[v]; cdf[v] = run / (S * S); } // spread the tones, so a dim room isn't all ink
        for (let i = 0; i < S * S; i++) g[i] = Math.pow(cdf[g[i] | 0], .55);
        const out = x.createImageData(S, S), o = out.data, R = rng(seed), P = [240, 236, 227], I = [20, 18, 16];
        for (let i = 0; i < S * S; i++) { o[i * 4] = P[0]; o[i * 4 + 1] = P[1]; o[i * 4 + 2] = P[2]; o[i * 4 + 3] = 255; }
        const ink = i => { o[i * 4] = I[0]; o[i * 4 + 1] = I[1]; o[i * 4 + 2] = I[2]; };
        for (let y = 1; y < S - 1; y++) for (let xx = 1; xx < S - 1; xx++) {
          const i = y * S + xx, dark = Math.pow(1 - g[i], 1.6);
          const gx = g[i + 1] - g[i - 1], gy = g[i + S] - g[i - S], edge = Math.hypot(gx, gy);
          if (R() < dark * .3 || (edge > .2 && R() < .7)) { ink(i); if (R() < .5) ink(i + 1); if (R() < .5) ink(i + S); } // dots a pixel or two across
        }
        x.filter = "none"; x.putImageData(out, 0, 0);
        ok(c.toDataURL("image/jpeg", .88));
      };
      img.src = src;
    });
    drawn.set(src, job); return job;
  }

  /* progress lives in the browser: kept on this device for members, for this visit for everyone else */
  let H = {};
  const store = () => { try { return H.member ? localStorage : sessionStorage; } catch (_) { return null; } };
  const keyFor = (pic, n) => "grounded-jigsaw-" + pic.day + "-" + n;
  const load = (pic, n) => { try { const v = JSON.parse(store().getItem(keyFor(pic, n)) || "null"); return Array.isArray(v) && v.length === n * n ? v : null; } catch (_) { return null; } };
  const save = (pic, n, b) => { try { store().setItem(keyFor(pic, n), JSON.stringify(b)); } catch (_) {} };
  const lastSize = () => { try { return +store().getItem("grounded-jigsaw-size") || 4; } catch (_) { return 4; } };
  const keepSize = n => { try { store().setItem("grounded-jigsaw-size", n); } catch (_) {} };
  function shuffled(n) { // shuffled by swapping tiles, and never already solved
    const b = Array.from({ length: n * n }, (_, i) => i);
    do { for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } }
    while (b.every((p, i) => p === i));
    return b;
  }

  let veil = null, pic = null, url = "", n = 4, board = [], sel = -1, back = null, drawnSquare = false;
  const placed = () => board.reduce((a, p, i) => a + (p === i), 0);
  const rc = i => "row " + (Math.floor(i / n) + 1) + ", column " + (i % n + 1);
  function paint() {
    const grid = veil.querySelector(".jz-grid"), done = placed() === n * n, total = n * n;
    grid.style.gridTemplateColumns = `repeat(${n},1fr)`; grid.classList.toggle("done", done);
    grid.innerHTML = board.map((p, i) => {
      const px = p % n, py = Math.floor(p / n);
      // the square to use (crop: left, top, width, height as fractions of the picture), cut into n by n
      const [cx, cy, cw, ch] = Array.isArray(pic.crop) && pic.crop.length === 4 && !drawnSquare ? pic.crop : [0, 0, 1, 1];
      const at = (c, w, k) => { const span = n / w - 1; return span > 0 ? (c * n / w + k) / span * 100 : 0; };
      const pos = `${at(cx, cw, px)}% ${at(cy, ch, py)}%`;
      return `<button class="jz-t" data-i="${i}" aria-pressed="${i === sel}" aria-label="Tile at ${rc(i)}. Piece from ${rc(p)}${p === i ? ", in place" : ""}"${done ? " tabindex=\"-1\"" : ""} style="background-image:url('${url}');background-size:${n * 100 / cw}% ${n * 100 / ch}%;background-position:${pos};${pic.filter ? "filter:" + esc(pic.filter) : ""}"></button>`;
    }).join("");
    veil.querySelector(".jz-say").textContent = done ? "" : placed() + " of " + total + " in place";
    veil.querySelector(".jz-end").innerHTML = done ? `<p class="jz-done">Finished. ${esc(pic.caption || "")}${pic.link ? ` <a href="${esc(pic.link)}" target="_blank" rel="noopener">(more)</a>` : ""}</p>` : "";
  }
  function setSize(k) {
    n = k; keepSize(k); sel = -1;
    board = load(pic, n) || shuffled(n); save(pic, n, board);
    veil.querySelectorAll(".jz-sizes button").forEach(b => b.setAttribute("aria-pressed", +b.dataset.n === n));
    paint();
  }
  function close() { if (!veil) return; veil.remove(); veil = null; document.removeEventListener("keydown", onKey, true); if (back && back.focus) back.focus(); }
  function onKey(e) {
    if (!veil) return;
    if (e.key === "Escape") { e.preventDefault(); close(); return; }
    const t = e.target.closest && e.target.closest(".jz-t"); if (!t) return;
    const i = +t.dataset.i, mv = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -n, ArrowDown: n }[e.key];
    if (mv === undefined) return;
    const j = i + mv; if (j < 0 || j >= n * n || (Math.abs(mv) === 1 && Math.floor(j / n) !== Math.floor(i / n))) return;
    e.preventDefault(); const b = veil.querySelector(`.jz-t[data-i="${j}"]`); if (b) b.focus();
  }
  function tap(i) {
    if (placed() === n * n) return;
    if (sel === -1) { sel = i; }
    else if (sel === i) { sel = -1; }
    else { [board[sel], board[i]] = [board[i], board[sel]]; sel = -1; save(pic, n, board); }
    paint();
    const b = veil.querySelector(`.jz-t[data-i="${i}"]`); if (b) b.focus();
  }

  async function openPuzzle() {
    back = document.activeElement;
    if (veil) return;
    veil = document.createElement("div"); veil.className = "jz-veil";
    veil.innerHTML = `<div class="jz-box" role="dialog" aria-modal="true" aria-label="Today's puzzle"><div class="jz-top"><span class="cap">today's puzzle</span><button class="jz-x">(close)</button></div>
<div class="jz-sizes" role="group" aria-label="Size">${SIZES.map(k => `<button data-n="${k}" aria-pressed="false">${k * k} pieces</button>`).join("")}</div>
<div class="jz-grid"><div class="jz-wait">(laying out the pieces)</div></div><p class="jz-say" aria-live="polite"></p><div class="jz-end" aria-live="polite"></div></div>`;
    document.body.appendChild(veil);
    document.addEventListener("keydown", onKey, true);
    veil.addEventListener("click", e => {
      if (e.target === veil || e.target.closest(".jz-x")) { close(); return; }
      const s = e.target.closest(".jz-sizes button"); if (s) { setSize(+s.dataset.n); return; }
      const t = e.target.closest(".jz-t"); if (t) tap(+t.dataset.i);
    });
    veil.querySelector(".jz-x").focus();
    try {
      if (H.member === undefined) try { H.member = !!(await (await fetch("/.netlify/functions/member?me")).json()).member; } catch (_) { H.member = false; }
      const r = await fetch("data/jigsaw.json"); pic = pick(await r.json());
      if (!pic) throw 0;
      drawnSquare = pic.style === "stipple"; // the stipple drawing is already square
      url = drawnSquare ? await stipple(pic.image, hash(pic.image)) : pic.image;
      if (!veil) return;
      veil.querySelector(".jz-box").setAttribute("aria-label", "Today's puzzle" + (pic.alt ? ": " + pic.alt : ""));
      setSize(SIZES.includes(lastSize()) ? lastSize() : 4);
    } catch (_) { if (veil) veil.querySelector(".jz-grid").innerHTML = `<div class="jz-wait">(the puzzle isn't here today)</div>`; }
  };

  /* the way in: a small jigsaw outline on the home page and in the members' room, nothing more */
  const DOOR = `<button class="jz-door" aria-label="A puzzle to do while you listen" title="a puzzle, while you listen"><svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 6h4.2a2.4 2.4 0 1 1 4.6 0H18v4.2a2.4 2.4 0 1 1 0 4.6V19h-4.2a2.4 2.4 0 1 0-4.6 0H5v-4.2a2.4 2.4 0 1 0 0-4.6z" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linejoin="round"/></svg></button>`;
  const door = document.createElement("style"); door.textContent = `.jz-door{display:inline-grid;place-items:center;width:34px;height:34px;margin-top:6px;padding:0;background:none;border:0;cursor:pointer;color:var(--mute,#7a7268);opacity:.7;transition:opacity .3s,color .3s}.jz-door:hover,.jz-door:focus-visible{opacity:1;color:var(--ink,#141210)}`;
  document.head.appendChild(door);
  const addDoor = () => document.querySelectorAll(".room .words").forEach(w => { if (!w.querySelector(".jz-door")) w.insertAdjacentHTML("beforeend", DOOR); });
  const view = document.getElementById("view");
  if (view) new MutationObserver(addDoor).observe(view, { childList: true });
  addDoor();
  document.addEventListener("click", e => { if (e.target.closest(".jz-door")) { e.preventDefault(); openPuzzle(); } });
})();
