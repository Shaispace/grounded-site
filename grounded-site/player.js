/* Grounded, 2 of 8: the film player and sharing. */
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
/* the first time you press play each day: the page dims for a moment and the music comes up slowly, like sitting down */
let WELCOME = null;
function welcome() {
  const today = new Date().toDateString();
  try { if (localStorage.getItem("grounded-welcome") === today) return; localStorage.setItem("grounded-welcome", today); } catch (_) { return; }
  WELCOME = {}; const w = WELCOME; setTimeout(() => { if (WELCOME === w) WELCOME = null; }, 30000); // if the sound takes longer than this, it just starts
}
function comeUp(set, full) { // set: takes a volume from 0 to 1. Timed by the clock, so it always ends at full
  if (!WELCOME) return; WELCOME = null; const t0 = Date.now(), long = 3200;
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) { const d = document.createElement("div"); d.className = "lowlight"; document.body.appendChild(d); setTimeout(() => d.remove(), 14200); }
  const step = () => { const k = Math.min(1, (Date.now() - t0) / long); try { set(full * k * k); } catch (_) {} if (k < 1) setTimeout(step, 60); }; step();
}
const filmUp = () => { if (!WELCOME || !player || !player.setVolume) return; let v = 100; try { v = player.getVolume(); } catch (_) {} comeUp(x => player.setVolume(Math.round(x)), v > 0 ? v : 100); };
/* where the video sits: on the page beside its picture; big in the middle ("watch bigger", on wide screens);
   or, on every other page, a small circle in the corner that keeps playing and takes you back to it */
let THEATRE = false;
const wide = matchMedia("(min-width: 900px)");
screen.insertAdjacentHTML("beforeend", '<button class="wayback" id="wayback" aria-label="Back to the film" title="back to the film"></button>');
document.body.insertAdjacentHTML("beforeend", `<div class="veil" id="veil" hidden><div class="veil-top"><svg viewBox="0 0 40 40" width="40" height="40" aria-hidden="true"><circle cx="20" cy="20" r="18.5" fill="none" stroke="var(--ink)" stroke-width="1"/><circle cx="20" cy="1.5" r="2.6" fill="#D9581F"/></svg><span class="lab"><span class="cap">listening with</span><span class="v" id="veilName"></span></span><button id="veilClose">(smaller)</button></div></div>`);
function place() {
  const veil = $("#veil"); document.documentElement.classList.remove("film-here");
  if (!playing) { screen.classList.add("hide"); veil.hidden = true; return; }
  screen.classList.remove("hide");
  if (THEATRE && wide.matches) {
    const top = 116, room = innerHeight - 56 - top - 28, w = Math.min(innerWidth * .8, room * 16 / 9);
    Object.assign(screen.style, { position: "fixed", left: ((innerWidth - w) / 2) + "px", top: top + "px", width: w + "px", height: (w * 9 / 16) + "px" });
    screen.classList.remove("away", "inplace"); veil.hidden = false; $("#veilName").textContent = current.set.artist;
    return;
  }
  veil.hidden = true;
  const slot = current && document.querySelector(`[data-slot="${current.set.id}"]`);
  if (slot) { // sits on the page itself, so it scrolls with the picture instead of chasing it
    const r = slot.getBoundingClientRect();
    screen.classList.remove("away"); screen.classList.add("inplace"); document.documentElement.classList.add("film-here"); // the arrows step off the film, clear of its own controls
    Object.assign(screen.style, { position: "absolute", left: (r.left + scrollX) + "px", top: (r.top + scrollY) + "px", width: r.width + "px", height: r.height + "px" });
  } else {
    screen.classList.add("away"); screen.classList.remove("inplace"); screen.removeAttribute("style"); // where and how small: design.css
  }
}
function theatre(on) { THEATRE = on; place(); silentFilm(); }
document.addEventListener("click", e => {
  if (!e.target.closest(".wayback")) return;
  const on = MIXNOW ? { set: MIXNOW.mix.set, room: MIXNOW.via === "room", mroom: MIXNOW.room } : current; if (!on || !on.set) return; const { set, room, mroom } = on;
  location.hash = room ? "#room" : mroom ? "#members" : setHref(SETS.indexOf(set));
  setTimeout(() => { const f = document.querySelector(`[data-slot="${set.id}"]`); if (f && f.getBoundingClientRect().bottom > innerHeight - 56) f.scrollIntoView({ block: "center" }); place(); }, 120);
});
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
   the phone is locked or you switch apps, and Mixcloud keeps going. The film plays along without its sound (filmPress and silentFilm, below). */
