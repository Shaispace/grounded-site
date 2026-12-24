/* Grounded, 4 of 8: members, tracklists, the mixes and their player, and the sessions list. */
/* ---------- tracklists: one word on each set page; members see the tracks, everyone else a note about membership ---------- */
// which of our sets a Patreon post means: by number, and by the first word of the artist's name when two share a number
function setFor(n, who) {
  const c = SETS.filter(x => x.n === n);
  return c.length < 2 ? c[0] || null : c.find(x => who && slug(x.artist).startsWith(who)) || null;
}
const tracksFor = s => TRACKS.sets.find(x => setFor(x.n, x.who) === s) || null;
/* members: signed in with Patreon in a small window, so they never leave the site */
let ME = { member: false };
async function refreshMember() { try { ME = await getJSON("/.netlify/functions/member?me"); } catch (_) { ME = { member: false }; } await loadSaved(); }
const patreonWindow = url => open(url, "patreon", "width=520,height=760,menubar=no,toolbar=no");
addEventListener("message", async e => { if (e.origin === location.origin && e.data && e.data.grounded === "member") { await refreshMember(); await loadMixes(); closePop(); go(true); } });
function tracklistHTML(s, i) {
  return `<button data-tracklist="${i}">(tracklist)</button>`;
}
async function showTracklist(i) { // members on the Listener tier see the tracks; everyone else, a note about membership
  const s = SETS[i], t = s && tracksFor(s);
  const count = t && t.count ? ", all " + (t.count < 60 ? word(t.count) : t.count) + " tracks with their timestamps," : "";
  if (ME.member && ME.tracklists && t) {
    openPop("tracklist", `<p class="mute">opening the tracklist…</p>`, false);
    try {
      const r = await getJSON("/.netlify/functions/tracklists?set=" + encodeURIComponent(t.n) + "&who=" + encodeURIComponent(t.who || ""));
      openPop("tracklist", `<p>${esc(s.artist)}, Grounded (${esc(s.n)})</p><ol class="tl">${r.tracks.map(x => `<li>${x.t != null ? `<button class="ts" data-play="${i}" data-at="${x.t}">${hms(x.t)}</button>` : `<span class="ts"></span>`}<span>${esc(x.a)}, <span class="song">${esc(x.s)}</span></span></li>`).join("")}</ol>`, false);
    } catch (_) { openPop("tracklist", `<p>The tracklist couldn't open just now. Try again in a moment.</p>`, false); }
  } else if (ME.member && t) openPop("for listener members", `<p>Thanks for being a member${ME.name ? ", " + esc(ME.name) : ""}. Full tracklists come with the Listener tier and up.</p>`, true);
  else if (t) openPop("for members", `<p>The tracklist for this session${count} is for members. It's one of the ways we keep Shai going.</p>`, true);
  else openPop("tracklist", `<p>The tracklist for this session isn't up yet.</p>`, false);
}
function heardIn(name, t) { // sets where someone else played this person's music, from the tracklists
  const key = Object.keys(TRACKS.artists || {}).find(a => a.toLowerCase() === name.toLowerCase());
  if (!key) return [];
  return [...new Set(TRACKS.artists[key].map(ref => setFor(...String(ref).split("|"))))].filter(x => x && !t.sets.includes(x));
}
/* ---------- the members' mixes: sessions and guest mixes from Patreon, played here through Mixcloud ---------- */
let MIXES = [], mixKind = "all", mixSound = "", mixQ = "";
const inMixSound = (m, snd) => !snd || (snd.newest ? MIXES.indexOf(m) < snd.newest : snd.re.test((m.genres || []).join(" ") + " " + m.title + " " + (m.about || "")));
const setItem = s => ({ id: "yt-" + s.id, set: s, title: s.artist + ", Grounded (" + s.n + ")", who: s.artist, kind: "grounded session", date: s.date, secs: s.secs, here: true, genres: (TAGS[s.id] && TAGS[s.id].genres) || [], about: s.sounds });
const keyOf = m => m.set ? m.set.id : m.id; // how a session or mix is remembered when it's saved
const itemById = id => { const s = SETS.find(x => x.id === id); return s ? setItem(s) : mixById(id) || null; };
/* every film and every mix, newest first. A film with no date yet takes the date of the one before it, so it stays in its place.
   Everyone else sees the films (and any mix that's free) */
