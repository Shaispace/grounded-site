/* Grounded, 8 of 8: presses, the clock, the counting, and starting up. Loaded last. */
/* ---------- back: one step back through the pages, or up a level if arriving fresh ---------- */
let depth = 0, stepping = false;
const parent = () => route === "set" || route === "in" ? "#sets" : route === "person" || route === "played" ? "#people" : "#room";
$("#back").addEventListener("click", e => { e.preventDefault(); if (depth > 0) { stepping = true; history.back(); } else location.hash = parent(); });

/* ---------- links out (tickets, Bandcamp, Patreon) open in a new tab, so the room keeps playing ---------- */
document.addEventListener("click", e => {
  const a = e.target.closest('a[href^="http"]');
  if (a && !a.hasAttribute("data-play") && a.id !== "ring") { a.target = "_blank"; a.rel = "noopener"; }
}, true);

/* ---------- clicks: play in place when YouTube's player is available ---------- */
document.addEventListener("click", e => {
  if (e.target.closest("#ring")) { stillStart(); listenRoom(e); return; }
  if (!e.target.closest("#rug")) stillReset();
  if (e.target.closest("[data-room]")) { e.preventDefault(); stillStart(); const r = roomAt(Date.now()); if (!start(r.set, r.off, true)) open(yt(r.set.id, r.off), "_blank", "noopener"); return; }
  const p = e.target.closest("[data-play]");
  if (p && !p.dataset.at && MIXNOW && mixWidget && MIXNOW.mix.set === SETS[+p.dataset.play] && (!MIXNOW.via || MIXNOW.via === "crate:" + p.dataset.crate)) { e.preventDefault(); mixWidget.togglePlay(); return; }
  if (p && p.classList.contains("pb") && current && current.set === SETS[+p.dataset.play] && playing && player && player.getPlayerState && !current.room) {
    e.preventDefault(); const was = player.getPlayerState() === 1; togglePause(e);
    p.innerHTML = was ? PLAYICON() : PAUSEICON; p.closest(".mix") && p.closest(".mix").classList.toggle("on", !was); return; }
  if (p) { const s = SETS[+p.dataset.play], at = +p.dataset.at || 0; e.preventDefault(); if (p.closest("#pop")) closePop(); if (!start(s, at, false, p.dataset.crate || null, false)) open(yt(s.id, at), "_blank", "noopener"); return; }
  const big = e.target.closest("[data-theatre]");
  if (big) { // start it if it isn't already playing, then make it big
    e.preventDefault(); if (big.dataset.theatre === "mroom") { if (!(playing && current && current.mroom)) listenMixRoom(); if (playing && current && current.mroom) theatre(true); return; }
    const w = big.dataset.theatre, no = w === "room" ? roomAt(Date.now()).set : SETS[+w];
    if (no && no.sound) { if (w === "room") { stillStart(); listenRoom(); } else start(no, MINE.pos[no.id] || 0, false); return; } // no film to make big
    const already = playing && current && (w === "room" ? current.room : current.set === SETS[+w]);
    if (!already) { if (w === "room") listenRoom(); else start(SETS[+w], MINE.pos[SETS[+w].id] || 0, false); }
    theatre(true); return;
  }
  const mx = e.target.closest("[data-mix]");
  if (mx) { e.preventDefault(); const m = mixById(mx.dataset.mix); if (!m) return;
    if (!m.here) { open(m.url, "_blank", "noopener"); return; }
    if (!m.key) { GIFT.offer(() => openPop("for members", `<p>${esc(m.title)} is for members. Sign in with Patreon if you're one already.</p>`, true), true); return; }
    if (MIXNOW && MIXNOW.mix === m && mixWidget) { mixWidget.togglePlay(); return; }
    playMix(m, 0, false, mx.dataset.crate ? "crate:" + mx.dataset.crate : ""); return; }
  if (e.target.closest("[data-mixroom]")) { e.preventDefault(); listenMixRoom(); return; }
  if (e.target.closest("[data-glimpse]")) { e.preventDefault(); openPop("the members' room", `<p>Behind the room there's another one. It plays every Grounded session and every guest mix we've ever recorded, back to back, day and night, with the name of each song as it plays. It's for the people who keep Shai going.</p>`, true); return; }
  if (e.target.closest("[data-tease]")) { e.preventDefault(); askSong(); return; }
  if (e.target.closest("[data-offer]")) { e.preventDefault(); showOffer(); return; }
  if (e.target.closest("[data-join]")) { e.preventDefault(); patreonWindow("/.netlify/functions/member?join"); return; }
  const ev = e.target.closest("[data-event]");
  if (ev && !fine.matches) { e.preventDefault(); const x = EVENTS[+ev.dataset.event]; if (x) openPop(fmtDay(x.start).toLowerCase(), eventCardHTML(x), false); return; }
  const mtl = e.target.closest("[data-mixtl]");
  if (mtl) { e.preventDefault(); const m = mixById(mtl.dataset.mixtl); if (m) showMixTracklist(m); return; }
  const mat = e.target.closest("[data-mixat]");
  if (mat) { e.preventDefault(); const m = mixById(mat.dataset.mixid), at = +mat.dataset.mixat; closePop();
    if (MIXNOW && MIXNOW.mix === m && mixWidget) { leaveMroom(); mixWidget.seek(at); } else playMix(m, at, false); return; }
  const mtag = e.target.closest("[data-mixtag]");
  if (mtag) { e.preventDefault(); const f = $("#mfind"); if (f) { f.value = mtag.dataset.mixtag; findMixes(f.value); f.scrollIntoView({ block: "center", behavior: "smooth" }); } else location.hash = "#look-" + encodeURIComponent(mtag.dataset.mixtag); return; }
  const look = e.target.closest("[data-look]");
  if (look) { e.preventDefault(); const f = $("#mfind"); if (f) { f.value = look.dataset.look; findMixes(f.value); f.scrollIntoView({ block: "center", behavior: "smooth" }); } else location.hash = "#look-" + encodeURIComponent(look.dataset.look); return; }
  const vw = e.target.closest("[data-mixview]");
  if (vw) { e.preventDefault(); mixView = vw.dataset.mixview; try { localStorage.setItem("grounded-view", mixView); } catch (_) {} go(true); return; }
  const mk = e.target.closest("[data-mixkind]");
  if (mk) { e.preventDefault(); mixKind = mk.dataset.mixkind; mixLimit = 20; go(true); return; }
  const mo = e.target.closest("[data-mopen]");
  if (mo) { e.preventDefault(); const row = mo.closest(".mix"), open = !row.classList.contains("open"); row.classList.toggle("open", open); openRow = open ? row.dataset.row : ""; mo.setAttribute("aria-expanded", open); return; }
  if (e.target.closest('a[href="/played"]') && !(e.metaKey || e.ctrlKey || e.shiftKey)) { e.preventDefault(); location.hash = "#played"; return; }
  const nm = e.target.closest(".played li button"); // a name in the index: who brought it
  if (nm) { e.preventDefault(); const li = nm.parentNode, open = li.querySelector("em"); document.querySelectorAll(".played li em").forEach(x => x.remove());
    if (!open) { const by = new Map(); li.querySelectorAll("span a").forEach(a => by.set(a.title, by.has(a.title) && PEOPLE.has(a.title) ? "#person-" + slug(a.title) : a.getAttribute("href").replace(/^\//, "")));
      const em = document.createElement("em"); em.innerHTML = [...by].map(([who, to]) => `<a href="${esc(to)}">${esc(who)}</a>`).join(", ").replace(/, (<a [^,]*)$/, " and $1"); li.append(em); } return; }
  if (e.target.closest("[data-bysound]")) { e.preventDefault(); bySound = !bySound; $(".filters").classList.toggle("by", bySound); return; }
  if (e.target.closest("[data-whatmixes]")) { e.preventDefault(); openPop("for members", `<p>Listening sessions recorded in the room at Shai, and mixes our guests made for us. Members can play all of them, with every tracklist. It's one of the ways we keep the doors open.</p>`, true); return; }
  if (e.target.closest("[data-mixmore]")) { e.preventDefault(); mixLimit += 20; const shown = mixShown(), list = $("#mixList");
    list.insertAdjacentHTML("beforeend", shown.slice(mixLimit - 20, mixLimit).map(m => mixItem(m)).join("")); $("#mixMore").innerHTML = mixMoreHTML(shown.length); return; }
  const ms = e.target.closest("[data-mixsound]");
  if (ms) { e.preventDefault(); mixSound = mixSound === ms.dataset.mixsound ? "" : ms.dataset.mixsound; mixLimit = 20; go(true); return; }
  if (e.target.closest("#mixClose")) { e.preventDefault(); if (phone.matches) tuck(true); else stopMix(); return; } // on a phone it only puts the player away; the bar pauses
  if (e.target.closest("#veilClose")) { e.preventDefault(); theatre(false); return; }
  if (e.target.closest("[data-signin]")) { e.preventDefault(); patreonWindow("/.netlify/functions/member?login"); return; }
  const win = e.target.closest("a[data-window]");
  if (win) { e.preventDefault(); patreonWindow(win.href); return; }
  if (e.target.closest("[data-signout]")) { e.preventDefault(); fetch("/.netlify/functions/member?logout").finally(async () => { stopMix(); await refreshMember(); await loadMixes(); go(true); }); return; }
  const tl = e.target.closest("[data-tracklist]");
  if (tl) { e.preventDefault(); showTracklist(+tl.dataset.tracklist); return; }
  if (e.target.closest("#popClose") || e.target.id === "pop") { e.preventDefault(); closePop(); return; }
});
document.addEventListener("submit", e => {
  const f = e.target;
  if (f.id === "noteForm") { e.preventDefault(); sendNote(f); }
  if (f.id === "keyForm") { e.preventDefault(); try { sessionStorage.setItem("grounded-key", f.key.value.trim()); } catch (_) {} if (route === "stats") openStats(); else adminNotes(); }
});
/* the members' note: a small card over the page */
function openPop(title, body, join) { $("#pop").classList.remove("gifted"); $("#popTitle").textContent = title; $("#popBody").innerHTML = body; $("#popJoin").hidden = !join; $("#popSign").hidden = !join || ME.member; $("#pop").hidden = false; $("#popClose").focus(); }
function closePop() { $("#pop").hidden = true; }
addEventListener("keydown", e => { if (e.key !== "Escape") return; if (!$("#pop").hidden) closePop(); else if (THEATRE) theatre(false); });
$("#barBtn").addEventListener("click", e => {
  if (MIXNOW) { e.preventDefault(); if (mixWidget) mixWidget.togglePlay(); return; }
  if (mode === "loading") { e.preventDefault(); stillStart(); listenRoom(e); return; }
  if (mode !== "yt") { const r = roomAt(Date.now()); const a = document.createElement("a"); a.href = yt(r.set.id, r.off); a.target = "_blank"; a.rel = "noopener"; a.click(); return; }
  togglePause(e);
});

/* on a phone the playbar is the only player: press the name to open Mixcloud's player above it, press again to put it away */
$("#barNow").addEventListener("click", () => { if (MIXNOW && phone.matches) tuck(!$("#mixdock").classList.contains("tucked")); });

/* a line along the playbar shows how far in you are; press or drag it to move. On a computer it lies over the wavy line. The home room plays the same for everyone, so it has none;
   in the members' room, moving the line takes what's on out of the broadcast and makes it yours, and the big circle there goes back to what's on air */
$(".bar .wave").outerHTML = `<span class="line-wrap">${$(".bar .wave").outerHTML}</span>`;
$(".bar .line-wrap").insertAdjacentHTML("beforeend", '<div class="bar-seek" id="barSeek" role="slider" tabindex="0" aria-label="Where you are in the session" aria-valuemin="0"><i></i><b></b></div>');
let SEEK = null; // seconds, while a finger is on the line
const seekOver = () => MIXNOW ? (!MIXNOW.room && MIXNOW.via !== "room" && MIXNOW.mix.tryAt === undefined && mixWidget ? { secs: MIXNOW.mix.secs, pos: MIXNOW.pos || 0 } : null)
  : playing && current && !current.room && !current.mroom && player && player.getCurrentTime ? { secs: current.set.secs, pos: player.getCurrentTime() || 0 } : null;
const barOver = () => seekOver() || (!inMroom() ? null : MIXNOW ? (mixWidget ? { secs: MIXNOW.mix.secs, pos: MIXNOW.pos || 0 } : null)
  : player && player.getCurrentTime ? { secs: current.set.secs, pos: player.getCurrentTime() || 0 } : null);
function leaveMroom() { // the same sound carries on, but as something you chose
  if (!inMroom()) return;
  if (MIXNOW) { const m = MIXNOW.mix; MIXNOW.room = false; MIXNOW.via = ""; $("#mixWhat").textContent = m.title; $("#mpName").textContent = mixWho(m.title); $("#mixdock").classList.remove("inroom"); placeDock(); }
  else current.mroom = false;
  if (route === "members") go(true);
}
function paintSeek() {
  const o = barOver(), on = !!(o && o.secs), b = $("#barSeek"); $(".bar").classList.toggle("can-seek", on); if (!on) { SEEK = null; return; }
  const t = SEEK === null ? o.pos : SEEK, at = (Math.min(1, t / o.secs) * 100).toFixed(2) + "%"; b.style.setProperty("--at", at); $("#done").style.width = at; b.querySelector("b").dataset.t = hms(t);
  b.setAttribute("aria-valuemax", Math.round(o.secs)); b.setAttribute("aria-valuenow", Math.round(t)); b.setAttribute("aria-valuetext", hms(t) + " of " + hms(o.secs));
  if (SEEK !== null && phone.matches) $("#barNow").textContent = hms(t) + " of " + hms(o.secs);
}
function seekTo(t) {
  const o = barOver(); if (!o) return; t = Math.floor(Math.max(0, Math.min(o.secs - 5, t))); leaveMroom();
  if (MIXNOW) { MIXNOW.pos = t; HEARD = []; mixWidget.seek(t); } else player.seekTo(t, true);
}
{
  const b = $("#barSeek"), at = e => { const r = b.querySelector("i").getBoundingClientRect(), o = barOver(); return o ? Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * o.secs : null; };
  b.addEventListener("pointerdown", e => { SEEK = at(e); if (SEEK === null) return; b.setPointerCapture(e.pointerId); b.classList.add("held"); paintSeek(); });
  b.addEventListener("pointermove", e => { if (SEEK === null) return; SEEK = at(e); paintSeek(); });
  const up = e => { const t = SEEK; SEEK = null; b.classList.remove("held"); if (t !== null && e.type === "pointerup") seekTo(t); paintBar(); };
  b.addEventListener("pointerup", up); b.addEventListener("pointercancel", up);
  b.addEventListener("keydown", e => { const d = { ArrowRight: 30, ArrowLeft: -30 }[e.key], o = d && barOver(); if (o) { e.preventDefault(); seekTo(o.pos + d); } });
}
function paintBar() { paintBarWords(); paintSeek(); paintCard(); paintIn(); resumeSlot(); }
const notNow = name => phone.matches ? "not available right now" : name + " isn't available right now"; // on a phone there's only room for the words; the player above names it
function paintBarWords() {
  $(".bar").classList.toggle("has-player", !!MIXNOW);
  $("#barBtn").hidden = route === "room" && !playing && !MIXNOW; // on the home page the big circle is the one way to start
  if (MIXNOW) {
    const nx = MIXNOW.room ? (mixSlotsAfter(Date.now(), 1)[0] || {}).mix : null;
    const fromRoom = MIXNOW.via === "room", rn = fromRoom ? (slotsAfter(Date.now(), 1)[0] || {}).set : null;
    $("#barState").innerHTML = (MIXNOW.room || MIXNOW.via === "room" ? '<i class="dot"></i>' : "") + (MIXNOW.room ? "members" : "listening"); if (MIXNOW.room) $("#barNow").innerHTML = "<i>" + esc(roomName(MIXNOW.mix)) + "</i>"; else $("#barNow").textContent = MIXNOW.mix.title;
    $("#barNext").textContent = nx ? "next, " + roomName(nx) : rn ? "next, " + rn.artist : ""; $("#barBtn").textContent = MIXNOW.paused ? "listen" : "pause";
    if (MIXNOW.gone) { $("#barState").innerHTML = ""; $("#barNow").textContent = notNow(MIXNOW.mix.set ? MIXNOW.mix.set.artist : mixWho(MIXNOW.mix.title)); $("#barNext").textContent = "press listen to try again"; }
    return;
  }
  const r = roomAt(Date.now()), own = playing && current && !current.room;
  const s = playing && current ? current.set : r.set; // in the room, what you're hearing can end a little before or after the clock says
  $("#barState").innerHTML = playing ? (own ? "" : '<i class="dot"></i>') + "listening" : '<i class="dot onair"></i>';
  $("#barNow").innerHTML = "<i>" + esc(s.artist) + "</i>, Grounded " + esc(s.n);
  const line = [r.set, ...slotsAfter(r.at, 2).map(x => x.set)], next = line[own ? 1 : line.indexOf(s) + 1];
  $("#barNext").textContent = next ? "next, " + next.artist : "";
  if (own && current.mroom) { const nm = (mixSlotsAfter(Date.now(), 1)[0] || {}).mix; $("#barState").innerHTML = '<i class="dot"></i>members'; $("#barNext").textContent = nm ? "next, " + roomName(nm) : ""; }
  $("#barBtn").textContent = playing && player && player.getPlayerState && player.getPlayerState() === 1 ? "pause" : "listen";
  if (CANT && !playing) { $("#barState").innerHTML = ""; $("#barNow").textContent = notNow(CANT.name); $("#barNext").textContent = ""; }
}
let roomKey = "";
const BIGPLAY = '<svg class="bigplay" width="46" height="52" viewBox="0 0 16 18" aria-hidden="true"><path d="M1.57 5.1C1.6 4.76 1.62 4.23 1.69 3.88C1.76 3.54 1.87 3.26 2 3.03C2.13 2.81 2.28 2.66 2.47 2.55C2.66 2.44 2.87 2.39 3.12 2.39C3.38 2.39 3.67 2.43 4 2.55C4.33 2.66 4.82 2.91 5.11 3.05C5.4 3.19 5.54 3.28 5.76 3.39C5.97 3.51 6.19 3.62 6.4 3.73C6.62 3.85 6.83 3.96 7.05 4.08C7.26 4.19 7.48 4.31 7.69 4.42C7.91 4.54 8.12 4.66 8.33 4.78C8.54 4.91 8.75 5.03 8.96 5.16C9.16 5.29 9.37 5.42 9.58 5.55C9.78 5.68 9.99 5.81 10.19 5.95C10.39 6.08 10.6 6.22 10.8 6.35C11.01 6.48 11.12 6.54 11.42 6.74C11.71 6.94 12.25 7.28 12.56 7.54C12.87 7.81 13.09 8.06 13.25 8.33C13.41 8.59 13.5 8.84 13.51 9.11C13.52 9.38 13.46 9.65 13.32 9.93C13.18 10.21 12.95 10.49 12.65 10.77C12.35 11.05 11.8 11.4 11.5 11.6C11.21 11.8 11.08 11.84 10.87 11.96C10.66 12.07 10.44 12.19 10.23 12.3C10.02 12.41 9.8 12.52 9.59 12.64C9.37 12.75 9.16 12.86 8.95 12.98C8.74 13.1 8.53 13.22 8.32 13.34C8.11 13.47 7.91 13.6 7.7 13.73C7.5 13.86 7.3 13.99 7.1 14.13C6.9 14.27 6.7 14.41 6.5 14.54C6.3 14.68 6.1 14.82 5.9 14.95C5.7 15.08 5.57 15.19 5.29 15.35C5.01 15.5 4.55 15.75 4.22 15.86C3.89 15.97 3.59 16.03 3.32 16.02C3.06 16.01 2.82 15.93 2.63 15.8C2.44 15.68 2.3 15.5 2.19 15.27C2.07 15.05 1.99 14.78 1.94 14.45C1.88 14.12 1.86 13.62 1.85 13.29C1.83 12.96 1.84 12.75 1.83 12.48C1.82 12.21 1.8 11.93 1.78 11.66C1.76 11.39 1.74 11.11 1.71 10.84C1.69 10.57 1.66 10.29 1.64 10.02C1.62 9.75 1.59 9.47 1.57 9.2C1.56 8.93 1.54 8.66 1.53 8.38C1.52 8.11 1.51 7.84 1.51 7.56C1.51 7.29 1.51 7.01 1.52 6.74C1.52 6.47 1.53 6.19 1.54 5.92C1.55 5.65 1.55 5.44 1.57 5.1Z" fill="currentColor"/></svg>';
const onAirSlot = () => { const p = $("#joinLive"); if (!p) return; const r = roomAt(Date.now()), on = +p.dataset.i === r.i; p.hidden = !on; if (on) p.querySelector("span").textContent = "join the room, " + Math.floor(r.off / 60) + " min in"; };
function resumeSlot() { const a = $(".sp-acts > [data-at]"); if (!a) return; const set = MIXNOW ? MIXNOW.mix.set : playing && current ? current.set : null; a.hidden = !!set && set.id === $(".setp .still").dataset.slot; } // no need to carry on with what's already on
const ringSay = () => stillFrom ? "listening" : BIGPLAY;
function tick() {
  if (!SETS.length) return;
  if (playing) place();
  const r = roomAt(Date.now()), frac = Math.min(1, r.off / r.len);
  if (MIXNOW) {
    const m = MIXNOW, set = m.mix.set, at = Math.floor(m.pos || 0); // a session playing through Mixcloud keeps your place too, so you can carry on later
    if (set && !m.room && m.via !== "room" && !m.paused && m.heard && at > 60 && Math.abs(at - (MINE.pos[set.id] || 0)) >= 10) { MINE.pos[set.id] = at; saveMine(); }
    $("#done").style.width = (Math.min(1, MIXNOW.pos / (MIXNOW.mix.secs || 1)) * 100).toFixed(2) + "%"; paintPill(); }
  else if (!(playing && current && !current.room)) $("#done").style.width = (frac * 100).toFixed(2) + "%";
  else if (player && player.getCurrentTime) {
    const t = player.getCurrentTime() || 0; $("#done").style.width = (t / current.set.secs * 100).toFixed(2) + "%";
    if (t > 60 && Math.floor(t) % 10 === 0) { MINE.pos[current.set.id] = Math.floor(t); saveMine(); } // so you can carry on later
  }
  paintBar(); onAirSlot(); paintIn();
  if (route === "members") { // the members' room moves on like the room itself
    const pt = $("#ptime"), pn = peckham(); if (pt && pt.textContent !== pn) pt.textContent = pn;
    const mr = mixRoomAt(Date.now()), inRoom = inMroom();
    if (mr) {
      const pos = mroomPos(mr), len = MIXNOW && MIXNOW.room ? MIXNOW.mix.secs : mr.secs;
      const mp = $("#mPos"); if (mp) mp.textContent = hms(pos);
      const mt = $("#mTrack"); if (mt) mt.textContent = nowLine(nowTrack(MIXNOW && MIXNOW.room ? MIXNOW.mix : mr.mix, pos));
      const arc = $("#marc"); if (arc) arc.setAttribute("stroke-dasharray", (1376 * Math.min(1, pos / (len || 1))).toFixed(1) + " 1376");
      const key = "m" + mr.at;
      if (!inRoom && roomKey && roomKey !== key && roomKey[0] === "m") { roomKey = key; go(true); return; }
      roomKey = key;
    }
  }
  if (route === "room") {
    const arc = $("#arc"); if (arc) arc.setAttribute("stroke-dasharray", (1376 * Math.min(1, (roomHeard(r).off ?? r.off) / r.len)).toFixed(1) + " 1376");
    const pt = $("#ptime"), pn = pt && peckham(); if (pt && pt.textContent !== pn) pt.textContent = pn;
    const h = roomHeard(r), pos = $("#rPos"); if (pos) pos.textContent = hms(h.off === null ? r.off : h.off);
    const rt = $("#rTrack"); if (rt && ME.member && ME.tracklists) rt.textContent = h.off === null ? "" : nowLine(nowTrack({ set: r.set }, h.off));
    else if (rt) { const h = roomTrackHTML(r); if (rt.said !== h) { if (rt.said !== undefined) rt.innerHTML = h; rt.said = h; } } // today's free name goes when its song ends
    const gw = $("#gWho"), gm = gw && mixRoomAt(Date.now()); if (gm) { gw.textContent = roomName(gm.mix); $("#gWhat").textContent = " \u00b7 " + (gm.mix.set ? "grounded session" : gm.mix.kind); }
    const ring = $("#ring"); if (ring) ring.href = yt(r.set.id, r.off);
    const key = String(r.at), ending = playing && current && current.room && current.set !== r.set && r.off < 60; // the last few seconds of a film are still playing: let it finish in its place
    if (ending) return;
    if (roomKey && key !== roomKey) { roomKey = key; go(true); return; } // a set has ended or begun
    roomKey = key;
    const say = $("#say"), sv = ringSay(); if (say && say.dataset.v !== sv) { say.dataset.v = sv; say.innerHTML = sv; }
    paintStill();
  }
}

/* ---------- counting, kindly: how the site is used, with no cookies, no ids and nothing about the person ----------
   This browser remembers only the day, week and month it last said hello, so each person counts once a day, once a
   week and once a month. Listening is counted in minutes. A listen is half a minute or more of one session or mix, once
   a day for each person; it also counts as chosen when they pressed play on that one, rather than hearing it come round
   in a room. For that it remembers what it heard today and the last day it listened. Counts go in a small batch every fifteen minutes and when the
   page is put away. Nobody is counted who asks browsers not to track them, and nor are you two once you open #stats. */
const COUNT = { q: [], mins: {}, off: false };
try { COUNT.off = navigator.doNotTrack === "1" || navigator.globalPrivacyControl === true || localStorage.getItem("grounded-nocount") === "1" || /^(localhost|127\.)/.test(location.hostname); } catch (_) {}
const note = (e, x) => { if (!COUNT.off) COUNT.q.push({ e, ...x }); };
function sayHello() { // once a day: who's new, who's back from an earlier week, members, phone or computer, how they arrived
  if (COUNT.off) return;
  let m = {}; try { m = JSON.parse(localStorage.getItem("grounded-count") || "{}"); } catch (_) {}
  const d = today(), wk = weekStart(Date.now()), mo = d.slice(0, 7), ev = { day: m.day !== d, week: m.week !== wk, month: m.month !== mo };
  if (!ev.day && !ev.week && !ev.month) return;
  let ref = ""; try { const r = document.referrer && new URL(document.referrer).hostname; if (r && r !== location.hostname) ref = r.replace(/^www\./, ""); } catch (_) {}
  const src = new URLSearchParams(location.search).get("from") || ""; // a link like grounded.shaispace.com/?from=table shows up by name
  note("hello", { ...ev, fresh: !m.first, back: !!m.first && m.first < wk, member: !!ME.member, phone: matchMedia("(max-width: 760px)").matches, h: new Date().getHours(), ref, src });
  try { localStorage.setItem("grounded-count", JSON.stringify({ day: d, week: wk, month: mo, first: m.first || wk })); } catch (_) {}
}
function hearing() { // what's playing now: what kind, its name, and whether it was chosen. A mix's one minute to try isn't a listen
  const name = s => s.artist + ", Grounded (" + s.n + ")", own = (rooms, id, crate) => !rooms && !(crate && ROLLED === id);
  if (MIXNOW && !MIXNOW.paused) { const { mix: m, room, via } = MIXNOW, inRoom = room || via === "room";
    return { k: room ? "members' room" : via === "room" ? "the room" : m.set ? "a session" : "mix", id: m.set ? name(m.set) : m.title, pos: MIXNOW.pos || 0, own: own(inRoom, m.set ? m.set.id : m.id, /^crate:/.test(via || "")), taste: m.tryAt !== undefined }; }
  if (!MIXNOW && playing && current && player && player.getPlayerState && player.getPlayerState() === 1) return { k: current.room ? "the room" : current.mroom ? "members' room" : "a session", id: name(current.set), pos: player.getCurrentTime ? player.getCurrentTime() || 0 : 0, own: own(current.room || current.mroom, current.set.id, current.crate) };
  return null;
}
let TURN = null; // what's been on, and for how many seconds
setInterval(() => {
  const h = COUNT.off ? null : hearing(), now = Date.now();
  if (!h || h.taste) { if (TURN) TURN.at = 0; return; }
  const key = h.id + (h.own ? "\u0001own" : "");
  if (!TURN || TURN.key !== key) { TURN = { key, secs: 0, at: now, pos: h.pos, done: false }; return; }
  if (TURN.at && h.pos !== TURN.pos) TURN.secs += Math.min(70, (now - TURN.at) / 1000); // the sound is really moving. A page put away only looks once a minute
  TURN.at = now; TURN.pos = h.pos;
  if (TURN.secs >= 30 && !TURN.done) { TURN.done = true; countListen(h); }
}, 5000);
function countListen(h) {
  const d = today(); let m = {}; try { m = JSON.parse(localStorage.getItem("grounded-heard") || "{}"); } catch (_) {}
  if (m.last !== d) note("ear", { gap: m.last ? Math.max(1, Math.round((Date.parse(d) - Date.parse(m.last)) / 864e5)) : 0 }); // someone listening today, and how many days since they last did (0: never before)
  if (m.day !== d) m = { last: d, day: d, all: [], own: [] };
  const all = !m.all.includes(h.id), own = h.own && !m.own.includes(h.id);
  if (all) m.all.push(h.id); if (own) m.own.push(h.id);
  if (all || own) note("play", { id: h.id, all, own });
  try { localStorage.setItem("grounded-heard", JSON.stringify(m)); } catch (_) {}
}
setInterval(() => { // a minute of listening: what kind, which session or mix, and the hour in the listener's own day
  if (COUNT.off) return;
  const { k, id } = hearing() || {};
  if (!k) return;
  const key = [k, id, new Date().getHours()].join("\u0001"); COUNT.mins[key] = (COUNT.mins[key] || 0) + 1;
}, 60 * 1000);
function flush(leaving) {
  if (COUNT.off) return;
  const ev = COUNT.q.splice(0);
  for (const [key, m] of Object.entries(COUNT.mins)) { const [k, id, h] = key.split("\u0001"); ev.push({ e: "listen", k, id, h: +h, m }); }
  COUNT.mins = {};
  if (!ev.length) return;
  const body = JSON.stringify({ ev });
  if (leaving && navigator.sendBeacon) try { if (navigator.sendBeacon("/.netlify/functions/stats", new Blob([body], { type: "application/json" }))) return; } catch (_) {}
  fetch("/.netlify/functions/stats", { method: "POST", headers: { "content-type": "application/json" }, body, keepalive: true }).catch(() => {});
}
setInterval(() => flush(false), 15 * 60 * 1000);
addEventListener("pagehide", () => flush(true));
document.addEventListener("visibilitychange", () => { if (document.hidden) flush(true); });
const ACTS = [["[data-tease]", "what's this song"], ["[data-glimpse]", "members' room glimpse"], ["[data-tracklist],[data-mixtl]", "tracklist"], ["[data-signin]", "sign in"],
  ["[data-join]", "become a member"], ["[data-mixroom]", "members' room"], ["#ring,[data-room]", "listen to the room"], ["[data-play]", "play a session"], ["[data-mix]", "play a mix"],
  ["[data-event]", "event card"], ["[data-keep]", "save"], ["[data-sendnow],[data-copylink]", "send a crate"], ["[data-playcrate]", "play a crate"], ["[data-into]", "add to a crate"], ["[data-theatre]", "watch bigger"], ["[data-full],#barFull", "full screen"], ["#mixPill", "mix pill"], ["#barBtn", "playbar"],
  [".po a,.po button", "passed on"], ["a[href*='tickettailor']", "tickets"], ["a[href*='chat.whatsapp']", "join the circle"], ["#rug", "leave a stone"], ["[data-mixtag]", "genre tag"],
  ["[data-mixkind],[data-mixsound],[data-mixview]", "filter"], ["[data-look]", "suggestion"]];
document.addEventListener("click", e => { for (const [sel, a] of ACTS) if (e.target.closest(sel)) { note("act", { a }); return; } }, true);
document.addEventListener("submit", e => { if (e.target.id === "noteForm") note("act", { a: "leave a note" }); if (e.target.id === "newCrate") note("act", { a: "make a crate" }); }, true);
document.addEventListener("change", e => { if (e.target.id === "mfind") { const q = e.target.value.trim(); if (q.length > 1) note("find", { q }); } }, true); // what people look for
/* #stats: the numbers, for you two, behind the same key as the notebook; drawn by stats.js, loaded only here */
function openStats() {
  const box = $("#statsPage"); if (!box) return;
  let key = ""; try { key = sessionStorage.getItem("grounded-key") || ""; } catch (_) {}
  if (!key) { box.innerHTML = `<form id="keyForm" class="find"><span class="cap">key</span><input name="key" type="password" autocomplete="off"><button class="cap">open</button></form>`; return; }
  try { localStorage.setItem("grounded-nocount", "1"); } catch (_) {} COUNT.off = true; COUNT.q = []; COUNT.mins = {}; // your own visits stay out of the numbers
  const run = () => window.groundedStats && window.groundedStats(box, { key, esc, word, forget: () => { try { sessionStorage.removeItem("grounded-key"); } catch (_) {} openStats(); } });
  if (window.groundedStats) return run();
  const s = document.createElement("script"); s.src = "stats.js"; s.onload = run; s.onerror = () => { box.innerHTML = `<p class="empty">(the numbers couldn't open just now)</p>`; }; document.head.appendChild(s);
}

/* ---------- start ---------- */
async function getJSON(u) { const r = await fetch(u); if (!r.ok) throw new Error(u); return r.json(); }
async function boot() {
  // first what the room needs, all at once; the page opens as soon as these are in
  const opt = u => getJSON(u).catch(() => null);
  let parts, latest, D, ph, tg;
  [SETS, EVENTS, SHELF, PLAYED, parts, latest, D, ph, tg] = await Promise.all([
    getJSON("data/sets.json"), opt("data/events.json"), opt("data/passed-on.json"), opt("data/played.json"), opt("data/dayparts.json"),
    opt("/.netlify/functions/latest"), opt("data/dates.json"), opt("data/photos.json"), opt("data/tags.json")]);
  EVENTS = EVENTS || []; const places = ((SHELF || []).find(r => r.places) || {}).places || 0; SHELF = (SHELF || []).filter(r => r.ok === true && r.by && r.face && (r.records || []).length); /* only people who have said yes */ SHELF.soon = Math.max(0, places - SHELF.length); /* empty circles for those still to come */ PLAYED = PLAYED || {};
  Object.entries((parts && parts.parts) || {}).forEach(([id, p]) => { const l = (p.parts || [p.part]).filter(x => PARTS[x] !== undefined); if (l.length) { DAYPARTS[id] = l; if (p.only) ONLY.add(id); } });
  if (Array.isArray(latest)) { const known = new Set(SETS.map(s => s.id)); SETS = [...latest.filter(s => !known.has(s.id)), ...SETS]; }
  const dates = (D && D.dates) || {}; SETS.forEach(s => { if (dates[s.id] && !s.date) s.date = dates[s.id]; });
  if (ph && Array.isArray(ph.row)) PHOTOS = ph.row;
  TAGS = (tg && tg.sets) || {};
  WEEKS = new Map(); MWEEKS = new Map(); LEARNT = new Map(); TAUGHT = null;
  const cancelled = () => { const bare = v => String(v || "").replace(/^ev_/, ""), gone = new Set((PLAYED.cancelled || []).map(bare)); EVENTS = EVENTS.filter(e => !gone.has(bare(e.id)) && !gone.has(bare(String(e.url || "").split("/").pop()))); }; // nights that were called off
  cancelled(); PEOPLE = buildPeople();
  lookOutside(); setInterval(lookOutside, 10 * 60 * 1000);
  go(); warmSilent(); setInterval(tick, 1000); setInterval(paintLight, 60 * 1000); setInterval(paintInk, 50);
  // then everything else, side by side, filling in as it arrives
  const sound = opt("/.netlify/functions/mixes?sessions").then(audio => { AUDIO = (audio && audio.sessions) || {}; SETDOCS = null; // on phones, both players are made ready for the first press, the one the room needs now first
    const [one, two] = viaMixcloud(roomAt(Date.now()).set) ? [warmMix, warmFilm] : [warmFilm, warmMix]; one(); setTimeout(two, 1500); });
  const [posts, tickets, stones, tracks] = await Promise.all([opt("/.netlify/functions/patreon"), opt("/.netlify/functions/tickets"), opt("/.netlify/functions/stones"), opt("/.netlify/functions/tracklists"), sound, refreshMember(), loadMixes()]);
  if (tracks && Array.isArray(tracks.sets)) TRACKS = tracks;
  if (stones && Array.isArray(stones.stones)) { STONES = stones.stones; STONES_LIVE = true; }
  if (Array.isArray(posts)) { POSTS = posts; LIVE = true; }
  if (Array.isArray(tickets) && tickets.length) {
    // keep the hand-written details (who's playing, a nicer title) for events we already list
    const mine = new Map(EVENTS.map(e => [String(e.url).split("/").pop(), e]));
    EVENTS = tickets.map(e => { const k = mine.get(String(e.url).split("/").pop()) || mine.get(String(e.id).replace(/^ev_/, "")); return k ? { ...e, ...k, start: e.start, about: e.about } : e; });
    cancelled();
  }
  MWEEKS = new Map(); PEOPLE = buildPeople();
  const busy = document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
  if (!busy) go(true);
  sayHello(); setTimeout(() => flush(false), 20 * 1000); // the first count goes soon, so today's numbers fill in
}
addEventListener("hashchange", () => { if (stepping) { stepping = false; depth = Math.max(0, depth - 1); } else depth++; go(); });
addEventListener("resize", () => { place(); silentFilm(); placeDock(); });
paintLight();
loadYT();
boot().catch(() => { $("#view").innerHTML = '<p class="empty">(the room could not open just now — try again in a moment)</p>'; });
