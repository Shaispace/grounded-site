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
$("#wayback").addEventListener("click", () => {
  if (!current) return; const { set, room, mroom } = current;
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
   the phone is locked or you switch apps, and Mixcloud keeps going. The film plays along without its sound (silentFilm, below). */
let AUDIO = {}; // YouTube id -> { key, secs }: each session's sound on Mixcloud
const pocket = matchMedia("(hover: none) and (pointer: coarse)");
/* a session whose film YouTube has taken down keeps its sound: "sound" in data/sets.json is its Mixcloud address, and it plays there on every screen */
const soundOf = set => AUDIO[set.id] && AUDIO[set.id].key ? AUDIO[set.id] : set.sound ? { key: set.sound, secs: set.secs } : null;
/* two ways for a phone to show the film and still have sound that survives locking, each being tried on Reuben's phone first, and only on a
   page opened with that link. ?film=on: the press starts the film without its sound, and Mixcloud's sound, together (silentFilm, below).
   ?film=swap: the film plays with its own sound, and when the phone is locked Mixcloud carries on from the same place (swapOut, below) */
const FILMWAY = (/[?&]film=(on|swap)\b/.exec(location.search) || [])[1] || "", FILMTRY = !!FILMWAY;
let filmWoken = false; // a film has played here, so the next one may start by itself
const byHand = () => Date.now() - pressed < 1500;
const viaMixcloud = set => !!soundOf(set) && (!!set.sound || pocket.matches && (FILMWAY !== "swap" || mode === "link" || !byHand() && (document.hidden || !filmWoken)));
/* the film player too is made before it's needed on phones, so a press on a session that only plays through YouTube starts it straight away */
let filmReady = false, filmNext = null; // filmNext: what was pressed while the player was still being made
const filmEvents = { onReady: () => { filmReady = true; const n = filmNext; filmNext = null; if (n && playing) filmLoad(n.id, n.at); }, onError: () => filmFailed(),
  onStateChange: e => { if (!playing) return; if (e.data === 2) filmStopped = Date.now(); if (e.data === 0) advance(); if (e.data === 1) { filmWoken = true; filmUp(); quietBandcamp(); if (MIXNOW && mixWidget) try { mixWidget.pause(); } catch (_) {} } } };
const filmLoad = (id, at) => { if (!filmReady) { filmNext = { id, at }; return; } player.loadVideoById({ videoId: id, startSeconds: Math.floor(at) }); player.playVideo(); };
function warmFilm() {
  if (!pocket.matches || player || playing) return;
  if (mode === "loading") { setTimeout(warmFilm, 500); return; }
  if (mode !== "yt") return;
  const here = document.querySelector("[data-slot]"), set = SETS.find(s => here && s.id === here.dataset.slot && !s.sound) || roomAt(Date.now()).set;
  player = new YT.Player("yt", { videoId: set.id, playerVars: { rel: 0, modestbranding: 1, playsinline: 1 }, events: filmEvents });
}
function start(set, at, room, crate, mroom) {
  if (!playing && !MIXNOW) welcome();
  if (viaMixcloud(set)) {
    seen(set.id);
    if (player && player.pauseVideo) try { player.pauseVideo(); } catch (_) {}
    filmPress(set, at);
    playMix({ id: "yt-" + set.id, title: set.artist + ", Grounded (" + set.n + ")", key: soundOf(set).key, secs: soundOf(set).secs || set.secs, set }, at, !!mroom, room ? "room" : crate ? "crate:" + crate : "");
    return true;
  }
  stopMix(); quietBandcamp(); CANT = null; swapReady(set);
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
/* on phones and tablets the film plays silently over the Mixcloud sound, where its picture is on the page. Both were made from the
   same file, so they share one clock: the sound leads and the film follows it. When the phone is locked the film stops and the
   sound carries on; when you come back the film catches up. A silent film doesn't interrupt other sound on an iPhone. */
document.body.insertAdjacentHTML("beforeend", '<div class="screen hide" id="film"><div id="ytFilm"></div></div>');
const filmBox = $("#film"), FILM = { p: null, ready: false, id: "", state: -1, want: false, kick: false, rested: false, began: 0, tried: 0, up: 0, loaded: 0, moved: 0, last: null, rate: 1, off: false, bad: new Set() };
let HEARD = [], heardAt = -9, pageHid = 0, pressed = 0;
try { localStorage.removeItem("grounded-film"); } catch (_) {} // the test used to be remembered on the phone
const filmSay = t => { if (!FILMTRY) return; let el = $("#filmSay"); if (!el) { el = document.createElement("div"); el.id = "filmSay"; el.setAttribute("style", "position:fixed;left:8px;top:8px;z-index:99;background:#353231;color:#f0ece3;font:12px/1.4 Arial,sans-serif;padding:3px 8px;pointer-events:none"); document.body.appendChild(el); } if (el.textContent !== t) el.textContent = t; };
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
  FILM.off = true; silentFilm(); filmSay("film test: this phone won't play both, so sound only"); if (mixWidget) try { mixWidget.play(); } catch (_) {}
}
const silentEvents = { onReady: () => { FILM.ready = true; try { FILM.p.mute(); if (FILM.want) FILM.p.playVideo(); } catch (_) {} }, onStateChange: e => filmState(e.data), onError: e => { if (!FILM.want) return; FILM.err = e.data; FILM.bad.add(FILM.id); silentFilm(); } };
function warmSilent() { // made as the page opens, muted from the start, so it's there for the press
  if (FILMWAY !== "on" || !pocket.matches || FILM.p) return;
  if (mode === "loading") { setTimeout(warmSilent, 300); return; }
  if (mode !== "yt") return;
  const here = document.querySelector("[data-slot]"), set = SETS.find(s => here && s.id === here.dataset.slot && !s.sound) || roomAt(Date.now()).set;
  FILM.p = new YT.Player("ytFilm", { videoId: set.id, playerVars: { mute: 1, rel: 0, modestbranding: 1, playsinline: 1 }, events: silentEvents });
}
function filmPress(set, at) { // the press goes to the film too, because an iPhone may not start one by itself. Muted first, so it never takes the sound away from Mixcloud
  if (FILMWAY !== "on" || !pocket.matches || !byHand() || !FILM.ready || FILM.off || set.sound || FILM.bad.has(set.id)) return;
  const slot = document.querySelector(`[data-slot="${set.id}"]`), now = Date.now(); if (!slot) return;
  Object.assign(FILM, { id: set.id, state: -1, want: true, kick: true, rested: false, began: 0, tried: now, up: 0, loaded: now, moved: 0, last: null, rate: 1 });
  filmOver(slot);
  try { FILM.p.mute(); FILM.p.loadVideoById({ videoId: set.id, startSeconds: Math.floor(at || 0) }); FILM.p.playVideo(); } catch (_) {}
}
function filmOver(slot) { // over its picture. Seen from the start: a phone, and YouTube, may not begin a film nobody can see
  const r = slot.getBoundingClientRect(); filmBox.classList.remove("hide", "away", "waiting"); filmBox.classList.add("inplace"); document.documentElement.classList.add("film-here");
  Object.assign(filmBox.style, { position: "absolute", left: (r.left + scrollX) + "px", top: (r.top + scrollY) + "px", width: r.width + "px", height: r.height + "px" });
}
/* the other way. Mixcloud's player is woken by the same press and given this session's sound, paused. A phone lets it carry on from there */
let SWAP = null; // what was playing as a film when the phone was locked
function swapReady(set) {
  if (FILMWAY !== "swap" || !pocket.matches) return; const s = soundOf(set), b = BOX; if (!s || !b || !b.w) return;
  if (!b.woken && byHand()) { b.woken = true; b.w.play(); b.w.pause(); }
  if (b.key !== s.key) { b.key = s.key; b.has = null; b.going = false; b.w.load(s.key, false); }
}
async function swapCheck() { // is the right sound really in it yet?
  const b = BOX; if (FILMWAY !== "swap" || !playing || !b || !b.w || b.has === b.key) return;
  const key = b.key, one = p => Promise.race([p, waitFor(1500)]);
  try { if (await one(b.w.getCurrentKey()) !== key || !(await one(b.w.getDuration()) > 0)) return; await waitFor(1200); // its name changes before its sound does
    if (b.key === key && await one(b.w.getCurrentKey()) === key && await one(b.w.getDuration()) > 0) b.has = key; } catch (_) {}
}
if (FILMWAY === "swap") setInterval(swapCheck, 1000);
function swapOut() {
  const b = BOX, s = playing && current && soundOf(current.set); if (FILMWAY !== "swap" || !pocket.matches || !s || !b || !b.w || !b.woken || b.has !== s.key) return;
  let at = 0, st = -1; try { at = player.getCurrentTime() || 0; st = player.getPlayerState(); } catch (_) {}
  if (st !== 1 && st !== 3 && Date.now() - filmStopped > 1500) return; // it was paused before
  const c = current; b.going = true; // it's ready: straight to the right place, with no waiting about, because a locked phone doesn't
  playMix({ id: "yt-" + c.set.id, title: c.set.artist + ", Grounded (" + c.set.n + ")", key: s.key, secs: s.secs || c.set.secs, set: c.set }, at, !!c.mroom, c.room ? "room" : c.crate ? "crate:" + c.crate : "");
  SWAP = { set: c.set, room: c.room, crate: c.crate, mroom: c.mroom, at: Date.now(), from: at };
}
function swapBack() { // back on the page: the film again, from where the sound had got to
  const s = SWAP; SWAP = null; if (!s || !MIXNOW || !MIXNOW.mix.set) return;
  const { mix, pos, paused, room, via } = MIXNOW, went = Math.round((Date.now() - s.at) / 1000), heardOn = mix.set !== s.set || pos > s.from + 1;
  filmSay("swap test: away " + went + " s, sound " + (paused ? "paused" : heardOn ? "carried on" : "didn't move")); swapSaid = Date.now();
  if (paused && heardOn) return; // paused from the lock screen: it stays paused
  start(mix.set, pos || 0, via === "room", /^crate:/.test(via || "") ? via.slice(6) : null, !!room);
}
let filmStopped = 0, swapSaid = 0;
function silentFilm() {
  const set = MIXNOW && FILMWAY === "on" && pocket.matches && !FILM.off && mode === "yt" ? MIXNOW.mix.set : null;
  const slot = set && !set.sound && !FILM.bad.has(set.id) ? document.querySelector(`[data-slot="${set.id}"]`) : null, now = Date.now();
  if (!slot) {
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
    const gap = t - at; filmSay("film test: " + Math.abs(gap).toFixed(1) + " s " + (gap > 0 ? "behind" : "ahead")); // more than 0: the film is behind
    if (Math.abs(gap) > 2) { if (now - FILM.moved > 4000) { FILM.moved = now; FILM.last = null; FILM.rate = 1; p.setPlaybackRate(1); p.seekTo(t + .6, true); } return; }
    const rate = Math.abs(gap) > .2 ? (gap > 0 ? 1.25 : .75) : FILM.rate !== 1 && gap * (FILM.rate - 1) > .02 ? FILM.rate : 1; // a small gap closes by itself: nobody hears a silent film run a little fast
    if (rate !== FILM.rate) { FILM.rate = rate; p.setPlaybackRate(rate); }
  } catch (_) {}
}
setInterval(silentFilm, 500);
function filmTell() { // only on a phone trying the test: always says what the film is doing, so a screenshot is enough to find a fault
  if (!FILMTRY || FILM.off || Date.now() - swapSaid < 20000) return; const set = MIXNOW && MIXNOW.mix.set;
  if (FILMWAY === "swap") { const b = BOX, s = playing && current && soundOf(current.set);
    return filmSay("swap test: " + (!playing ? MIXNOW ? "sound only" : "press play" : !s ? "this one isn't on Mixcloud" : b && b.w && b.woken && b.has === s.key ? "ready to lock" : "getting ready to lock")); }
  if (!pocket.matches) return filmSay("film test on: this isn't a phone, so nothing changes here");
  if (mode !== "yt") return filmSay("film test on: YouTube's player hasn't loaded (" + mode + ")");
  if (playing) return filmSay("film test on: this one plays from YouTube, as before");
  if (!MIXNOW) return filmSay("film test on: play Alex Nut");
  if (set && FILM.bad.has(set.id)) return filmSay("film test: YouTube error " + FILM.err);
  if (!set || set.sound) return filmSay("film test: this one has no film");
  if (!document.querySelector(`[data-slot="${set.id}"]`)) return filmSay("film test: the film shows on this session's own page");
  if (MIXNOW.paused) return filmSay("film test: paused");
  if (!HEARD.length) return filmSay("film test: waiting for the sound");
  if (FILM.state !== 1) filmSay("film test: sound is on, film hasn't started (" + (FILM.ready ? "" : "not ready, ") + FILM.state + ")");
}
setInterval(filmTell, 700);
["pointerdown", "click"].forEach(k => addEventListener(k, () => { pressed = Date.now(); }, true));
document.addEventListener("visibilitychange", () => { if (document.hidden) swapOut(); else swapBack(); pageHid = Date.now(); HEARD = []; FILM.last = null; if (!document.hidden && FILM.want) { FILM.kick = true; FILM.tried = pageHid; } });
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
