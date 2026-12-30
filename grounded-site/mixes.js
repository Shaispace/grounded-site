/* Grounded, 4 of 8: members, tracklists, the mixes and their player, and the sessions list. */
/* ---------- tracklists: one word on each set page; members see the tracks, everyone else a note about membership ---------- */
// which of our sets a Patreon post means: by number, and by the first word of the artist's name when two share a number
function setFor(n, who) {
  if (n === "054" && /^moses/i.test(who || "")) n = "057"; // Moses Day is 057; the Patreon tracklist was first titled 054
  const c = SETS.filter(x => x.n === n);
  return c.length < 2 ? c[0] || null : c.find(x => who && slug(x.artist).startsWith(who)) || null;
}
const tracksFor = s => TRACKS.sets.find(x => setFor(x.n, x.who) === s) || null;
/* members: signed in with Patreon in a small window, so they never leave the site */
let ME = { member: false };
async function refreshMember() { try { ME = await getJSON("/.netlify/functions/member?me"); } catch (_) { ME = { member: false }; } await loadSaved(); }
const patreonWindow = url => FROMICON ? location.assign(url) : open(url, "patreon", "width=520,height=760,menubar=no,toolbar=no");
addEventListener("message", async e => { if (e.origin === location.origin && e.data && e.data.grounded === "member") { await refreshMember(); await loadMixes(); closePop();
  if (e.data.joined && ME.member) { if (route !== "members") location.hash = "#members"; else go(true); openPop("welcome", `<p>Thank you${ME.name ? ", " + esc(ME.name) : ""}. You're in. Every song, every tracklist and every mix is open to you now.</p>`, false); }
  else go(true); } });
/* "become a member", wherever it's pressed, leads to the offer on the members page; Patreon only opens to take the payment */
function showOffer() {
  closePop(); const there = () => { const k = $(".keepopen"); if (k) k.scrollIntoView({ block: "center", behavior: "smooth" }); };
  if (route === "members") there(); else { location.hash = "#members"; setTimeout(there, 400); }
}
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
  else if (t) GIFT.offer(() => openPop("for members", `<p>The tracklist for this session${count} is for members. It's one of the ways we keep Shai going.</p>`, true), true);
  else openPop("tracklist", `<p>The tracklist for this session isn't up yet.</p>`, false);
}
function heardIn(name, t) { // sets where someone else played this person's music, from the tracklists
  const key = Object.keys(TRACKS.artists || {}).find(a => a.toLowerCase() === name.toLowerCase());
  if (!key) return [];
  return [...new Set(TRACKS.artists[key].map(ref => setFor(...String(ref).split("|"))))].filter(x => x && !t.sets.includes(x));
}
/* ---------- the members' mixes: sessions and guest mixes from Patreon, played here through Mixcloud ---------- */
let MIXES = [], mixKind = "all", mixSound = "", mixQ = "";
const inMixSound = (m, snd) => !snd || (snd.newest ? isNew(m, snd.newest) : snd.re.test((m.genres || []).join(" ") + " " + (m.was || m.title) + " " + (m.about || "")));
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
  if (snd && snd.newest) { const k = all.filter(m => isNew(m, snd.newest)); return (k.length ? k : all.slice(0, 3)).filter(m => mixKind === "all" || m.kind === mixKind); } // a quiet spell still shows the latest few
  return all.filter(m => (mixKind === "all" || m.kind === mixKind) && (!snd || (m.set ? inSound(m.set, snd) : inMixSound(m, snd))));
}
/* guest mixes are numbered by themselves, the first one ever made being 1, so two by the same person can be told apart */
function numberGuests() {
  MIXES.filter(m => m.kind === "guest mix").sort((a, b) => String(a.date).localeCompare(String(b.date))).forEach((m, i) => { m.was = m.title; m.line = "guest mix " + (i + 1); m.title = rowName(m) + " | Guest Mix " + (i + 1); });
}
async function loadMixes() { try { const r = await getJSON("/.netlify/functions/mixes"); MIXES = Array.isArray(r.mixes) ? r.mixes : []; numberGuests(); MWEEKS = new Map(); MPARTS = new Map(); } catch (_) {} }
const mixById = id => MIXES.find(m => m.id === id);
const mixWho = title => String(title).split("|")[0].replace(/\s+(grounded live|listening session|guest mix).*$/i, "").trim() || String(title); // "Lovie Grounded Live Session" -> "Lovie"
const ytOn = s => !!((playing && current && current.set === s && player && player.getPlayerState && player.getPlayerState() === 1) || (MIXNOW && MIXNOW.mix.set === s && !MIXNOW.paused));
/* option C: every session and mix on one line (play, name, kind, length); tap the name to open its date, tags and tracklist */
const mixLine = m => m.line ? m.line : m.set ? "grounded " + m.set.n : /grounded live/i.test(m.title) ? "grounded live" : /worldwide fm/i.test(m.title) ? "worldwide fm" : /barbican/i.test(m.title) ? "at the barbican" : /shai by day/i.test(m.title) ? "shai by day" : m.kind;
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
    + `<button class="mname" data-mopen aria-expanded="${open}"><span class="v">${esc(name)}</span><span class="m"> \u00b7 ${esc(mixLine(m))}</span>${rowSound(m) ? `<span class="snd">${esc(rowSound(m))}</span>` : ""}</button><span class="mlen">${crate ? `<button class="btn mout" data-out="${esc(crate)}|${esc(id)}" aria-label="Take ${esc(name)} out of this crate">take out</button>` : ""}${can ? `<button class="mfull" data-full="${esc(id)}"${inC} aria-label="Open ${esc(name)} full screen" title="open full screen">${FULLICON}</button>` : ""}${m.secs ? Math.round(m.secs / 60) + " min" : ""}</span>`
    + `<div class="mx"><span class="mtags">${m.date ? `<span>${esc(fmtDate(m.date))}</span>` : ""}${genres.map(g => `<button data-mixtag="${esc(g)}">${esc(g)}</button>`).join("")}</span><span class="macts">${can ? `<button class="btn" data-full="${esc(id)}"${inC}>full screen</button>` : ""}${ME.member ? saveButtons(id) : ""}${tl}${set ? `<a class="btn" href="${setHref(i)}">session page</a>` : ""}</span></div></div>`;
};
const rowSound = m => (m.set ? String(m.about || "") : (m.genres || []).slice(0, 3).join(", ")).toLowerCase();
/* the same list as pictures: a wall of faces */
let mixView = "list"; try { if (localStorage.getItem("grounded-view") === "pictures") mixView = "pictures"; } catch (_) {}
function wallTile(m, note) {
  const i = m.set ? SETS.indexOf(m.set) : -1, name = m.set ? m.set.artist : rowName(m), pic = m.set ? thumb(m.set.id) : m.picture;
  return `<${m.set ? `a href="${setHref(i)}"` : `button data-mix="${esc(m.id)}"`} class="face">${pic ? `<img src="${esc(pic)}" alt="" loading="lazy">` : `<span class="noface"></span>`}<span class="fname">${esc(name)}</span><span class="mute">${esc(note || m.line || rowSound(m) || mixLine(m))}</span></${m.set ? "a" : "button"}>`;
}
const mixItem = m => mixView === "pictures" ? wallTile(m) : mixRow(m);
let mixLimit = 20; // twenty at a time, then "show more"
const mixMoreHTML = n => n > mixLimit ? `<button class="btn" data-mixmore>show more</button><span class="m">${mixLimit} of ${n}</span>` : "";
function showMixTracklist(m) { // members see every track, and pressing a time plays the mix from there
  if (!m.tracks) { GIFT.offer(() => openPop("for members", `<p>The tracklist for ${esc(mixWho(m.title))}'s session${m.count ? ", all " + (m.count < 60 ? word(m.count) : m.count) + " tracks," : ""} is for members. Sign in with Patreon if you're one already.</p>`, true), true); return; }
  openPop("tracklist", `<p>${esc(m.title)}</p><ol class="tl">${m.tracks.map(x => `<li>${x.t != null && m.key ? `<button class="ts" data-mixat="${x.t}" data-mixid="${esc(m.id)}">${hms(x.t)}</button>` : x.t != null ? `<span class="ts">${hms(x.t)}</span>` : `<span class="ts"></span>`}<span>${esc(x.a)}, <span class="song">${esc(x.s)}</span></span></li>`).join("")}</ol>`, false);
}
/* everything the members' room can play: the mixes that play here, and every Grounded set from YouTube */
const roomPool = () => [...MIXES.filter(m => m.here && m.secs > 60),
  ...SETS.map(s => ({ id: "yt-" + s.id, title: s.artist + ", Grounded (" + s.n + ")", who: s.artist, kind: "grounded session", secs: s.secs, date: s.date, set: s, here: true }))];