let AUDIO = {}; // YouTube id -> { key, secs }: each session's sound on Mixcloud
const pocket = matchMedia("(hover: none) and (pointer: coarse)");
/* a session whose film YouTube has taken down keeps its sound: "sound" in data/sets.json is its Mixcloud address, and it plays there on every screen */
const soundOf = set => AUDIO[set.id] && AUDIO[set.id].key ? AUDIO[set.id] : set.sound ? { key: set.sound, secs: set.secs } : null;
const byHand = () => Date.now() - pressed < 1500;
const viaMixcloud = set => (pocket.matches || route === "tv" || !!set.sound) && !!soundOf(set); // on a TV it's only ever the sound
/* the film player too is made before it's needed on phones, so a press on a session that only plays through YouTube starts it straight away */
let filmReady = false, filmNext = null; // filmNext: what was pressed while the player was still being made
const filmEvents = { onReady: () => { filmReady = true; const n = filmNext; filmNext = null; if (n && playing) filmLoad(n.id, n.at); }, onError: () => filmFailed(),
  onStateChange: e => { if (!playing) return; if (e.data === 0) advance(); if (e.data === 1) { filmUp(); quietBandcamp(); if (MIXNOW && mixWidget) try { mixWidget.pause(); } catch (_) {} } } };
const filmLoad = (id, at) => { if (!filmReady) { filmNext = { id, at }; return; } player.loadVideoById({ videoId: id, startSeconds: Math.floor(at) }); player.playVideo(); };
function warmFilm() {
  if (!pocket.matches || player || playing) return;
  if (mode === "loading") { setTimeout(warmFilm, 500); return; }
  if (mode !== "yt") return;
  const here = document.querySelector("[data-slot]"), set = SETS.find(s => here && s.id === here.dataset.slot && !s.sound) || roomAt(Date.now()).set;
  player = new YT.Player("yt", { videoId: set.id, playerVars: { rel: 0, modestbranding: 1, playsinline: 1 }, events: filmEvents });
}
function start(set, at, room, crate, mroom) {
  if (TV && !viaMixcloud(set)) { const r = roomAt(Date.now()); if (!viaMixcloud(r.set)) return false; set = r.set; at = r.off; room = true; crate = mroom = undefined; } // a TV never shows a film
  if (!playing && !MIXNOW) welcome();
  if (viaMixcloud(set)) {
    seen(set.id);
    if (player && player.pauseVideo) try { player.pauseVideo(); } catch (_) {}
    filmPress(set, at);
    playMix({ id: "yt-" + set.id, title: set.artist + ", Grounded (" + set.n + ")", key: soundOf(set).key, secs: soundOf(set).secs || set.secs, set }, at, !!mroom, room ? "room" : crate ? "crate:" + crate : "");
    return true;
  }
  stopMix(); quietBandcamp(); CANT = null;
  current = { set, room, crate, mroom }; seen(set.id);
  if (mode === "loading") { pending = () => { pressed = Date.now(); if (!start(set, at, room, crate, mroom)) open(yt(set.id, at), "_blank", "noopener"); }; return true; }
  if (mode !== "yt") return false;
  playing = true;
  place();
  if (!player) {
    player = new YT.Player("yt", { videoId: set.id, playerVars: { start: Math.floor(at), autoplay: 1, rel: 0, modestbranding: 1, playsinline: 1 },
      events: filmEvents });
  } else filmLoad(set.id, at);
  paintBar(); return true;
}
/* on phones and tablets the film plays silently over the Mixcloud sound. One press starts both. Both were made from the
   same file, so they share one clock: the sound leads and the film follows it. When the phone is locked the film stops and the
   sound carries on; when you come back the film catches up. A silent film doesn't interrupt other sound on an iPhone. */
