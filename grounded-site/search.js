/* Grounded, 6 of 8: the forgiving search, and the notebook. (7 of 8 is crates.js: saved sessions and crates.) */
/* ---------- look for: a forgiving search — close spellings count, so "stevie wander" finds Stevie Wonder ----------
   (the same matching runs on the server for the full tracklists, in netlify/functions/tracklists.mjs) */
const norm = s => String(s ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim();
function lev(a, b, max) { // edit distance, giving up once it's past max
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]; let low = i;
    for (let j = 1; j <= b.length; j++) { cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); low = Math.min(low, cur[j]); }
    if (low > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}
const slack = w => w.length <= 3 ? 0 : w.length <= 6 ? 1 : 2;
function near(w, vocab) { // the words in vocab close enough to w: the same, starting with it, or a letter or two out
  const out = new Map(), m = (vocab.has ? vocab.has(w) : vocab.includes(w)) ? 0 : slack(w); // a word spelt right finds itself, not its near neighbours ("lovie" is not "love")
  for (const v of vocab) {
    if (v === w) out.set(v, 0);
    else if (w.length >= 3 && v.startsWith(w)) out.set(v, .5);
    else if (m) { const d = lev(w, v, m); if (d <= m) out.set(v, d); }
  }
  return out;
}
function fuzzy(q, docs) { // docs: [{ words: Set }] -> { hits, fixed }
  const qs = norm(q).split(" ").filter(Boolean);
  if (!qs.length) return { hits: [], fixed: null };
  const vocab = new Set(); docs.forEach(d => d.words.forEach(w => vocab.add(w)));
  const nears = qs.map(w => near(w, vocab));
  const hits = docs.filter(d => nears.every(n => [...n.keys()].some(v => d.words.has(v))));
  const fixed = qs.map((w, k) => { if (vocab.has(w) || !nears[k].size) return w; return [...nears[k]].sort((a, b) => a[1] - b[1])[0][0]; }).join(" ");
  return { hits, fixed: fixed !== qs.join(" ") && hits.length ? fixed : null };
}
let SETDOCS = null;
function setDocs() { // what each set can be found by: artist, sounds, mood, number, and its public tracks and the artists in it
  if (SETDOCS) return SETDOCS;
  const bySet = new Map();
  Object.entries(TRACKS.artists || {}).forEach(([a, refs]) => refs.forEach(ref => { const s = setFor(...String(ref).split("|")); if (!s) return; if (!bySet.has(s)) bySet.set(s, []); bySet.get(s).push(a); }));
  SETDOCS = SETS.map(s => {
    const tg = TAGS[s.id] || {};
    const text = [s.artist, s.sounds, s.mood, s.tags.join(" "), s.n, ...(tg.genres || []), ...(tg.artists || []), ...(bySet.get(s) || [])].join(" ");
    return { s, words: new Set(norm(text).split(" ").filter(Boolean)) };
  });
  return SETDOCS;
}
/* ---------- the notebook: notes from listeners, read by us before they go up ---------- */
const noteHTML = n => `<article class="note"><p>${esc(n.text).replace(/\n+/g, "<br>")}</p><span class="mute">${[n.name || "someone", n.place].filter(Boolean).map(esc).join(", ")}${n.about ? " · on " + esc(n.about) : ""}${n.at ? " · " + esc(fmtDate(n.at)) : ""}</span></article>`;
async function loadNotes() {
  const box = $("#notesList"); if (!box) return;
  try { const r = await getJSON("/.netlify/functions/notes"); if (!$("#notesList")) return; box.innerHTML = (r.notes || []).map(noteHTML).join("") || `<p class="empty">no notes yet. Be the first.</p>`; }
  catch (_) { box.innerHTML = `<p class="empty">the notebook opens once the site is live</p>`; }
}
async function sendNote(f) {
  const say = $("#noteSay"), body = { text: f.text.value.trim(), about: f.about.value.trim(), name: f.name.value.trim() };
  if (body.text.length < 10) { say.textContent = "a few more words, please"; return; }
  say.textContent = "sending…";
  try {
    const r = await fetch("/.netlify/functions/notes", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (r.ok) { f.reset(); say.textContent = "thank you. We'll read it soon."; } else say.textContent = j.error || "that didn't send. Try again in a moment.";
  } catch (_) { say.textContent = "that didn't send. Try again in a moment."; }
}
async function adminNotes() { // #notes-admin: for Reuben and Sami, with the UPLOADER_KEY
  const box = $("#adminList"); if (!box) return;
  let key = ""; try { key = sessionStorage.getItem("grounded-key") || ""; } catch (_) {}
  if (!key) { box.innerHTML = `<form id="keyForm" class="find"><span class="cap">key</span><input name="key" type="password" autocomplete="off"><button class="cap">open</button></form>`; return; }
  const call = (q, method = "GET") => fetch("/.netlify/functions/notes?" + q, { method, headers: { "x-key": key } }).then(r => r.ok ? r.json() : Promise.reject(r.status));
  let r; try { r = await call("pending=1"); } catch (e) { try { sessionStorage.removeItem("grounded-key"); } catch (_) {} box.innerHTML = `<p class="empty">that key didn't open it</p>`; setTimeout(adminNotes, 1500); return; }
  const row = (n, live) => `<div class="admin-note">${noteHTML(n)}<span class="links">${live ? "" : `<button data-ok="${n.id}">(approve)</button>`}<button data-rm="${n.id}">(remove)</button></span></div>`;
  box.innerHTML = `<div class="lab sub"><span class="cap">waiting (${r.pending.length})</span></div>${r.pending.map(n => row(n)).join("") || `<p class="empty">nothing waiting</p>`}<div class="lab sub" style="margin-top:40px"><span class="cap">up in the notebook (${r.notes.length})</span></div>${r.notes.map(n => row(n, true)).join("")}`;
  box.onclick = async e => { const b = e.target.closest("[data-ok],[data-rm]"); if (!b) return; b.textContent = "…"; try { await call(b.dataset.ok ? "approve=" + b.dataset.ok : "remove=" + b.dataset.rm, "POST"); } catch (_) {} adminNotes(); };
}