function allItems() {
  let last = ""; const films = SETS.slice().reverse().map(s => { const it = setItem(s); if (it.date) last = it.date; else it.date = last; return it; }).reverse();
  return [...films, ...MIXES.filter(m => ME.member || m.free)].map((m, k) => ({ m, k })).sort((a, b) => String(b.m.date || "").slice(0, 10).localeCompare(String(a.m.date || "").slice(0, 10)) || a.k - b.k).map(o => o.m);
}
function mixShown() {
  const snd = SOUNDS.find(x => x.slug === mixSound), all = allItems();
  if (snd && snd.newest) return all.slice(0, snd.newest).filter(m => mixKind === "all" || m.kind === mixKind);
  return all.filter(m => (mixKind === "all" || m.kind === mixKind) && (!snd || (m.set ? inSound(m.set, snd) : inMixSound(m, snd))));
}
async function loadMixes() { try { const r = await getJSON("/.netlify/functions/mixes"); MIXES = Array.isArray(r.mixes) ? r.mixes : []; MWEEKS = new Map(); } catch (_) {} }
const mixById = id => MIXES.find(m => m.id === id);
const mixWho = title => String(title).split("|")[0].replace(/\s+(grounded live|listening session|guest mix).*$/i, "").trim() || String(title); // "Lovie Grounded Live Session" -> "Lovie"
const ytOn = s => !!((playing && current && current.set === s && player && player.getPlayerState && player.getPlayerState() === 1) || (MIXNOW && MIXNOW.mix.set === s && !MIXNOW.paused));
/* option C: every session and mix on one line (play, name, kind, length); tap the name to open its date, tags and tracklist */
const mixLine = m => m.set ? "grounded " + m.set.n : /grounded live/i.test(m.title) ? "grounded live" : /worldwide fm/i.test(m.title) ? "worldwide fm" : /barbican/i.test(m.title) ? "at the barbican" : /shai by day/i.test(m.title) ? "shai by day" : m.kind;
const rowName = m => { const t = String(m.title); // the person's name, short enough for one line; the full title shows when the line opens
  const f = t.match(/featuring\s+(.+)$/i); if (f) return f[1].replace(/\s+from\s+.+$/i, "");
  const d = t.match(/^shai by day\s*\|\s*([^|]+)/i); if (d) return d[1].trim();
  return mixWho(t).replace(/\s+(broken beat\s+)?(guest\s+)?mix$/i, "").replace(/\s+live (from|at)\s+.+$/i, "") || t; };