document.body.insertAdjacentHTML("beforeend", '<div class="screen hide" id="film"><div id="ytFilm"></div><button class="wayback" aria-label="Back to the film" title="back to the film"></button></div>');
const filmBox = $("#film"), FILM = { p: null, ready: false, id: "", state: -1, want: false, kick: false, rested: false, began: 0, tried: 0, up: 0, loaded: 0, moved: 0, last: null, rate: 1, off: false, bad: new Set() };
let HEARD = [], heardAt = -9, pageHid = 0, pressed = 0;
try { localStorage.removeItem("grounded-film"); } catch (_) {} // the test used to be remembered on the phone
function heard(pos) { // Mixcloud only says whole seconds, rounded: the moment it changes to 100, the sound is really at 99.5. It hears of that up to a quarter of a second late, so the most forward of the last few is the closest
  const step = pos === heardAt + 1; heardAt = pos; if (!step) { HEARD = []; return; } // a jump, not a tick
  const g = pos - .5 - Date.now() / 1000; if (HEARD.length && g < Math.max(...HEARD) - .4) HEARD = []; // the sound stopped to load
  HEARD.push(g); if (HEARD.length > 8) HEARD.shift();
}
const soundAt = () => HEARD.length ? Math.max(...HEARD) + Date.now() / 1000 : null;
function filmState(s) {
  FILM.state = s; const at = Date.now();
  if (s === 1) { FILM.kick = false; FILM.up = at; if (!FILM.began) FILM.began = at; if (!FILM.want && FILM.rested && MIXNOW && MIXNOW.paused && mixWidget) try { mixWidget.play(); } catch (_) {} } // play pressed on the film
  if (s === 2) {
    if (!FILM.want) { FILM.rested = true; return; }
    setTimeout(() => { // pause pressed on the film, not the phone being locked or the page put away
      if (FILM.state === 2 && FILM.want && !FILM.kick && !document.hidden && pageHid < at - 1000 && Date.now() - at < 3000 && mixWidget) try { mixWidget.pause(); } catch (_) {}
    }, 900);
  }
}
function filmClash() { // if a phone stops the sound the moment the film starts, the sound wins: no film for the rest of this visit
  const now = Date.now(); if (!FILM.tried || !FILM.want || document.hidden || pressed > FILM.tried) return; // a press since then means a person paused it
  if (FILM.up > FILM.tried ? now - FILM.up > 2500 : now - FILM.tried > 8000) return;
  FILM.off = true; silentFilm(); if (mixWidget) try { mixWidget.play(); } catch (_) {}
}
const silentEvents = { onReady: () => { FILM.ready = true; try { FILM.p.mute(); if (FILM.want) FILM.p.playVideo(); } catch (_) {} }, onStateChange: e => filmState(e.data), onError: e => { if (!FILM.want) return; FILM.err = e.data; FILM.bad.add(FILM.id); silentFilm(); } };
function warmSilent() { // made as the page opens, muted from the start, so it's there for the press
  if (!pocket.matches || FILM.p) return;
  if (mode === "loading") { setTimeout(warmSilent, 300); return; }
  if (mode !== "yt") return;
  const here = document.querySelector("[data-slot]"), set = SETS.find(s => here && s.id === here.dataset.slot && !s.sound) || roomAt(Date.now()).set;
  FILM.p = new YT.Player("ytFilm", { videoId: set.id, playerVars: { mute: 1, rel: 0, modestbranding: 1, playsinline: 1 }, events: silentEvents });
}
function filmPress(set, at) { // the press goes to the film too, because an iPhone may not start one by itself. Muted first, so it never takes the sound away from Mixcloud
  if (!pocket.matches || TV || !byHand() || !FILM.ready || FILM.off || set.sound || FILM.bad.has(set.id)) return;
  const slot = document.querySelector(`[data-slot="${set.id}"]`), now = Date.now();
  Object.assign(FILM, { id: set.id, state: -1, want: true, kick: true, rested: false, began: 0, tried: now, up: 0, loaded: now, moved: 0, last: null, rate: 1 });
  filmOver(slot);
  try { FILM.p.mute(); FILM.p.loadVideoById({ videoId: set.id, startSeconds: Math.floor(at || 0) }); FILM.p.playVideo(); } catch (_) {}
}
function filmOver(slot) { // over its picture, or on every other page a small circle in the corner. Seen from the start: a phone, and YouTube, may not begin a film nobody can see
  filmBox.classList.remove("hide"); filmBox.classList.toggle("away", !slot); filmBox.classList.toggle("inplace", !!slot); document.documentElement.classList.toggle("film-here", !!slot);
  if (!slot) { filmBox.removeAttribute("style"); return; }
  const r = slot.getBoundingClientRect();
  Object.assign(filmBox.style, { position: "absolute", left: (r.left + scrollX) + "px", top: (r.top + scrollY) + "px", width: r.width + "px", height: r.height + "px" });
}
function silentFilm() {
  const set = MIXNOW && pocket.matches && !TV && !FILM.off && mode === "yt" ? MIXNOW.mix.set : null;
  const shows = !!set && !set.sound && !FILM.bad.has(set.id), slot = shows && document.querySelector(`[data-slot="${set.id}"]`), now = Date.now();
  if (!shows) {
    if (!filmBox.classList.contains("hide")) { filmBox.classList.add("hide"); filmBox.removeAttribute("style"); if (!playing) document.documentElement.classList.remove("film-here"); }
    if (FILM.want) { FILM.want = false; FILM.rested = false; FILM.last = null; try { FILM.p.pauseVideo(); } catch (_) {} }
    return;
  }
  const t = soundAt();
  if (FILM.p && !FILM.ready) return; // still being made
  if (FILM.id !== set.id) { // wait for the sound to be going, so the press that started it is never spent on the film
    if (MIXNOW.paused || t === null) return;
    Object.assign(FILM, { id: set.id, state: -1, want: true, kick: true, rested: false, began: 0, tried: now, up: 0, loaded: now, moved: now, last: null, rate: 1 });
    if (!FILM.p) FILM.p = new YT.Player("ytFilm", { videoId: set.id, playerVars: { start: Math.floor(t), autoplay: 1, mute: 1, rel: 0, modestbranding: 1, playsinline: 1 },
      events: silentEvents });
    else if (FILM.ready) { FILM.p.mute(); FILM.p.loadVideoById({ videoId: set.id, startSeconds: Math.floor(t) }); }
    else FILM.id = ""; // still being made: try again in a moment
  }
  filmOver(slot);
  if (!FILM.ready || FILM.id !== set.id) return;
  const p = FILM.p;
  try {
    if (!p.isMuted()) p.mute(); // the sound is Mixcloud's: two at once would echo
    if (MIXNOW.paused) { if (FILM.want) { FILM.want = false; FILM.rested = FILM.state === 2; if (!FILM.rested) p.pauseVideo(); } if (FILM.last) FILM.last.now = now; return; }
    if (!FILM.want) { FILM.want = true; FILM.kick = FILM.state !== 1; FILM.tried = now; }
    if (FILM.kick && FILM.state !== 1 && FILM.state !== 3) p.playVideo();
    if (FILM.state !== 1 || t === null || document.hidden) { if (FILM.last) FILM.last.now = now; return; }
    const at = p.getCurrentTime(), live = MIXNOW.room || MIXNOW.via === "room", L = FILM.last;
    FILM.last = { at, now };
    if (L && !live && now - FILM.moved > 4000 && (at < L.at - 3 || at > L.at + (now - L.now) / 1000 * 1.5 + 4)) { // someone moved along the film: the sound goes there too
      HEARD = []; FILM.moved = now; if (mixWidget) mixWidget.seek(Math.floor(at)); return; }
    const gap = t - at; // more than 0: the film is behind
    if (Math.abs(gap) > 2) { if (now - FILM.moved > 4000) { FILM.moved = now; FILM.last = null; FILM.rate = 1; p.setPlaybackRate(1); p.seekTo(t + .6, true); } return; }
    const rate = Math.abs(gap) > .2 ? (gap > 0 ? 1.25 : .75) : FILM.rate !== 1 && gap * (FILM.rate - 1) > .02 ? FILM.rate : 1; // a small gap closes by itself: nobody hears a silent film run a little fast
    if (rate !== FILM.rate) { FILM.rate = rate; p.setPlaybackRate(rate); }
  } catch (_) {}
}
setInterval(silentFilm, 500);
["pointerdown", "click"].forEach(k => addEventListener(k, () => { pressed = Date.now(); }, true));
document.addEventListener("visibilitychange", () => { pageHid = Date.now(); HEARD = []; FILM.last = null; if (!document.hidden && FILM.want) { FILM.kick = true; FILM.tried = pageHid; } });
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
  if (!playing && !MIXNOW) { const c = CANT = { name: failed.artist }; paintBar(); setTimeout(() => { if (CANT === c) { CANT = null; paintBar(); } }, 15000); }
}
let CANT = null; // a film someone chose that YouTube wouldn't play: the bar says so for a moment
function shareLink(i, at) { const s = SETS[i]; return location.origin + "/s/" + setKey(s) + (at > 60 ? "?t=" + Math.floor(at) : ""); }
async function share(btn) {
  const w = btn.dataset.share; let i, at = 0, title;
  if (w === "room" || w === "now") { // what you're hearing right now, from the minute you're at
    if (MIXNOW && MIXNOW.mix.set) { i = SETS.indexOf(MIXNOW.mix.set); }
    else if (playing && current) { i = SETS.indexOf(current.set); try { at = player.getCurrentTime(); } catch (_) {} }
    else { const r = roomAt(Date.now()); i = r.i; at = r.off; }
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
function advance() {
  if (current && current.mroom) { const r = mixRoomAfter("yt-" + current.set.id); if (r) { playRoomItem(r.mix, r.off); return; } }
  if (current && current.room) { const r = roomAfter(current.set.id); start(r.set, r.off, true); return; }
  if (current && current.crate) { // a crate plays through in order
    delete MINE.pos[current.set.id]; saveMine();
    if (nextInCrate(current.crate, current.set.id)) return;
  }
  if (current) { delete MINE.pos[current.set.id]; saveMine(); }
  playing = false; THEATRE = false; place(); paintBar();
}
function listenRoom(e) {
  const r = roomAt(Date.now());
  if (start(r.set, r.off, true)) e && e.preventDefault();
}
function togglePause(e) {
  if (!playing && mode === "yt") { listenRoom(e); return; }
  if (!player) return;
  e && e.preventDefault();
  const st = player.getPlayerState && player.getPlayerState();
  if (st === 1) { player.pauseVideo(); stillFrom = null; $("#barBtn").textContent = "listen"; }
  else if (current && current.room) listenRoom(e);
  else { player.playVideo(); $("#barBtn").textContent = "pause"; }
}
