/* Grounded, 2 of 8: the film player, sharing, and "just listen". */
/* ---------- player: YouTube's own player, kept visible ---------- */
let mode = "loading";         // "yt" once YouTube's player script has loaded; "link" if it can't, which opens YouTube instead
let pending = null;           // a press that came before the player was ready
let player = null, playing = false, current = null; // current = {set, start, room:boolean}
const screen = $("#screen");
function loadYT() {
  const s = document.createElement("script");
  s.src = "https://www.youtube.com/iframe_api";
  s.onerror = () => { mode = "link"; };
  window.onYouTubeIframeAPIReady = () => { mode = "yt"; if (pending) { const p = pending; pending = null; p(); } };
  setTimeout(() => { if (mode === "loading") { mode = "link"; if (pending) { const p = pending; pending = null; p(); } } }, 8000);
  document.head.appendChild(s);
}
/* where the video sits: on the page beside its picture; big in the middle ("watch bigger", on wide screens);
   or small in a corner when you move to another page, where it can be dragged anywhere and stays put */
let THEATRE = false;
let MINI = null; try { MINI = JSON.parse(localStorage.getItem("grounded-mini") || "null"); } catch (_) {}
const wide = matchMedia("(min-width: 900px)");
screen.insertAdjacentHTML("afterbegin", '<div class="grip" title="drag to move"><i></i></div>');
document.body.insertAdjacentHTML("beforeend", `<div class="veil" id="veil" hidden><div class="veil-top"><svg viewBox="0 0 40 40" width="40" height="40" aria-hidden="true"><circle cx="20" cy="20" r="18.5" fill="none" stroke="#141210" stroke-width="1"/><circle cx="20" cy="1.5" r="2.6" fill="#D9581F"/></svg><span class="lab"><span class="cap">listening with</span><span class="v" id="veilName"></span></span><button id="veilClose">(smaller)</button></div></div>`);
function miniSize() { const w = Math.min(356, innerWidth - 32); return { w, h: Math.max(200, w * 9 / 16) }; }
function place() {
  const veil = $("#veil");
  if (!playing || (current && current.quiet)) { screen.classList.add("hide"); veil.hidden = true; return; }
  screen.classList.remove("hide");
  if (THEATRE && wide.matches) {
    const top = 116, room = innerHeight - 56 - top - 28, w = Math.min(innerWidth * .8, room * 16 / 9);
    Object.assign(screen.style, { position: "fixed", left: ((innerWidth - w) / 2) + "px", top: top + "px", width: w + "px", height: (w * 9 / 16) + "px" });
    screen.classList.remove("mini"); veil.hidden = false; $("#veilName").textContent = current.set.artist;
    return;
  }
  veil.hidden = true;
  const slot = current && document.querySelector(`[data-slot="${current.set.id}"]`);
  if (slot) { // sits on the page itself, so it scrolls with the picture instead of chasing it
    const r = slot.getBoundingClientRect();
    screen.classList.remove("mini");
    Object.assign(screen.style, { position: "absolute", left: (r.left + scrollX) + "px", top: (r.top + scrollY) + "px", width: r.width + "px", height: r.height + "px" });
  } else {
    const { w, h } = miniSize(), maxX = innerWidth - w - 8, maxY = innerHeight - 56 - h - 8;
    const x = MINI ? MINI.x * maxX : innerWidth - w - 16, y = MINI ? Math.max(24, MINI.y * maxY) : innerHeight - 56 - 16 - h;
    screen.classList.add("mini");
    Object.assign(screen.style, { position: "fixed", left: Math.min(maxX, Math.max(8, x)) + "px", top: Math.min(maxY, Math.max(24, y)) + "px", width: w + "px", height: h + "px" });
  }
}
function theatre(on) { THEATRE = on; place(); }
{ // drag the small player by its handle
  const grip = screen.querySelector(".grip"); let from = null;
  grip.addEventListener("pointerdown", e => { e.preventDefault(); grip.setPointerCapture(e.pointerId); screen.classList.add("dragging"); from = { x: e.clientX - screen.offsetLeft, y: e.clientY - screen.offsetTop }; });
  grip.addEventListener("pointermove", e => { if (!from) return; screen.style.left = (e.clientX - from.x) + "px"; screen.style.top = (e.clientY - from.y) + "px"; });
  const done = () => {
    if (!from) return; from = null; screen.classList.remove("dragging");
    const { w, h } = miniSize(), maxX = innerWidth - w - 8, maxY = innerHeight - 56 - h - 8;
    MINI = { x: Math.min(1, Math.max(0, screen.offsetLeft / maxX)), y: Math.min(1, Math.max(0, screen.offsetTop / maxY)) };
    try { localStorage.setItem("grounded-mini", JSON.stringify(MINI)); } catch (_) {}
    place();
  };
  grip.addEventListener("pointerup", done); grip.addEventListener("pointercancel", done);
}
let quietTimer = null;
function restInRoom(r) { // listening to the room during the quiet between sets: wait, then carry on
  clearTimeout(quietTimer); stopMix();
  if (player && player.pauseVideo) try { player.pauseVideo(); } catch (_) {}
  playing = true; current = { set: r.set, room: true, quiet: true };
  quietTimer = setTimeout(() => { const n = roomAt(Date.now() + 500); if (n.quiet) restInRoom(n); else start(n.set, n.off, true); }, r.left * 1000 + 300);
  place(); paintBar();
}
/* one player at a time: whatever starts, the others stop. Bandcamp can't be told to pause, so its player is reloaded,
   and pressing inside a Bandcamp player (seen as the page losing focus to it) pauses the room and any mix */