let openRow = ""; // the row that's open, so it stays open when the page redraws
const mixRow = (m, crate) => { // crate: the crate this row sits in, on the saved page
  const set = m.set, i = set ? SETS.indexOf(set) : -1, on = set ? ytOn(set) : !!(MIXNOW && MIXNOW.mix.id === m.id && !MIXNOW.paused), can = !!(set || m.here), id = keyOf(m);
  const name = set ? set.artist : rowName(m), genres = m.genres || [], open = openRow === (crate || "") + ":" + id;
  const inC = crate ? ` data-crate="${esc(crate)}"` : "";
  const tl = set ? (tracksFor(set) ? `<button class="btn" data-tracklist="${i}">tracklist</button>` : "") : (m.count ? `<button class="btn" data-mixtl="${esc(m.id)}">tracklist</button>` : "");
  return `<div class="mix c${on ? " on" : ""}${open ? " open" : ""}" data-row="${esc((crate || "") + ":" + id)}"><button class="mplay${can ? " pb" : " out"}" ${set ? `data-play="${i}"` : `data-mix="${esc(m.id)}"`}${inC} aria-label="${on ? "Pause" : can ? "Play" : "Open on Patreon:"} ${esc(name)}">${on ? PAUSEICON : can ? PLAYICON() : "(patreon)"}</button>`
    + `<button class="mname" data-mopen aria-expanded="${open}"><span class="v">${esc(name)}</span><span class="m"> \u00b7 ${esc(mixLine(m))}</span></button><span class="mlen">${crate ? `<button class="btn mout" data-out="${esc(crate)}|${esc(id)}" aria-label="Take ${esc(name)} out of this crate">take out</button>` : ""}${m.secs ? Math.round(m.secs / 60) + " min" : ""}</span>`
    + `<div class="mx"><span class="mtags">${m.date ? `<span>${esc(fmtDate(m.date))}</span>` : ""}${genres.map(g => `<button data-mixtag="${esc(g)}">${esc(g)}</button>`).join("")}</span><span class="macts">${ME.member ? saveButtons(id) : ""}${tl}${set ? `<a class="btn" href="${setHref(i)}">session page</a>` : ""}</span></div></div>`;
};
let mixLimit = 20; // twenty at a time, then "show more"
const mixMoreHTML = n => n > mixLimit ? `<button class="btn" data-mixmore>show more</button><span class="m">${mixLimit} of ${n}</span>` : "";
function showMixTracklist(m) { // members see every track, and pressing a time plays the mix from there
  if (!m.tracks) { openPop("for members", `<p>The tracklist for ${esc(mixWho(m.title))}'s session${m.count ? ", all " + (m.count < 60 ? word(m.count) : m.count) + " tracks," : ""} is for members. Sign in with Patreon if you're one already.</p>`, true); return; }
  openPop("tracklist", `<p>${esc(m.title)}</p><ol class="tl">${m.tracks.map(x => `<li>${x.t != null && m.key ? `<button class="ts" data-mixat="${x.t}" data-mixid="${esc(m.id)}">${hms(x.t)}</button>` : x.t != null ? `<span class="ts">${hms(x.t)}</span>` : `<span class="ts"></span>`}<span>${esc(x.a)}, <span class="song">${esc(x.s)}</span></span></li>`).join("")}</ol>`, false);
}
/* everything the members' room can play: the mixes that play here, and every Grounded set from YouTube */
const roomPool = () => [...MIXES.filter(m => m.here && m.secs > 60),
  ...SETS.map(s => ({ id: "yt-" + s.id, title: s.artist + ", Grounded (" + s.n + ")", who: s.artist, kind: "grounded session", secs: s.secs, date: s.date, set: s, here: true }))];
const roomName = x => x.who || rowName(x);
/* the members' room: every mix that plays here, back to back, shuffled afresh each Monday at 05:00 London time */
let MWEEKS = new Map();
function mixWeek(ws) {
  if (MWEEKS.has(ws)) return MWEEKS.get(ws);
  const list = roomPool(), out = [];
  if (list.length) {
    const R = rng(Math.floor(ws / 1000) + 17), end = nextWeek(ws);
    let t = ws, bag = [], last = null;
    while (t < end) {
      if (!bag.length) { // each round: every members-only mix, and about two thirds of what's free elsewhere (the YouTube sessions and free mixes),
        // with the members-only ones drawn a little nearer the front, so the room leans towards what you can't hear anywhere else
        const only = x => !x.set && !x.free;
        bag = list.filter(x => only(x) || R() < .68).map(x => ({ x, k: Math.pow(R(), 1 / (only(x) ? 1.5 : 1)) })).sort((a, b) => b.k - a.k).map(o => o.x);
        if (!bag.length) bag = list.slice();
        if (bag.length > 1 && bag[0] === last) bag.push(bag.shift()); }
      const m = bag.shift(), secs = Math.min(m.secs, (end - t) / 1000);
      out.push({ mix: m, at: t, secs }); last = m; t += secs * 1000;
    }
  }
  MWEEKS.set(ws, out);
  return out;
}
function mixRoomAt(t) {
  const w = mixWeek(weekStart(t)); if (!w.length) return null;
  let k = w.length - 1; while (k > 0 && w[k].at > t) k--;
  return { mix: w[k].mix, at: w[k].at, off: Math.max(0, (t - w[k].at) / 1000), secs: w[k].secs };
}
function mixSlotsAfter(t, n) {
  const out = []; let ws = weekStart(t);
  for (let g = 0; out.length < n && g < 3; g++, ws = nextWeek(ws)) for (const s of mixWeek(ws)) if (s.at > t && out.length < n) out.push(s);
  return out;
}
/* the Mixcloud player sits small above the playbar; the room's YouTube player stops while a mix plays */
let MIXNOW = null, mixWidget = null, mixApi = null;
document.body.insertAdjacentHTML("beforeend", '<div class="mixdock" id="mixdock" hidden><div class="grip" title="drag to move"><i></i></div><div class="mixdock-body"><div class="mixdock-top"><span class="cap" id="mixWhat"></span><button id="mixClose">(close)</button></div><div id="mixFrame"></div></div>'
  + '<button class="mixpill" id="mixPill" aria-label="Show or hide the player"><span class="disc"><svg viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="20" fill="none" stroke="currentColor" stroke-width="1"/><circle id="mpArc" cx="22" cy="22" r="20" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="0 126" transform="rotate(-90 22 22)"/><circle id="mpSun" cx="22" cy="2" r="2.6" fill="#D9581F"/></svg><span class="pp" id="mpIcon"></span></span><span class="txt"><span id="mpName"></span><span class="mute" id="mpTime"></span></span></button></div>');