const roomName = x => x.who || rowName(x);
/* the parts of the day a mix suits: chosen by hand, else learned from its genres, else the same as that person's Grounded sets */
let MPARTS = new Map();
function mixParts(x) {
  if (x.set) return partsOf(x.set);
  if (DAYPARTS[x.id]) return DAYPARTS[x.id];
  if (!MPARTS.has(x.id)) {
    const who = slug(rowName(x)), own = (x.genres || []).length ? [] : SETS.filter(s => slug(s.artist) === who);
    MPARTS.set(x.id, own.length ? [...new Set(own.flatMap(partsOf))] : learnParts(soundWords((x.genres || []).join(" "))));
  }
  return MPARTS.get(x.id);
}
/* the members' room: back to back, following London's day like the main room, and drawn afresh each Monday at 05:00.
   It leans towards what you can't hear anywhere else: a little over half the turns go to members-only mixes, the rest to YouTube sessions and free mixes.
   Nothing plays twice within a day, or at the same time of day twice in one week.
   And nobody is on here within three hours of being on the listen page, even with a different recording */
const APART = 3 * 3600e3, APARTFROM = Date.UTC(2026, 11, 28, 5); // the weeks before this one stay as they were
const facesOf = x => String(roomName(x)).replace(/^worldwide fm with\s+|\s+live vocal set$/gi, "").split(/\s*(?:,|&|\band\b)\s*/i).filter(Boolean).map(n => slug(SAME[n.toLowerCase()] || n)); // "Jianbo & Kojay" is two people
function onListen(ws) { // everyone on the listen page that week, and either side of it, with when they start and finish
  return [weekStart(ws - 3 * 86400e3), ws, nextWeek(ws)].flatMap(week).map(o => ({ from: o.at, to: o.at + o.secs * 1000, faces: facesOf({ who: o.set.artist }) }))
    .filter(o => o.to > ws - APART && o.from < nextWeek(ws) + APART);
}
let MWEEKS = new Map();
function mixWeek(ws) {
  if (MWEEKS.has(ws)) return MWEEKS.get(ws);
  const list = roomPool(), out = [];
  if (list.length) {
    const R = rng(Math.floor(ws / 1000) + 17), end = nextWeek(ws), plays = new Map();
    const again = lastWeek(ws, mixWeek, x => x.mix.id);
    const who = x => slug(roomName(x)), apart = ws >= APARTFROM; // from this week on, nobody comes round again within three turns, even with a different recording
    const heard = apart ? onListen(ws) : [], faces = new Map(list.map(x => [x, facesOf(x)])), lasts = x => Math.min(lenIn(x.set || x, ws) * 1000, end - t);
    let around = []; const clash = x => around.some(o => o.from < t + lasts(x) + APART && o.faces.some(f => faces.get(x).includes(f)));
    let t = ws, last = null;
    while (t < end) {
      around = heard.filter(o => o.to > t - APART && o.from < t + 2 * APART + 3600e3); // only those anywhere near this turn
      const near = apart ? out.slice(-3).map(o => who(o.mix)) : [];
      const h = lonHour(t), rare = R() < .57; let best = null, bs = Infinity; // rare: this turn goes to something members-only
      for (const x of list) {
        const p = plays.get(x.id) || [], r = R();
        if (x === last || p.some(q => t - q.t < 20 * 3600e3 || circ(q.h, h) < 3)) continue;
        const v = fromHome(mixParts(x), h) + again(x.id, h) + p.length * 3 + ((!x.set && !x.free) === rare ? 0 : 50) + (near.includes(who(x)) ? 80 : 0) + (clash(x) ? 200 : 0) + r * 4;
        if (v < bs && !barred(x.set || x, h)) { bs = v; best = x; }
      }
      if (!best) { const others = list.filter(x => x !== last && !barred(x.set || x, h)), clear = others.filter(x => !clash(x)), free = clear.length ? clear : others; best = free[Math.floor(R() * free.length)] || list[0]; }
      const secs = Math.min(lenIn(best.set || best, ws), (end - t) / 1000);
      out.push({ mix: best, at: t, secs }); last = best;
      if (!plays.has(best.id)) plays.set(best.id, []);
      plays.get(best.id).push({ t, h });
      t = Math.round(t + secs * 1000);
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
const mixRoomAfter = id => { const r = mixRoomAt(Date.now()); return r && follow(r, mixSlotsAfter(r.at, 4), id, x => x.mix.id); };
/* the Mixcloud player sits small above the playbar; the room's YouTube player stops while a mix plays */
let MIXNOW = null, mixWidget = null, mixApi = null;
document.body.insertAdjacentHTML("beforeend", '<div class="mixdock" id="mixdock" hidden><div class="grip" title="drag to move"><i></i></div><div class="mixdock-body"><div class="mixdock-top"><span class="cap" id="mixWhat"></span><button id="mixClose">(close)</button></div><div id="mixFrame"></div></div>'
  + '<button class="mixpill" id="mixPill" aria-label="Show or hide the player"><span class="disc"><svg viewBox="0 0 44 44" aria-hidden="true"><path transform="translate(1.3 1.3) scale(1.29375)" d="M25.36 4.25C25.67 4.81 26.91 6.2 27.58 7.21C28.25 8.22 28.92 9.21 29.38 10.3C29.83 11.39 30.17 12.57 30.33 13.74C30.49 14.91 30.47 16.14 30.32 17.31C30.18 18.48 29.86 19.64 29.47 20.75C29.08 21.86 28.58 22.96 27.97 23.96C27.35 24.96 26.62 25.95 25.78 26.77C24.93 27.59 23.93 28.32 22.89 28.88C21.85 29.45 20.69 29.87 19.54 30.15C18.38 30.43 17.16 30.57 15.97 30.56C14.78 30.56 13.55 30.41 12.4 30.12C11.25 29.82 10.1 29.36 9.06 28.8C8.02 28.23 7.02 27.51 6.16 26.71C5.3 25.9 4.51 24.96 3.89 23.96C3.27 22.97 2.79 21.84 2.45 20.72C2.12 19.6 1.95 18.41 1.88 17.24C1.81 16.08 1.86 14.89 2.03 13.74C2.2 12.59 2.46 11.42 2.89 10.33C3.31 9.24 3.88 8.16 4.57 7.22C5.26 6.28 6.11 5.4 7.03 4.67C7.95 3.94 9 3.32 10.08 2.85C11.15 2.38 12.32 2.04 13.48 1.84C14.64 1.65 15.85 1.6 17.02 1.67C18.19 1.74 19.39 1.92 20.52 2.28C21.64 2.64 23.17 3.66 23.75 3.83C24.33 4.01 24.5 3.68 23.99 3.34C23.48 2.99 21.84 2.16 20.69 1.76C19.54 1.36 18.3 1.06 17.08 .94C15.85 .82 14.58 .87 13.35 1.05C12.13 1.24 10.88 1.57 9.73 2.05C8.59 2.54 7.45 3.19 6.47 3.97C5.49 4.74 4.6 5.7 3.87 6.71C3.13 7.71 2.53 8.85 2.05 10C1.58 11.14 1.23 12.36 1.02 13.58C.8 14.8 .72 16.06 .78 17.3C.84 18.55 1.04 19.82 1.39 21.03C1.74 22.24 2.24 23.47 2.9 24.57C3.56 25.66 4.4 26.72 5.34 27.59C6.28 28.46 7.4 29.2 8.54 29.78C9.68 30.36 10.92 30.78 12.15 31.09C13.39 31.4 14.67 31.59 15.95 31.63C17.23 31.67 18.55 31.59 19.81 31.32C21.06 31.04 22.34 30.59 23.48 29.99C24.63 29.39 25.73 28.6 26.68 27.72C27.63 26.84 28.49 25.81 29.19 24.73C29.89 23.65 30.45 22.45 30.86 21.23C31.27 20.02 31.52 18.73 31.65 17.45C31.78 16.18 31.78 14.86 31.63 13.58C31.47 12.29 31.19 10.97 30.72 9.76C30.25 8.54 29.63 7.28 28.8 6.29C27.98 5.31 26.33 4.2 25.76 3.86C25.18 3.52 25.06 3.69 25.36 4.25Z" fill="currentColor"/><circle id="mpArc" cx="22" cy="22" r="20" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="0 126" transform="rotate(-90 22 22)"/><circle id="mpSun" cx="22" cy="2" r="2.6" fill="#D9581F"/></svg><span class="pp" id="mpIcon"></span></span><span class="txt"><span id="mpName"></span><span class="mute" id="mpTime"></span></span></button></div>');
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
/* one press is enough on a phone. A phone only lets a player make sound if it's there and ready at the moment of the press, and Mixcloud
   never starts by itself on a phone. So on phones and tablets one Mixcloud player is made quietly when the page opens, a press wakes it
   straight away, and it's kept for everything after: each mix is loaded into it, and stopping only puts it out of sight */
let BOX = null; // on phones: { w: the player once it's ready, ready: a promise of it, key: what's in it, woken: pressed at least once, going: what's in it has begun, has: the mix whose sound is certainly in it, again: what the next press does after giving up, cueing: on its way to starting }
const mixSrc = (key, auto) => `https://player-widget.mixcloud.com/widget/iframe/?hide_cover=1&mini=1&light=${isDark() ? 0 : 1}&hide_artwork=1${auto ? "&autoplay=1" : ""}&feed=${encodeURIComponent(key)}`;
function mixBox(key) {
  if (BOX) return BOX;
  const b = BOX = { w: null, key, has: key, again: null, woken: false, going: false, cueing: false };
  $("#mixdock").classList.add("waiting"); $("#mixdock").inert = !MIXNOW;
  $("#mixFrame").innerHTML = `<iframe id="mixIframe" title="Mixcloud" width="100%" height="60" frameborder="0" allow="autoplay" src="${mixSrc(key)}"></iframe>`;
  b.ready = (async () => {
    const MC = await mixcloudApi(), w = MC.PlayerWidget($("#mixIframe")); await w.ready;
    const toggle = w.togglePlay; w.togglePlay = () => b.cueing ? Promise.resolve() : b.again ? b.again() : toggle(); // a second press while it's getting ready changes nothing
    hearMix(w, b); b.w = w; return w;
  })();
  b.ready.catch(() => { if (BOX === b) { BOX = null; mixApi = null; } }); // Mixcloud couldn't be reached: the next press tries again
  return b;
}
function warmMix() { // with what's in the room, if its sound is on Mixcloud, as that's the likeliest press
  if (!pocket.matches || BOX || MIXNOW) return;
  const now = soundOf(roomAt(Date.now()).set), any = now || Object.values(AUDIO).find(a => a && a.key); if (any) mixBox(any.key);
}
/* the sound that was asked for never came. What's in the player may be another session, so it's never played: a fresh player is made with only
   the right one in it, the bar says "listen", and the next press tries again from the same place */
function boxGiveUp(m, at, live, t0, tries = 0) {
  const old = BOX, { room, via } = MIXNOW, hold = { togglePlay: () => again(), play: () => again(), pause: () => Promise.resolve(), seek: () => Promise.resolve() };
  const again = () => { if (BOX) BOX.again = null; return playMix(m, live ? at + (Date.now() - t0) / 1000 : MIXNOW ? MIXNOW.pos : at, room, via); };
  if (old && old.w) try { old.w.pause(); } catch (_) {}
  cueNow++; BOX = null; mixWidget = hold; HEARD = []; MIXNOW.pos = at || 0; MIXNOW.paused = true; MIXNOW.gone = true; // gone: the bar says it isn't available
  const b = mixBox(m.key); b.again = again;
  b.ready.then(w => { if (mixWidget === hold) mixWidget = w; }).catch(() => {});
  // the fresh one may have been made while Mixcloud still wasn't answering: until its sound is there, make another now and then, less and less often
  const waiting = () => BOX === b && b.again && MIXNOW && MIXNOW.mix === m && MIXNOW.paused;
  if (tries < 6) setTimeout(async () => {
    if (!waiting() || b.w && await Promise.race([b.w.getDuration(), waitFor(1500)]) > 0 || !waiting()) return;
    boxGiveUp(m, live ? at : MIXNOW.pos, live, t0, tries + 1);
  }, 5000 * 1.8 ** tries);
  paintBar(); markMix();
}
/* the same on a computer, where each press can make its own player */
function deskGiveUp(now) {
  if (MIXNOW !== now) return; const { mix, room, via } = now, live = room || via === "room", t0 = Date.now(), from = now.pos || 0;
  const again = () => playMix(mix, live ? from + (Date.now() - t0) / 1000 : now.pos, room, via), none = () => Promise.resolve();
  cueNow++; HEARD = []; $("#mixFrame").innerHTML = ""; mixWidget = { togglePlay: again, play: again, pause: none, seek: none };
  now.paused = now.gone = true; paintBar(); markMix();
}
async function deskWatch(now) { // twenty seconds on and still no sound, or any length for it: it isn't coming
  await waitFor(20000); if (MIXNOW !== now || now.paused || now.heard) return;
  const len = mixWidget && await Promise.race([mixWidget.getDuration(), waitFor(1500)]).catch(() => 0);
  if (!(len > 0) && MIXNOW === now && !now.paused && !now.heard) deskGiveUp(now);
}
async function boxPlay(m, at, live) {
  const b = mixBox(m.key), mine = ++cueNow, t0 = Date.now(), at0 = at; b.cueing = true; b.again = null;
  const go = w => {
    mixWidget = w;
    if (b.key === m.key && b.has === m.key && b.going) { b.cueing = false; w.seek(Math.floor(at || 0)); return w.play(); }
    if (b.key === m.key && b.has === m.key && !(at > 5)) { b.woken = true; b.cueing = false; return w.play(); }
    if (!b.woken) { w.play(); w.pause(); b.woken = true; } // the press wakes the player; the sound itself starts once the right mix, and the right minute, is in it
    else w.pause();
    if (b.key !== m.key) { b.key = m.key; b.has = null; b.going = false; w.load(m.key, false); } // not told to play yet: until the new sound arrives, Mixcloud would play the one before
    return cueMix(w, m, at, live, mine).then(ok => { if (ok === false && mine === cueNow && MIXNOW && MIXNOW.mix === m) boxGiveUp(m, at0, live, t0); }).finally(() => { if (mine === cueNow) b.cueing = false; });
  };
  try {
    const early = !b.w, w = b.w || await Promise.race([b.ready, waitFor(20000)]); if (mine !== cueNow || !MIXNOW || MIXNOW.mix !== m) return;
    if (!w) { boxGiveUp(m, at0, live, t0); return; } // Mixcloud's player never opened
    if (early && live) at += (Date.now() - t0) / 1000; // the room moved on while the player was being made
    await go(w); if (early) b.woken = false; // pressed before the player was there: the phone may not have counted it
    await waitFor(1500);
    if (mine === cueNow && MIXNOW && MIXNOW.mix === m && !MIXNOW.paused && await w.getIsPaused()) { b.woken = false; MIXNOW.paused = true; paintBar(); markMix(); } // it didn't start: say so, so the next press starts it
    else if (mine === cueNow && !b.going) { await waitFor(15000); if (mine === cueNow && BOX === b && !b.going && MIXNOW && MIXNOW.mix === m && !MIXNOW.paused) boxGiveUp(m, at0, live, t0); } // playing, it says, but no sound has come
  } catch (_) { b.cueing = false; }
}
let tuckSoon = false; // the player tucks itself away into the pill once it's playing
function hearMix(w, b) { // the same player plays one thing after another, so these follow whatever is on now
  const on = () => MIXNOW && mixWidget === w;
  w.events.ended.on(() => { if (on() && !(b && b.cueing)) { if (b) b.going = false; mixEnded(MIXNOW.mix); } });
  w.events.buffering.on(() => { HEARD = []; });
  w.events.pause.on(() => { HEARD = []; if (on() && !(b && b.cueing) && !MIXNOW.swap) { MIXNOW.paused = true; paintBar(); markMix(); filmClash(); silentFilm(); } });
  w.events.play.on(() => {
    if (b && (b.cueing || !on())) return;
    if (WELCOME) comeUp(x => { const p = w.setVolume(x); if (p && p.catch) p.catch(() => {}); }, 1);
    if (MIXNOW) { MIXNOW.paused = false; paintBar(); markMix(); }
    if (tuckSoon && pillEverywhere) { tuckSoon = false; setTimeout(() => { if (on()) tuck(true); }, 1500); }
    quietBandcamp(); if (player && player.pauseVideo) try { player.pauseVideo(); } catch (_) {}
  });
  w.events.progress.on((pos, len) => { if (!on() || MIXNOW.swap || (b && b.cueing)) return; if (b && pos > 0 && len > 0) { b.going = true; b.woken = true; } MIXNOW.pos = pos; if (pos > 0 && len > 0) MIXNOW.heard = true; heard(pos); tryCheck(pos); });
}
async function playMix(m, at, room, via) {
  if (!m || !m.key) return;
  if (!playing && !MIXNOW) welcome();
  if (player && player.pauseVideo) try { player.pauseVideo(); } catch (_) {}
  quietBandcamp();
  const keepOn = !!(stillFrom && via === "room");
  playing = false; current = null; THEATRE = false; if (!keepOn) stillFrom = null; place();
  const label = room ? "the members' room" : via === "room" ? "the room" : mixWho(m.title);
  $("#mixWhat").textContent = (room || via === "room" ? label + " \u00b7 " : "") + m.title;
  $("#mpName").textContent = label; $("#mixdock").classList.toggle("inroom", !!room);
  const same = !!MIXNOW && MIXNOW.mix.key === m.key; HEARD = [];
  if (pocket.matches) {
    if (!MIXNOW) { $("#mixdock").classList.add("tucked"); tuckSoon = false; } // Mixcloud's player stays out of sight: the bar does everything
    MIXNOW = { mix: m, room, via, paused: false, pos: at || 0 };
    const going = boxPlay(m, at, !!(room || via === "room")); // first, while the press still counts
    $("#mixdock").hidden = false; $("#mixdock").inert = false; placeDock(); paintBar(); markMix(); if (route === "members") go(true);
    return going;
  }
  if (mixWidget && MIXNOW && $("#mixIframe") && (same || !(at > 5))) { // a player is already going: load the next one into it, which works with the screen locked
    MIXNOW = { mix: m, room, via, paused: false, pos: at || 0 };
    paintBar(); markMix(); if (route === "members") go(true);
    const w = mixWidget, now = MIXNOW; deskWatch(now);
    try {
      if (same) { cueNow++; w.seek(Math.floor(at || 0)); await w.play(); }
      else { now.swap = true; w.pause(); w.load(m.key, false); const ok = await cueMix(w, m, at, false, 0, true).finally(() => { now.swap = false; }); if (ok === false) deskGiveUp(now); }
      return;
    } catch (_) { mixWidget = null; } // if that fails, start a fresh player below
  }
  MIXNOW = { mix: m, room, via, paused: false, pos: at || 0 }; mixWidget = null;
  $("#mixdock").classList.remove("tucked"); tuckSoon = true;
  const now = MIXNOW; deskWatch(now);
  $("#mixFrame").innerHTML = `<iframe id="mixIframe" title="${esc(m.title)} on Mixcloud" width="100%" height="60" frameborder="0" allow="autoplay" src="${mixSrc(m.key, !(at > 5))}"></iframe>`;
  $("#mixdock").hidden = false; placeDock();
  paintBar(); if (route === "members") go(true);
  try {
    const MC = await mixcloudApi(), w = MC.PlayerWidget($("#mixIframe"));
    await w.ready;
    if (!MIXNOW || MIXNOW.mix !== m) return;
    mixWidget = w;
    hearMix(w);
    if (at > 5) await cueMix(w, m, at, !!(room || via === "room")); else await w.play();
  } catch (_) { mixApi = null; deskGiveUp(now); }
}
/* joining a mix partway: Mixcloud drops a jump made before it knows how long the mix is, and its volume does nothing until the sound
   has begun (never, on an iPhone). So wait for the length, jump, and only then press play: the opening is never heard */
const waitFor = ms => new Promise(ok => setTimeout(ok, ms));
let cueNow = 0;
async function cueMix(w, m, at, live, turn, swap) { // swap: another mix was in this player a moment ago. // live: a room keeps moving while the player gets ready
  const mine = turn || ++cueNow, t0 = Date.now(), b = BOX && BOX.w === w ? BOX : null, on = () => mine === cueNow && mixWidget === w && !!MIXNOW && MIXNOW.mix === m;
  const soon = p => Promise.race([p, waitFor(1500)]); // a player that has fallen over never answers
  const known = async ms => { for (const end = Date.now() + ms; on() && Date.now() < end; await waitFor(60)) if (await soon(w.getCurrentKey()) === m.key && await soon(w.getDuration()) > 0) return on(); return false; };
  const jump = () => Promise.race([w.seek(Math.floor(at + (live ? (Date.now() - t0) / 1000 : 0))), waitFor(2500)]);
  const begin = () => { if (b) b.cueing = false; if (MIXNOW) MIXNOW.swap = false; return w.play(); };
  // now and then Mixcloud says it knows the length while the old sound is still in place, and the jump goes with it: once it's playing, look where it is, and jump again if it's at the beginning
  const landed = async () => { for (let k = 0, good = 0; on() && k < 60 && good < 12; k++, await waitFor(100)) {
    if (MIXNOW.paused || await w.getIsPaused()) { good = 0; continue; }
    const pos = await w.getPosition(); if (!on()) return;
    if (pos < 10) { good = 0; if (k % 5 === 0) await jump(); } else good++;
  } };
  // is the new sound itself in the player? Its name changes first, and for a moment the old length stays beside it. So the length must have gone blank since, or have held for a second. Until then, anything still sounding is the one before: hush it
  const arrived = async ms => { let blank = false, since = 0;
    for (const end = Date.now() + ms; on() && Date.now() < end; await waitFor(60)) {
      if (await soon(w.getIsPaused()) === false && on()) w.pause();
      if (await soon(w.getCurrentKey()) !== m.key) { since = 0; continue; }
      if (!(await soon(w.getDuration()) > 0)) { blank = true; since = 0; continue; }
      since = since || Date.now(); if (blank || Date.now() - since > 1000) return on();
    } return false; };
  // a kept player that hasn't been given the right sound still holds the one before: ask once more, and if it still doesn't come, play nothing
  let here;
  if (swap || b && b.has !== m.key) { here = await arrived(8000); if (!here && on()) { w.load(m.key, false); here = await arrived(8000); } if (!here) return on() ? false : undefined; if (b) b.has = m.key; }
  else here = await known(5000);
  if (here) { if (at > 5) await jump(); if (on()) await begin(); }
  else if (on()) { await begin(); if (await known(15000) && at > 5) await jump(); } // a browser that won't load any sound until play is pressed
  const there = at > 15 ? landed().catch(() => {}) : null;
  if (there && m.tryAt !== undefined) await there;
  if (on() && m.tryAt !== undefined) { let pos = 0; try { pos = await w.getPosition(); } catch (_) {} MIXNOW.tryFrom = pos; } // a members' mix in a shared crate: its minute starts now
}
function markMix() { // the mix's own button shows play or pause, without redrawing the page
  paintPill();
  document.querySelectorAll(".mplay.pb[data-mix],.mplay.pb[data-play]").forEach(b => { const on = b.dataset.mix ? !!(MIXNOW && MIXNOW.mix.id === b.dataset.mix && !MIXNOW.paused) : ytOn(SETS[+b.dataset.play]);
    b.innerHTML = on ? PAUSEICON : PLAYICON(); b.closest(".mix") && b.closest(".mix").classList.toggle("on", on); });
}
function mixEnded(m) {
  if (!MIXNOW || MIXNOW.mix !== m) return;
  if (m.set && !MIXNOW.room && MIXNOW.via !== "room") { delete MINE.pos[m.set.id]; saveMine(); } // heard to the end: next time it starts from the beginning
  if (MIXNOW.via === "room") { // the room carries on
    const r = roomAfter(m.set && m.set.id); start(r.set, r.off, true); return; }
  if (MIXNOW.via && MIXNOW.via.startsWith("crate:") && nextInCrate(MIXNOW.via.slice(6), m.set ? m.set.id : m.id)) return;
  if (MIXNOW.room) { const r = mixRoomAfter(m.id); if (r && (r.mix.set || (mixById(r.mix.id) || {}).key)) { playRoomItem(r.mix, r.off); return; } }
  stopMix();
}
function stopMix() {
  if (!MIXNOW) return;
  MIXNOW = null; mixWidget = null; HEARD = []; silentFilm(); cueNow++;
  if (BOX) { BOX.cueing = false; if (BOX.w) BOX.w.pause(); $("#mixdock").inert = true; } else $("#mixFrame").innerHTML = ""; // on phones it's kept, ready for the next press
  $("#mixdock").hidden = true;
  paintBar(); if (route === "members") go(true);
}
function listenMixRoom() {
  if (!ME.member) { GIFT.offer(() => openPop("for members", `<p>The members' room plays every Grounded session and guest mix, back to back, all day. Sign in with Patreon if you're a member already.</p>`, true), true); return; }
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
    if (!SETTL.has(x.set.id)) { const t = ME.tracklists && tracksFor(x.set); if (t) SETTL.set(x.set.id, null);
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
/* the room as this listener hears it. A film paused for a while, or a laptop that slept, falls behind the clock, and the time and the
   song's name go with what's playing, not with the clock. off is null while something other than the session on air is playing */
function roomHeard(r) {
  const film = !MIXNOW && playing && current && current.room, mix = MIXNOW && MIXNOW.via === "room", set = film ? current.set : mix ? MIXNOW.mix.set : null;
  if (!set) return r;
  if (set !== r.set) return { ...r, off: null };
  let t = 0; try { t = film ? player.getCurrentTime() : MIXNOW.pos; } catch (_) {}
  return t > 0 ? { ...r, off: Math.min(t, r.len) } : r; // not going yet: the clock
}
const nowLine = t => t ? "now playing \u00b7 " + t : ""; // the song's name, with a quiet label in front
/* everyone gets one song's name a day. It stays up for as long as that song plays */
let FREE = null; try { FREE = JSON.parse(localStorage.getItem("grounded-free") || "null"); } catch (_) {}
const freeNow = r => FREE && FREE.day === today() && FREE.id === r.set.id && r.off >= FREE.from && (FREE.to == null || r.off < FREE.to) ? FREE : null;
const songOffer = first => openPop(ME.member ? "for listener members" : "for members", `<p>${first}${ME.member ? "The name of every song as it plays, and the full tracklist for every session, come with the Listener tier."
  : "Members see the name of every song as it plays, every tracklist, and the members' room: every session and guest mix, all day and night."}</p>`, true);
async function askSong() {
  const used = "You've had today's song name. There's another tomorrow. ";
  if (FREE && FREE.day === today()) return GIFT.offer(() => songOffer(used));
  const page = route === "in" && IN && IN.set && inOn(IN), r = page ? { set: IN.set, off: inPos(IN) } : roomHeard(roomAt(Date.now())), t = tracksFor(r.set); if (!t || r.off === null) return songOffer("");
  try {
    const x = await getJSON("/.netlify/functions/tracklists?free&set=" + encodeURIComponent(t.n) + "&who=" + encodeURIComponent(t.who || "") + "&at=" + Math.floor(r.off));
    if (x.used) return GIFT.offer(() => songOffer(used));
    if (!x.song) return openPop("what's this song", "<p>We don't have a name for this moment. Ask again when the next song starts.</p>", false);
    FREE = { ...x.song, id: r.set.id, day: today() }; try { localStorage.setItem("grounded-free", JSON.stringify(FREE)); } catch (_) {}
    const el = $("#rTrack"); if (el) el.innerHTML = trackHTML(r); paintSong();
  } catch (_) { openPop("what's this song", "<p>That didn't work. Try again in a moment.</p>", false); }
}
const roomTrackHTML = at => trackHTML(roomHeard(at));
function trackHTML(r) { // the song playing now, in the room or on a session's own page: its name for Listener members, an invitation for everyone else
  if (r.off === null) return "";
  if (ME.member && ME.tracklists) return esc(nowLine(nowTrack({ set: r.set }, r.off)));
  const f = freeNow(r); if (f) return `${esc(nowLine(f.a + ", " + f.s))}<span class="onus">one a day, on us</span>`;
  return tracksFor(r.set) ? `<button class="tease" data-tease>(what's this song?)</button>` : "";
}
const inMroom = () => !!((MIXNOW && MIXNOW.room) || (playing && current && current.mroom));
const mroomPos = r => MIXNOW && MIXNOW.room ? MIXNOW.pos : playing && current && current.mroom && player && player.getCurrentTime ? player.getCurrentTime() || 0 : r ? r.off : 0;
/* a few words for each sound: how it feels, what's in it, and three people whose music you'll find there */
const SOUNDSAY = {
  "drift": ["Slow, spacious music for doing very little. Ambient, harp, deep listening and long, quiet jazz.", ["Alice Coltrane", "Nala Sinephro", "Laraaji"]],
  "soul-jazz": ["Warm, human and close. The heart of what we share. Soul, gospel, R&B and jazz in most of its forms.", ["D'Angelo", "Erykah Badu", "Lauryn Hill"]],
  "lift": ["For when you want to move, or the room needs waking up. House, highlife, afrobeat, broken beat and hip hop.", ["Moodymann", "Kaytranada", "Larry Heard"]],
  "rooted": ["Music that carries a place with it. Brazil, Ethiopia, Nigeria, the desert blues, and folk from all over.", ["Mulatu Astatke", "Tinariwen", "Fela Kuti"]],
  "experimental": ["For when you want to be surprised. Dub, free jazz, spoken word, and things that don't sit neatly anywhere.", ["Klein", "Dean Blunt", "Sun Ra"]]
};
const listed = l => l.length < 2 ? l.join("") : l.slice(0, -1).join(", ") + " and " + l[l.length - 1];
const lookBtn = a => `<button class="look" data-look="${esc(a)}">${esc(a)}</button>`;
const soundSay = () => { const s = SOUNDSAY[mixSound]; return s ? `<div class="sound-say"><p>${esc(s[0])}</p><p class="mute">Good if you love ${listed(s[1].map(lookBtn))}.</p></div>` : ""; };
/* the search box suggests one thing at a time; pressing return on an empty box looks for it */
const TRY = ["a slow morning", "spiritual jazz", "desert blues", "Cleo Sol", "a late night", "gospel", "Alice Coltrane", "D'Angelo"];
let tryAt = Math.floor(Math.random() * TRY.length), tryFrom = 0;
function firstTry() { // each time the page opens it starts with what suits the listener's own time of day; in between, wherever it had got to
  const h = new Date().getHours(), k = TRY.indexOf(h >= 5 && h < 12 ? "a slow morning" : h >= 21 || h < 5 ? "a late night" : "");
  if (k >= 0) tryAt = k;
  tryFrom = Date.now(); return TRY[tryAt];
}
setInterval(() => { const f = $("#mfind"); if (!f || Date.now() - tryFrom < 3500 || f.value || document.hidden || document.activeElement === f || matchMedia("(prefers-reduced-motion: reduce)").matches) return; tryAt = (tryAt + 1) % TRY.length; f.placeholder = TRY[tryAt]; }, 4000);
/* "a slow morning", "late night": a time of day, answered from the parts of the day each session suits */
const TIMES = [[/^(waking up|early morning|an? early start)$/, "waking"], [/^(an? )?(slow |sunday )?morning$/, "morning"], [/^(an? )?(slow |sunday )?afternoon$/, "afternoon"], [/^(an? |the )?(early )?evening$/, "golden"], [/^(an? )?late night$|^night$/, "late"], [/^(the )?small hours$/, "night"]];
const timeOf = q => (TIMES.find(([re]) => re.test(norm(q))) || [])[1];
/* you might also like: whoever turns up most often in the tracklists of the sessions just found */
function alsoLike(q, rows) {
  const found = new Set(rows.map(m => m.set).filter(Boolean)), nq = norm(q), out = [];
  if (!found.size) return "";
  Object.entries(TRACKS.artists || {}).forEach(([a, refs]) => {
    if (/ ft\.?\b| feat|&|\/|,| x /i.test(a) || norm(a).includes(nq) || nq.includes(norm(a))) return;
    const inn = new Set(refs.map(r => setFor(...String(r).split("|"))).filter(Boolean)), k = [...inn].filter(s => found.has(s)).length;
    if (k && inn.size > 1) out.push([a, k, inn.size]);
  });
  const l = out.sort((a, b) => b[1] - a[1] || b[2] - a[2] || a[0].localeCompare(b[0])).slice(0, 3).map(x => x[0]);
  return l.length > 1 ? `<p class="also">You might also like ${listed(l.map(lookBtn))}.</p>` : "";
}
let bySound = false, mfindTimer = null, mfindSeq = 0;
const MOMENT = { waking: "an early start", morning: "a slow morning", afternoon: "a slow afternoon", golden: "this evening", late: "a late night", night: "the small hours" };
function nothingFor() { // never a dead end: three sessions that suit this time of day (London time, like the room)
  const h = +new Date().toLocaleString("en-GB", { timeZone: "Europe/London", hour: "2-digit", hour12: false }) % 24, away = p => Math.min(Math.abs(PARTS[p] - h), 24 - Math.abs(PARTS[p] - h));
  const part = Object.keys(PARTS).sort((a, b) => away(a) - away(b))[0], some = allItems().filter(m => m.set && partsOf(m.set).includes(part)), from = new Date().getDate() * 3;
  const three = some.length > 3 ? [0, 1, 2].map(k => some[(from + k) % some.length]) : some;
  return `<p class="empty">Nothing by that name. Try one of these for ${MOMENT[part]}.</p>` + three.map(m => mixItem(m)).join("");
}
const meant0 = (q, fixed) => fixed || q;
function findMixes(q) { // one search across artists, tracklists, genres and sounds, within whichever filter is on
  q = q.trim();
  const list = $("#mixList"), say = $("#mixSay"), more = $("#mixMore"), rest = $("#mixRest"); if (!list) return;
  const shown = mixShown(); mixQ = q;
  list.closest(".sessions").classList.toggle("seeking", !!q); // on a phone the choices step aside, so what's found is right under the words
  clearTimeout(mfindTimer); const mine = ++mfindSeq;
  if (!q) { list.innerHTML = shown.slice(0, mixLimit).map(m => mixItem(m)).join("") || `<p class="empty">nothing here yet</p>`; more.innerHTML = mixMoreHTML(shown.length); say.textContent = ""; if (rest) rest.textContent = restLine(); return; }
  more.innerHTML = ""; // a search shows every match
  const time = timeOf(q);
  if (time) { const rows = shown.filter(m => mixParts(m).includes(time)); list.innerHTML = rows.map(m => mixItem(m)).join("") || nothingFor(); say.textContent = rows.length + " for " + MOMENT[time]; if (rest) rest.textContent = restLine(); return; }
  const sd = new Map(setDocs().map(d => [d.s, d.words])), sounds = m => SOUNDS.filter(x => !x.newest && (m.set ? inSound(m.set, x) : inMixSound(m, x))).map(x => x.name).join(" ");
  const { hits, fixed } = fuzzy(q, shown.map(m => ({ m, words: new Set([...(m.set ? sd.get(m.set) || [] : []),
    ...norm([m.title, m.was || "", m.kind, m.about, sounds(m), ...(m.genres || []), ...(m.artists || []), ...(m.tracks || []).map(t => t.a + " " + t.s)].join(" ")).split(" ").filter(Boolean)]) })));
  const local = hits.map(d => d.m);
  const paint = (films = [], ids = [], fixedThere = null) => { // what the full tracklists on the server found joins what's found here
    const there = shown.filter(m => !local.includes(m) && (m.set ? films.includes(m.set) : ids.includes(m.id)));
    const rows = shown.filter(m => local.includes(m) || there.includes(m)), hidden = ME.member ? 0 : MIXES.filter(m => !m.free && ids.includes(m.id)).length;
    list.innerHTML = rows.length ? rows.map(m => mixItem(m)).join("") + alsoLike(meant0(q, fixed || fixedThere), rows) : nothingFor();
    const meant = fixed || fixedThere;
    say.textContent = rows.length + " found" + (meant ? " \u00b7 showing \u201c" + meant + "\u201d" : "");
    if (rest) rest.textContent = hidden ? "It's in the members' mixes too." : restLine();
  };
  paint();
  mfindTimer = setTimeout(async () => {
    const u = encodeURIComponent(q), get = x => getJSON(x + u).catch(() => ({}));
    const [f, x] = await Promise.all([get("/.netlify/functions/tracklists?q="), get("/.netlify/functions/mixes?q=")]);
    if (mine === mfindSeq && $("#mixList")) paint((f.tracks || []).map(t => setFor(t.n, t.who)).filter(Boolean), x.ids || [], f.fixed || x.fixed || null);
  }, 350);
}
const restLine = () => { const n = MIXES.filter(m => !m.free).length; return n ? "And for members, listening sessions from Shai Space and guest mixes." : ""; };