function quietBandcamp() { document.querySelectorAll("iframe.bc[data-on]").forEach(f => { delete f.dataset.on; f.src = f.src; }); }
addEventListener("blur", () => setTimeout(() => {
  const f = document.activeElement; if (!f || !f.matches || !f.matches("iframe.bc")) return;
  f.dataset.on = "1";
  if (player && player.pauseVideo && playing) { try { player.pauseVideo(); } catch (_) {} }
  if (MIXNOW && mixWidget) try { mixWidget.pause(); } catch (_) {}
}, 0));
/* on phones and tablets a session plays its sound through Mixcloud where it's there, because YouTube stops the moment
   the phone is locked or you switch apps, and Mixcloud keeps going. The picture comes back on a computer. */
let AUDIO = {}; // YouTube id -> { key, secs }: each session's sound on Mixcloud
const pocket = matchMedia("(hover: none) and (pointer: coarse)");
const viaMixcloud = set => pocket.matches && !!(AUDIO[set.id] && AUDIO[set.id].key);
function start(set, at, room, crate, mroom) {
  if (viaMixcloud(set)) {
    clearTimeout(quietTimer); seen(set.id);
    if (player && player.pauseVideo) try { player.pauseVideo(); } catch (_) {}
    playMix({ id: "yt-" + set.id, title: set.artist + ", Grounded (" + set.n + ")", key: AUDIO[set.id].key, secs: AUDIO[set.id].secs || set.secs, set }, at, !!mroom, room ? "room" : crate ? "crate:" + crate : "");
    return true;
  }
  clearTimeout(quietTimer); stopMix(); quietBandcamp();
  current = { set, room, crate, mroom }; seen(set.id);
  if (mode === "loading") { pending = () => { if (!start(set, at, room, crate, mroom)) open(yt(set.id, at), "_blank", "noopener"); }; return true; }
  if (mode !== "yt") return false;
  playing = true;
  if (!player) {
    player = new YT.Player("yt", { videoId: set.id, playerVars: { start: Math.floor(at), autoplay: 1, rel: 0, modestbranding: 1, playsinline: 1 },
      events: { onError: () => filmFailed(), onStateChange: e => { if (e.data === 0) advance(); if (e.data === 1) { quietBandcamp(); if (MIXNOW && mixWidget) try { mixWidget.pause(); } catch (_) {} } } } });
  } else player.loadVideoById({ videoId: set.id, startSeconds: Math.floor(at) });
  place(); paintBar(); return true;
}
let backTimer = 0;
function filmFailed() { // YouTube won't play this film (taken down, blocked, a claim): the room carries on with a session whose sound is on Mixcloud, then comes back when the next one is due
  if (!current) return;
  const failed = current.set;
  if (current.room) {
    const pool = SETS.filter(s => s !== failed && AUDIO[s.id] && AUDIO[s.id].key), b = pool[Math.floor(Date.now() / 3600e3) % Math.max(1, pool.length)];
    const nx = slotsAfter(Date.now(), 1)[0];
    if (b) {
      playing = false; place();
      playMix({ id: "yt-" + b.id, title: b.artist + ", Grounded (" + b.n + "), while the film rests", key: AUDIO[b.id].key, secs: AUDIO[b.id].secs || b.secs, set: b }, 0, false, "room");
      clearTimeout(backTimer); if (nx) backTimer = setTimeout(() => { stopMix(); listenRoom(); }, Math.max(5000, nx.at - Date.now()));
      return;
    }
  }
  advance();
}
function shareLink(i, at) { const s = SETS[i]; return location.origin + "/s/" + setKey(s) + (at > 60 ? "?t=" + Math.floor(at) : ""); }
async function share(btn) {
  const w = btn.dataset.share; let i, at = 0, title;
  if (w === "room" || w === "now") { // what you're hearing right now, from the minute you're at
    if (MIXNOW && MIXNOW.mix.set) { i = SETS.indexOf(MIXNOW.mix.set); }
    else if (playing && current) { i = SETS.indexOf(current.set); try { at = player.getCurrentTime(); } catch (_) {} }
    else { const r = roomAt(Date.now()); i = r.i; at = r.quiet ? 0 : r.off; }
    if (i < 0) { i = undefined; }
    title = i !== undefined ? "Listening to " + SETS[i].artist + " in the room" : "Grounded";
  } else if (w === "mroom") { // the members' room: a session is shared from this minute (its film is open to everyone); a mix, as the room itself
    const mr = mixRoomAt(Date.now()), x = MIXNOW && MIXNOW.room ? MIXNOW.mix : mr && mr.mix;
    if (x && x.set) { i = SETS.indexOf(x.set); at = mroomPos(mr); }
    title = "Listening to " + (x ? roomName(x) : "Grounded") + " in the members' room at Shai";
  } else if (w.startsWith("person:")) { title = w.slice(7) + " \u00b7 Grounded"; }
  else { i = +w; title = SETS[i].artist + " \u00b7 Grounded " + SETS[i].n; }
  const url = w.startsWith("person:") ? location.origin + "/p/" + slug(w.slice(7)) : i !== undefined ? shareLink(i, at) : location.origin + (w === "mroom" ? "/#members" : "/");
  note("act", { a: "share" });
  try { if (navigator.share) { await navigator.share({ title, url }); return; } } catch (e) { if (e && e.name === "AbortError") return; }
  try { await navigator.clipboard.writeText(url); const was = btn.textContent; btn.textContent = "link copied"; setTimeout(() => { btn.textContent = was; }, 2200); } catch (_) { prompt("The link:", url); }
}
document.addEventListener("click", e => { const b = e.target.closest("[data-share]"); if (b) { e.preventDefault(); share(b); } });
/* just listen: every small extra (the rug, the dots, the jigsaw, the glimpse of the members' room) put away, on this device */
let JUST = false; try { JUST = localStorage.getItem("grounded-just") === "1"; } catch (_) {}
document.documentElement.classList.toggle("just-listen", JUST);
document.addEventListener("click", e => { const b = e.target.closest("[data-just]"); if (!b) return; e.preventDefault(); JUST = !JUST; try { localStorage.setItem("grounded-just", JUST ? "1" : "0"); } catch (_) {} document.documentElement.classList.toggle("just-listen", JUST); b.textContent = JUST ? "show the small things" : "just listen"; });
function advance() {
  if (current && current.mroom) { const r = mixRoomAt(Date.now() + 1500); if (r) { playRoomItem(r.mix, r.off); return; } }
  if (current && current.room) { const r = roomAt(Date.now() + 1500); if (r.quiet) restInRoom(r); else start(r.set, r.off, true); return; }
  if (current && current.crate) { // a crate plays through in order
    delete MINE.pos[current.set.id]; saveMine();
    if (nextInCrate(current.crate, current.set.id)) return;
  }
  if (current) { delete MINE.pos[current.set.id]; saveMine(); }
  playing = false; THEATRE = false; place(); paintBar();
}
function listenRoom(e) {
  const r = roomAt(Date.now());
  if (r.quiet && mode !== "link") { e && e.preventDefault(); restInRoom(r); return; }
  if (start(r.set, r.off, true)) e && e.preventDefault();
}
function togglePause(e) {
  if (current && current.quiet) { e && e.preventDefault(); clearTimeout(quietTimer); playing = false; current = null; stillFrom = null; place(); paintBar(); return; }
  if (!playing && mode === "yt") { listenRoom(e); return; }
  if (!player) return;
  e && e.preventDefault();
  const st = player.getPlayerState && player.getPlayerState();
  if (st === 1) { player.pauseVideo(); stillFrom = null; $("#barBtn").textContent = "listen"; }
  else if (current && current.room) listenRoom(e);
  else { player.playVideo(); $("#barBtn").textContent = "pause"; }
}