/* on a phone the player tucks away into a small pill (option C): a ring with the sun dot moving round it as the mix plays.
   Tap the pill to open the player above it, drag it anywhere; it stays where you leave it */
const phone = matchMedia("(max-width: 760px)"), pillEverywhere = true; // the pill is used on computers too now
let MPILL = null; try { MPILL = JSON.parse(localStorage.getItem("grounded-mixpill") || "null"); } catch (_) {}
function paintPill() {
  if (!MIXNOW) return;
  const pos = MIXNOW.pos || 0, len = MIXNOW.mix.secs || 1, f = Math.min(1, pos / len), a = 2 * Math.PI * f - Math.PI / 2;
  const arc = $("#mpArc"); if (arc) arc.setAttribute("stroke-dasharray", (125.7 * f).toFixed(1) + " 126");
  const sun = $("#mpSun"); if (sun) { sun.setAttribute("cx", (22 + 20 * Math.cos(a)).toFixed(1)); sun.setAttribute("cy", (22 + 20 * Math.sin(a)).toFixed(1)); }
  const t = $("#mpTime"); if (t) t.textContent = hms(pos) + (MIXNOW.mix.secs ? " of " + hms(MIXNOW.mix.secs) : "");
  const ic = $("#mpIcon"), want = MIXNOW.paused ? "play" : "pause"; if (ic && ic.dataset.s !== want) { ic.dataset.s = want; ic.innerHTML = MIXNOW.paused ? PLAYICON() : PAUSEICON; }
}
function tuck(on) { const d = $("#mixdock"); d.classList.toggle("tucked", on); placeDock(); }
/* the Mixcloud player can be dragged anywhere by its handle, like the small video, and stays where you leave it */
let MDOCK = null; try { MDOCK = JSON.parse(localStorage.getItem("grounded-mixdock") || "null"); } catch (_) {}
function placeDock() {
  const d = $("#mixdock"); if (!d || d.hidden) return;
  if (pillEverywhere) { // the pill sits where it was left (bottom right at first); the player opens above or below it, across the screen
    const w = d.offsetWidth, h = d.offsetHeight, maxX = innerWidth - w - 8, maxY = innerHeight - 56 - h - 8;
    if (!MPILL) Object.assign(d.style, { left: "auto", top: "auto", right: "12px", bottom: "68px" }); // bottom right, above the playbar
    else Object.assign(d.style, { right: "auto", left: Math.min(maxX, Math.max(8, MPILL.x * maxX)) + "px", top: Math.min(maxY, Math.max(8, MPILL.y * maxY)) + "px", bottom: "auto" });
    const body = d.querySelector(".mixdock-body"), r = d.getBoundingClientRect(), above = r.top > innerHeight / 2;
    Object.assign(body.style, above ? { top: "auto", bottom: (innerHeight - r.top + 10) + "px" } : { bottom: "auto", top: (r.bottom + 10) + "px" });
    if (!phone.matches) Object.assign(body.style, { left: "auto", right: Math.max(12, Math.min(innerWidth - 432, innerWidth - r.right)) + "px" }); // on a computer the card lines up with the pill's right edge
    else Object.assign(body.style, { left: "", right: "" });
    return;
  }
  d.querySelector(".mixdock-body").removeAttribute("style"); d.style.right = "";
  if (!MDOCK) return;
  const maxX = innerWidth - d.offsetWidth - 8, maxY = innerHeight - 56 - d.offsetHeight - 8;
  Object.assign(d.style, { left: Math.min(maxX, Math.max(8, MDOCK.x * maxX)) + "px", top: Math.min(maxY, Math.max(24, MDOCK.y * maxY)) + "px", bottom: "auto" });
}
{
  const d = $("#mixdock"), grip = d.querySelector(".grip"); let from = null;
  grip.addEventListener("pointerdown", e => { e.preventDefault(); grip.setPointerCapture(e.pointerId); d.classList.add("dragging"); const r = d.getBoundingClientRect(); from = { x: e.clientX - r.left, y: e.clientY - r.top }; Object.assign(d.style, { left: r.left + "px", top: r.top + "px", bottom: "auto" }); });
  grip.addEventListener("pointermove", e => { if (!from) return; d.style.left = (e.clientX - from.x) + "px"; d.style.top = (e.clientY - from.y) + "px"; });
  const done = () => {
    if (!from) return; from = null; d.classList.remove("dragging");
    const r = d.getBoundingClientRect(), maxX = innerWidth - d.offsetWidth - 8, maxY = innerHeight - 56 - d.offsetHeight - 8;
    MDOCK = { x: Math.min(1, Math.max(0, r.left / maxX)), y: Math.min(1, Math.max(0, r.top / maxY)) };
    try { localStorage.setItem("grounded-mixdock", JSON.stringify(MDOCK)); } catch (_) {}
    placeDock();
  };
  grip.addEventListener("pointerup", done); grip.addEventListener("pointercancel", done);
  // the pill: a short press opens or closes the player, a longer move drags it
  const pill = $("#mixPill"); let pf = null;
  pill.addEventListener("pointerdown", e => { const r = d.getBoundingClientRect(); pf = { sx: e.clientX, sy: e.clientY, x: e.clientX - r.left, y: e.clientY - r.top, moved: false }; pill.setPointerCapture(e.pointerId); });
  pill.addEventListener("pointermove", e => { if (!pf) return; if (!pf.moved && Math.hypot(e.clientX - pf.sx, e.clientY - pf.sy) < 6) return;
    pf.moved = true; d.classList.add("dragging"); d.style.right = "auto"; d.style.bottom = "auto"; d.style.left = (e.clientX - pf.x) + "px"; d.style.top = (e.clientY - pf.y) + "px"; });
  const pdone = e => {
    if (!pf) return; const moved = pf.moved; pf = null; d.classList.remove("dragging");
    if (!moved) { if (e.type === "pointerup") tuck(!d.classList.contains("tucked")); return; }
    const r = d.getBoundingClientRect(), maxX = innerWidth - d.offsetWidth - 8, maxY = innerHeight - 56 - d.offsetHeight - 8;
    MPILL = { x: Math.min(1, Math.max(0, r.left / maxX)), y: Math.min(1, Math.max(0, r.top / maxY)) };
    try { localStorage.setItem("grounded-mixpill", JSON.stringify(MPILL)); } catch (_) {}
    placeDock();
  };
  pill.addEventListener("pointerup", pdone); pill.addEventListener("pointercancel", pdone);
  pill.addEventListener("click", e => e.preventDefault());
  phone.addEventListener("change", placeDock);
}
const mixcloudApi = () => mixApi || (mixApi = new Promise((ok, no) => { const s = document.createElement("script"); s.src = "https://widget.mixcloud.com/media/js/widgetApi.js"; s.onload = () => ok(window.Mixcloud); s.onerror = no; document.head.appendChild(s); }));
async function playMix(m, at, room, via) {
  if (!m || !m.key) return;
  clearTimeout(quietTimer);
  if (player && player.pauseVideo) try { player.pauseVideo(); } catch (_) {}
  quietBandcamp();
  const keepOn = !!(stillFrom && via === "room");
  playing = false; current = null; THEATRE = false; if (!keepOn) stillFrom = null; place();
  const label = room ? "the members' room" : via === "room" ? "the room" : mixWho(m.title);
  $("#mixWhat").textContent = (room || via === "room" ? label + " \u00b7 " : "") + m.title;
  $("#mpName").textContent = label;
  if (mixWidget && MIXNOW && $("#mixIframe")) { // a player is already going: load the next one into it, which works with the screen locked
    MIXNOW = { mix: m, room, via, paused: false, pos: at || 0 };
    paintBar(); markMix(); if (route === "members") go(true);
    const w = mixWidget;
    try {
      if (at > 5) try { await w.setVolume(0); } catch (_) {}
      await w.load(m.key, true);
      if (at > 5) await mixSeek(w, m, at);
      return;
    } catch (_) { mixWidget = null; } // if that fails, start a fresh player below
  }
  MIXNOW = { mix: m, room, via, paused: false, pos: at || 0 }; mixWidget = null;
  $("#mixdock").classList.remove("tucked"); let tucked = false;
  $("#mixFrame").innerHTML = `<iframe id="mixIframe" title="${esc(m.title)} on Mixcloud" width="100%" height="60" frameborder="0" allow="autoplay" src="https://player-widget.mixcloud.com/widget/iframe/?hide_cover=1&mini=1&light=1&hide_artwork=1${at > 5 ? "" : "&autoplay=1"}&feed=${encodeURIComponent(m.key)}"></iframe>`;
  $("#mixdock").hidden = false; placeDock();
  paintBar(); if (route === "members") go(true);
  try {
    const MC = await mixcloudApi(), w = MC.PlayerWidget($("#mixIframe"));
    await w.ready;
    if (!MIXNOW || MIXNOW.mix !== m) return;
    mixWidget = w;
    w.events.ended.on(() => MIXNOW && mixEnded(MIXNOW.mix)); // the same player plays one thing after another, so these follow whatever is on now
    w.events.pause.on(() => { if (MIXNOW) { MIXNOW.paused = true; paintBar(); markMix(); } });
    // once it's playing on a phone, the player tucks itself away into the pill
    w.events.play.on(() => { if (MIXNOW) { MIXNOW.paused = false; paintBar(); markMix(); } if (!tucked && pillEverywhere) { tucked = true; setTimeout(() => { if (MIXNOW && mixWidget === w) tuck(true); }, 1500); } quietBandcamp(); if (player && player.pauseVideo) try { player.pauseVideo(); } catch (_) {} });
    w.events.progress.on(pos => { if (MIXNOW && mixWidget === w) { MIXNOW.pos = pos; tryCheck(pos); } });
    if (at > 5) try { await w.setVolume(0); } catch (_) {} // joining partway: silent until it has jumped, so the start never plays
    await w.play();
    if (at > 5) await mixSeek(w, m, at);
  } catch (_) {}
}
async function mixSeek(w, m, at) { // Mixcloud ignores a jump made before the sound has started, so keep asking until it lands where the room is
  const t0 = Date.now();
  for (let k = 0; k < 20 && MIXNOW && MIXNOW.mix === m; k++) {
    const want = Math.floor(at + (Date.now() - t0) / 1000); try { await w.seek(want); } catch (_) {}
    await new Promise(ok => setTimeout(ok, 700));
    let pos = 0; try { pos = await w.getPosition(); } catch (_) {}
    if (Math.abs(pos - want) < 10) break;
  }
  try { await w.setVolume(1); } catch (_) {}
  if (MIXNOW && MIXNOW.mix === m && m.tryAt !== undefined) { let pos = 0; try { pos = await w.getPosition(); } catch (_) {} MIXNOW.tryFrom = pos; } // a members' mix in a shared crate: its minute starts now
}
function markMix() { // the mix's own button shows play or pause, without redrawing the page
  paintPill();
  document.querySelectorAll(".mplay.pb[data-mix],.mplay.pb[data-play]").forEach(b => { const on = b.dataset.mix ? !!(MIXNOW && MIXNOW.mix.id === b.dataset.mix && !MIXNOW.paused) : ytOn(SETS[+b.dataset.play]);
    b.innerHTML = on ? PAUSEICON : PLAYICON(); b.closest(".mix") && b.closest(".mix").classList.toggle("on", on); });
}
function mixEnded(m) {
  if (!MIXNOW || MIXNOW.mix !== m) return;
  if (MIXNOW.via === "room") { // the room carries on. On a phone there's no two minutes of quiet, because a locked phone won't start the sound again after silence
    const r = roomAt(Date.now() + 1500); start(r.set, r.quiet ? 0 : r.off, true); return; }
  if (MIXNOW.via && MIXNOW.via.startsWith("crate:") && nextInCrate(MIXNOW.via.slice(6), m.set ? m.set.id : m.id)) return;
  if (MIXNOW.room) { const r = mixRoomAt(Date.now() + 1500); if (r && (r.mix.set || (mixById(r.mix.id) || {}).key)) { playRoomItem(r.mix, r.off); return; } }
  stopMix();
}
function stopMix() {
  if (!MIXNOW) return;
  MIXNOW = null; mixWidget = null;
  $("#mixFrame").innerHTML = ""; $("#mixdock").hidden = true;
  paintBar(); if (route === "members") go(true);
}
function listenMixRoom() {
  if (!ME.member) { openPop("for members", `<p>The members' room plays every Grounded session and guest mix, back to back, all day. Sign in with Patreon if you're a member already.</p>`, true); return; }
  const r = mixRoomAt(Date.now());
  if (r) playRoomItem(r.mix, r.off);
}
function playRoomItem(x, off) { // a Grounded set plays in the YouTube player, a mix in the Mixcloud one
  if (x.set) { if (!start(x.set, off, false, null, true)) open(yt(x.set.id, off), "_blank", "noopener"); if (route === "members") go(true); return; }
  const m = mixById(x.id); if (m && m.key) playMix(m, off, true);
}
/* the song playing now in the members' room, from the tracklists: a lookup, nothing heavy */
const hello = () => { const h = new Date().getHours(); return h < 5 ? "Late one" : h < 12 ? "Morning" : h < 17 ? "Afternoon" : "Evening"; };
const SETTL = new Map(); // a Grounded set's tracks, fetched once for members on the Listener tier
function nowTrack(x, pos) {
  if (!x) return "";
  let list = null;
  if (x.set) {
    if (!SETTL.has(x.set.id)) { SETTL.set(x.set.id, null); const t = ME.tracklists && tracksFor(x.set);
      if (t) getJSON("/.netlify/functions/tracklists?set=" + encodeURIComponent(t.n) + "&who=" + encodeURIComponent(t.who || "")).then(r => SETTL.set(x.set.id, r.tracks || [])).catch(() => {}); }
    list = SETTL.get(x.set.id);
  } else list = (mixById(x.id) || {}).tracks;
  let hit = null; for (const t of list || []) if (t.t != null && t.t <= pos + 5) hit = t;
  return hit ? hit.a + ", " + hit.s : "";
}
function glimpseHTML() { // from the home page, a look through the door of the members' room: who's playing there now
  const r = mixRoomAt(Date.now()); if (!r) return "";
  return `<div class="lab glimpse"><span class="cap">meanwhile in the members' room</span><span class="v"><span id="gWho">${esc(roomName(r.mix))}</span><span class="mute" id="gWhat"> \u00b7 ${esc(r.mix.set ? "grounded session" : r.mix.kind)}</span></span><span class="v m">${ME.member ? `<a href="#members">(go in)</a>` : `<button data-glimpse>(what's the members' room?)</button>`}</span></div>`;
}
const nowLine = t => t ? "now playing \u00b7 " + t : ""; // the song's name, with a quiet label in front
function roomTrackHTML(r) { // the song playing now in the room: its name for Listener members, an invitation for everyone else
  if (ME.member && ME.tracklists) return esc(nowLine(nowTrack({ set: r.set }, r.off)));
  return tracksFor(r.set) ? `<button class="tease" data-tease>(what's this song?)</button>` : "";
}
const inMroom = () => !!((MIXNOW && MIXNOW.room) || (playing && current && current.mroom));
const mroomPos = r => MIXNOW && MIXNOW.room ? MIXNOW.pos : playing && current && current.mroom && player && player.getCurrentTime ? player.getCurrentTime() || 0 : r ? r.off : 0;
let bySound = false, mfindTimer = null, mfindSeq = 0;
function findMixes(q) { // one search across artists, tracklists, genres and sounds, within whichever filter is on
  q = q.trim();
  const list = $("#mixList"), say = $("#mixSay"), more = $("#mixMore"), rest = $("#mixRest"); if (!list) return;
  const shown = mixShown(); mixQ = q;
  clearTimeout(mfindTimer); const mine = ++mfindSeq;
  if (!q) { list.innerHTML = shown.slice(0, mixLimit).map(m => mixRow(m)).join("") || `<p class="empty">nothing here yet</p>`; more.innerHTML = mixMoreHTML(shown.length); say.textContent = ""; if (rest) rest.textContent = restLine(); return; }
  more.innerHTML = ""; // a search shows every match
  const sd = new Map(setDocs().map(d => [d.s, d.words])), sounds = m => SOUNDS.filter(x => !x.newest && (m.set ? inSound(m.set, x) : inMixSound(m, x))).map(x => x.name).join(" ");
  const { hits, fixed } = fuzzy(q, shown.map(m => ({ m, words: new Set([...(m.set ? sd.get(m.set) || [] : []),
    ...norm([m.title, m.kind, m.about, sounds(m), ...(m.genres || []), ...(m.artists || []), ...(m.tracks || []).map(t => t.a + " " + t.s)].join(" ")).split(" ").filter(Boolean)]) })));
  const local = hits.map(d => d.m);
  const paint = (films = [], ids = [], fixedThere = null) => { // what the full tracklists on the server found joins what's found here
    const there = shown.filter(m => !local.includes(m) && (m.set ? films.includes(m.set) : ids.includes(m.id)));
    const rows = shown.filter(m => local.includes(m) || there.includes(m)), hidden = ME.member ? 0 : MIXES.filter(m => !m.free && ids.includes(m.id)).length;
    list.innerHTML = rows.length ? rows.map(m => mixRow(m)).join("") : `<p class="empty">nothing for \u201c${esc(q)}\u201d yet</p>`;
    const meant = fixed || fixedThere;
    say.textContent = rows.length + " found" + (meant ? " \u00b7 showing \u201c" + meant + "\u201d" : "");
    if (rest) rest.textContent = hidden ? "and " + hidden + " more in the mixes for members" : restLine();
  };
  paint();
  mfindTimer = setTimeout(async () => {
    const u = encodeURIComponent(q), get = x => getJSON(x + u).catch(() => ({}));
    const [f, x] = await Promise.all([get("/.netlify/functions/tracklists?q="), get("/.netlify/functions/mixes?q=")]);
    if (mine === mfindSeq && $("#mixList")) paint((f.tracks || []).map(t => setFor(t.n, t.who)).filter(Boolean), x.ids || [], f.fixed || x.fixed || null);
  }, 350);
}
const restLine = () => { const n = MIXES.filter(m => !m.free).length; return n ? "and " + n + " mixes for members" : ""; };
