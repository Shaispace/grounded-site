/* Grounded on a TV: grounded.fm/tv, or "more" in the menu. Photos from the room fill the screen, one at a time. Each drifts slowly and fades
   into the next, and the words move to another corner with it, so nothing stays still and it can be left on all day.
   To add a photo: put it in img/ (wide, 1920 across is plenty) and add a line to "tv" in data/photos.json. "at" is the part to keep in
   sight, across and down; "words" is the corner the name goes in (tl, tr, bl or br), and grounded.fm takes the opposite one.
   Choose photos of the room and the speakers, not of one person playing: the name beside them would look like theirs.
   The sound always comes from Mixcloud, with no film.
   Press anywhere (or OK on the remote) to listen. Move the mouse, or press an arrow, and "back" and "pause" show for a moment. */
views.tv = () => ({ where: "", html: "" });
let TVHOLD = 30000; // how long each photo stays
/* some sessions are only on YouTube. While one of those is on air, the TV plays another from Mixcloud instead, chosen so that it suits the
   hour and isn't on just before or after. It starts a little way in, so that it ends as the next session begins. Everyone's TV picks the same one */
const TVSWAPS = { audio: null, at: new Map() };
function tvSwap(slot) {
  if (soundOf(slot.set)) return slot;
  if (TVSWAPS.audio !== AUDIO) { TVSWAPS.audio = AUDIO; TVSWAPS.at.clear(); }
  if (TVSWAPS.at.has(slot.at)) return { ...slot, ...TVSWAPS.at.get(slot.at) };
  const w = week(weekStart(slot.at)), k = w.findIndex(x => x.at === slot.at), long = k < 0 ? slot.set.secs : w[k].secs, h = lonHour(slot.at), R = rng(Math.floor(slot.at / 1000)), near = new Set();
  for (let j = Math.max(0, k - 4); j < Math.min(w.length, k + 5); j++) { near.add(w[j].set.id); if (j < k) near.add(tvSwap(w[j]).set.id); }
  let best = null, bs = Infinity;
  for (const s of SETS) {
    const a = soundOf(s), luck = R(); if (!a || near.has(s.id) || barred(s, h)) continue;
    const secs = a.secs || s.secs, over = secs - long, v = fromHome(partsOf(s), h) + (over < 0 ? -over / 60 : over / 300) + luck * 3;
    if (v < bs) { bs = v; best = { set: s, skip: Math.max(0, Math.round(over)) }; }
  }
  TVSWAPS.at.set(slot.at, best || {}); return { ...slot, ...best };
}
{ const onAir = roomAt, after = slotsAfter; // while the TV page is open, the room is the room as a TV plays it
  roomAt = t => { const r = onAir(t); if (!TV) return r; const x = tvSwap({ set: r.set, at: r.at }); return x.set === r.set ? r : { ...r, set: x.set, i: SETS.indexOf(x.set), skip: x.skip, off: r.off + x.skip, len: r.len + x.skip }; };
  slotsAfter = (t, n) => TV ? after(t, n).map(tvSwap) : after(t, n); }
const tvReady = () => Object.keys(AUDIO).length > 0; // the list of what's on Mixcloud comes in just after the page opens
let TV = null; // while the page is open: its parts, and where everything has got to
const TVPACE = .01; // how much of the screen's width the circle crosses in a second
function tvTurn(on) { // called by go(), on every page
  if (on === !!TV) return;
  const h = document.documentElement; h.classList.toggle("tv", on);
  if (!on) {
    clearInterval(TV.tick); clearTimeout(TV.quiet); TV.el.remove(); if (TV.lock) TV.lock.release().catch(() => {}); TV = null;
    let dark = false; try { dark = localStorage.getItem("grounded-dark") === "1"; } catch (_) {}
    turnLights(); h.classList.toggle("dark", dark); sayLights(); // back to the lights as they were
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    return;
  }
  turnLights(); h.classList.add("dark"); sayLights();
  document.body.insertAdjacentHTML("beforeend", `<div id="tv" tabindex="-1" role="region" aria-label="Grounded on a TV"><div class="tv-pics"></div>
<div class="tv-words" data-c="bl"><button class="tv-play" aria-label="listen" hidden>${PLAYICON()}</button><div class="tv-name"></div><div class="tv-sub"></div></div><div class="tv-mark" data-c="tr">${$("#brand").innerHTML}</div>
<div class="tv-way"><a href="#room">back</a><button data-tvpause>pause</button></div></div>`);
  const el = $("#tv");
  TV = { el, pics: $(".tv-pics"), words: $(".tv-words"), mark: $(".tv-mark"), name: $(".tv-name"), sub: $(".tv-sub"), play: $(".tv-play"), way: $(".tv-way"), since: Date.now(), list: [], k: 0, due: 0 };
  el.focus({ preventScroll: true });
  if (playing && current) { // a film was playing: its sound carries on from Mixcloud
    const c = current; let t = 0, st = 1; try { t = player.getCurrentTime() || 0; st = player.getPlayerState(); player.pauseVideo(); } catch (_) {}
    if (st === 2) { playing = false; place(); } else if (soundOf(c.set)) start(c.set, t, c.room, c.crate, c.mroom); else tvListen();
  }
  tvSay(); TV.tick = setInterval(tvSay, 1000); tvAwake();
  getJSON("data/photos.json").then(p => { if (!TV) return; TV.list = (p.tv || []).slice(); for (let i = TV.list.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [TV.list[i], TV.list[j]] = [TV.list[j], TV.list[i]]; } tvPhoto(); }).catch(() => {});
}
function tvNow() { // what's playing, or, before you press, who's on air
  if (MIXNOW) return { x: MIXNOW.mix, set: MIXNOW.mix.set, rest: !!MIXNOW.paused };
  return { set: roomAt(Date.now()).set, rest: true };
}
function tvListen() { // the room; or, pressed before the list has come, as soon as it's here
  TV.want = !tvReady(); if (!TV.want) { listenRoom(); return; }
  if (!TV.asked || Date.now() - TV.asked > 8000) { TV.asked = Date.now(); getJSON("/.netlify/functions/mixes?sessions").then(a => { if (!tvReady() && a && a.sessions) AUDIO = a.sessions; if (TV) tvSay(); }).catch(() => {}); }
}
function tvSay() {
  if (!TV) return;
  if (TV.want) tvListen();
  if (!MIXNOW && !tvReady() && Date.now() - TV.since < 5000) return; // who's on depends on that list
  const n = tvNow(), name = n.set ? n.set.artist : roomName(n.x), sub = n.set ? "grounded " + n.set.n : mixLine(n.x);
  if (TV.name.textContent !== name) { TV.name.textContent = name; tvFit(); }
  if (TV.sub.textContent !== sub) TV.sub.textContent = sub;
  if (TV.rest !== n.rest) { TV.rest = n.rest; TV.play.hidden = !n.rest; TV.el.classList.toggle("rest", n.rest); TV.way.lastElementChild.hidden = n.rest; }
  if (Date.now() >= TV.due && TV.list.length) tvPhoto();
}
function tvFit() { // a long name gets smaller, so it stays on one line
  if (!TV) return; const W = TV.el.clientWidth, U = Math.min(TV.el.clientHeight, W * 1.25); TV.el.style.setProperty("--u", U + "px");
  TV.name.style.fontSize = ""; const w = TV.name.offsetWidth, most = W - .12 * U; if (w > most) TV.name.style.fontSize = .12 * U * most / w + "px";
}
addEventListener("resize", tvFit);
function tvPhoto() { // the next one. It's fetched and ready before the fade starts; one that won't load is passed over
  const tv = TV, p = tv.list[tv.k++ % tv.list.length], img = new Image(), was = tv.pics.lastElementChild; tv.due = Date.now() + TVHOLD;
  if (was && tv.list.length === 1) return;
  img.alt = ""; img.style.objectPosition = p.at || "50% 50%"; img.className = "d" + tv.k % 4;
  img.onerror = () => { if (TV === tv) { tv.list = tv.list.filter(x => x !== p); tv.due = 0; } };
  img.onload = () => {
    if (TV !== tv) return; tv.due = Date.now() + TVHOLD; tv.pics.append(img); void img.offsetWidth; img.classList.add("on");
    if (was) setTimeout(() => was.remove(), 4500);
    const c = p.words || "bl", far = { bl: "tr", br: "tl", tl: "br", tr: "bl" }[c], move = () => { if (TV !== tv) return; tv.words.dataset.c = c; tv.mark.dataset.c = far; tv.el.classList.remove("moving"); };
    if (!was || tv.words.dataset.c === c) move(); else { tv.el.classList.add("moving"); setTimeout(move, 2000); }
  };
  img.src = p.src;
}
function tvPress() { // listen, or pause
  pressed = Date.now();
  const h = document.documentElement;
  if (TV.rest && !document.fullscreenElement && h.requestFullscreen) try { const f = h.requestFullscreen(); if (f) f.catch(() => {}); } catch (_) {}
  if (MIXNOW) { if (mixWidget) mixWidget.togglePlay(); } else tvListen();
  tvAwake(); setTimeout(tvSay, 60); setTimeout(tvSay, 400);
}
function tvShow(focus) { // "back" and "pause", for a few seconds
  TV.el.classList.add("awake"); if (focus && !TV.way.contains(document.activeElement)) TV.way.firstElementChild.focus();
  clearTimeout(TV.quiet); TV.quiet = setTimeout(() => { if (!TV) return; TV.el.classList.remove("awake"); TV.el.focus({ preventScroll: true }); }, 4000);
}
async function tvAwake() { // ask the screen not to go to sleep
  if (!TV || !navigator.wakeLock || document.hidden || TV.lock && !TV.lock.released) return;
  const tv = TV; try { const l = await navigator.wakeLock.request("screen"); if (TV === tv) tv.lock = l; else l.release(); } catch (_) {}
}
document.addEventListener("visibilitychange", tvAwake);
document.addEventListener("click", e => {
  const b = e.target.closest("[data-tv]"); if (b) { closePop(); try { document.documentElement.requestFullscreen().catch(() => {}); } catch (_) {} location.hash = "#tv"; return; }
  if (!TV || e.target.closest(".tv-way a")) return;
  if (TV.rest || e.target.closest("[data-tvpause]")) tvPress(); else tvShow();
});
addEventListener("mousemove", e => { if (TV && (e.movementX || e.movementY)) tvShow(); });
addEventListener("keydown", e => {
  if (!TV || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === "Escape") { location.hash = "#room"; return; }
  if (/^Arrow|^Tab$/.test(e.key)) { const [a, b] = TV.way.children, f = document.activeElement; if (e.key !== "Tab") e.preventDefault(); if (e.key !== "Tab" && !b.hidden && f === a) b.focus(); else if (e.key !== "Tab" && f === b) a.focus(); tvShow(true); return; }
  if (/^(Enter| |MediaPlayPause|MediaPlay|MediaPause)$/.test(e.key) && !(TV.way.contains(document.activeElement))) { e.preventDefault(); tvPress(); }
});
