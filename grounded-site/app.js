/* Grounded: the room, every set, what's on, the shelf, people.
   Data comes from data/*.json; on the live site the Netlify functions add
   new YouTube sets, Patreon posts and Ticket Tailor events on top. */
{
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const slug = s => String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const hms = s => { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(x).padStart(2, "0"); };
const WORDS = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ");
const TENS = ["", "", "twenty", "thirty", "forty", "fifty"];
const word = n => n < 20 ? WORDS[n] : TENS[Math.floor(n / 10)] + (n % 10 ? "-" + WORDS[n % 10] : "");
const length = s => { const h = Math.floor(s / 3600), m = Math.round(s % 3600 / 60); return [h ? (h === 1 ? "one hour" : word(h) + " hours") : "", m ? word(m) + " minute" + (m === 1 ? "" : "s") : ""].filter(Boolean).join(", "); };
const thumb = id => "thumbs/" + id + ".jpg";
/* a session's address stays the same however many sessions come after it: #grounded-058 (or #grounded-054-moses-day when two share a number) */
const setKey = s => SETS.filter(x => x.n === s.n).length > 1 ? s.n + "-" + slug(s.artist) : s.n;
const setHref = i => SETS[i] ? "#grounded-" + setKey(SETS[i]) : "#sets";
let T0 = Math.max(0, Math.floor(+new URLSearchParams(location.search).get("t") || 0)); // a shared moment: /s/058?t=3720
/* a session without a saved picture takes YouTube's own (the large one, or else the smaller one) */
addEventListener("error", e => { const im = e.target; if (!im || im.tagName !== "IMG") return; const m = (im.getAttribute("src") || "").match(/thumbs\/([\w-]{11})\.jpg|\/vi\/([\w-]{11})\/maxres/); if (!m) return;
  const id = m[1] || m[2]; im.src = m[1] ? "https://i.ytimg.com/vi/" + id + "/maxresdefault.jpg" : "https://i.ytimg.com/vi/" + id + "/mqdefault.jpg"; }, true);
/* buttons: written "(keep)" in the code, shown as small underlined capitals, without the brackets */
const unbracket = root => (root && root.querySelectorAll ? root.querySelectorAll("a,button,summary") : []).forEach(el => { if (el.children.length || el.closest(".nav")) return; const m = el.textContent.match(/^\((.+)\)$/s); if (m) { el.textContent = m[1]; el.classList.add("btn"); } });
new MutationObserver(ms => { for (const m of ms) { const n = m.type === "characterData" ? m.target.parentElement : m.target; if (n) unbracket(n.parentElement || n); } }).observe(document.documentElement, { subtree: true, childList: true, characterData: true });
const yt = (id, t) => "https://www.youtube.com/watch?v=" + id + (t ? "&t=" + Math.floor(t) + "s" : "");
const PER_PAGE = 12;
/* the play button (option B): a soft triangle inside a thin ring, like the room's circle; two soft bars while it plays */
const PLAYICON = (fill = "currentColor") => `<svg width="15" height="17" viewBox="0 0 16 18" aria-hidden="true" style="margin-left:3px"><path d="M2 2.6c0-1.2 1.3-1.9 2.3-1.3l10 6.4c.9.6.9 2 0 2.6l-10 6.4C3.3 17.3 2 16.6 2 15.4z" fill="${fill}"/></svg>`;
const PAUSEICON = `<svg width="14" height="16" viewBox="0 0 14 16" aria-hidden="true"><rect x="1" y="1" width="4" height="14" rx="1.6" fill="currentColor"/><rect x="9" y="1" width="4" height="14" rx="1.6" fill="currentColor"/></svg>`;

/* additions kept out of index.html: their styles, two more pages in the menu, and the members' note.
   The menu sits in the top bar, between "grounded" and the page's name, where the line was. */
document.head.insertAdjacentHTML("beforeend", '<link rel="stylesheet" href="room.css"><link rel="stylesheet" href="members.css"><link rel="stylesheet" href="design.css">');
{ const nav = document.querySelector(".nav"), top = document.querySelector(".top"); if (nav && top) { const rule = top.querySelector(".rule"); if (rule) rule.replaceWith(nav); else top.after(nav); nav.classList.add("in-top"); } if (nav) nav.innerHTML = '<div class="nav-main"><a href="#room">listen</a><a href="#sets">sessions</a><a href="#people">people</a><a href="#on">what\'s on</a><button class="nav-open" aria-expanded="false" aria-controls="navMore">more</button></div>'
  + '<div class="nav-more" id="navMore"><a href="#shelf">the shelf</a><a href="#members">members</a><a href="#kept">saved</a><a href="#about">about</a><a href="#circle">the circle</a></div>'; }
const moreOpen = on => { document.documentElement.classList.toggle("more-open", on); const b = document.querySelector(".nav-open"); if (b) { b.setAttribute("aria-expanded", on); b.textContent = on ? "\u00d7" : "more"; b.setAttribute("aria-label", on ? "fewer pages" : "more pages"); } };
document.addEventListener("click", e => { if (e.target.closest(".nav-open")) moreOpen(!document.documentElement.classList.contains("more-open")); });
document.body.insertAdjacentHTML("beforeend", `<div class="pop" id="pop" hidden role="dialog" aria-modal="true" aria-labelledby="popTitle"><div class="box"><span class="cap" id="popTitle">for members</span><div id="popBody"></div><div class="links" style="font-size:21px"><button data-signin id="popSign">(sign in with patreon)</button><a id="popJoin" href="https://www.patreon.com/cw/ShaiSpace1" data-window>(become a member)</a><button id="popClose">(close)</button></div></div></div>`);

let SETS = [], EVENTS = [], SHELF = [], POSTS = [], PLAYED = {};
let PEOPLE = new Map(); // name -> { sets, events, posts }
let SEEN = new Set();
try { SEEN = new Set(JSON.parse(localStorage.getItem("grounded-seen") || "[]")); } catch (_) {}
const seen = id => { SEEN.add(id); try { localStorage.setItem("grounded-seen", JSON.stringify([...SEEN])); } catch (_) {} };
/* kept sets, crates and where you got to in a set: on this device for now; they move to your
   membership once members sign in on the site */
let MINE = { kept: [], crates: [], pos: {} };
try { MINE = { ...MINE, ...JSON.parse(localStorage.getItem("grounded-mine") || "{}") }; } catch (_) {}
const saveMine = () => { try { localStorage.setItem("grounded-mine", JSON.stringify(MINE)); } catch (_) {} };
let TRACKS = { sets: [], sessions: [], artists: {} }; // tracklists from Patreon: how many tracks each set has, and who appears where (the tracks themselves are for members)
let TAGS = {}; // set id -> { genres, artists }: data/tags.json, drawn from the tracklists and edited by hand
let LIVE = false; // true when the Patreon function answers, so tracklist search can run
const thread = n => PEOPLE.get(n) || { sets: [], events: [], posts: [], picks: [] };

/* ---------- sounds: a few rooms to browse by (swap for the Patreon categories) ---------- */
const SOUNDS = [ // named after the Patreon collections; matched on each set's genres until we have the real lists
  ["drift", /ambient|downtempo|meditat|deep listening|nature|ritual|piano|harp|still/i],
  ["soul & jazz", /soul|jazz|gospel|r&b/i],
  ["lift", /house|electronic|electronica|afrobeat|highlife|disco|groove|beats|dance|hip hop|\brap\b/i],
  ["rooted", /africa|afro|highlife|desert blues|latin|bossa|brazil|cumbia|bullerengue|m[uú]sica|kora|folk|global/i],
  ["experimental", /experimental|leftfield|free jazz|\bdub\b|fus+ion|spoken word|live guitar|cosmic/i]
].map(([name, re]) => ({ name, slug: slug(name), re }));
SOUNDS.unshift({ name: "new to the room", slug: "new-to-the-room", newest: 12 }); // like the Patreon collection: the latest sets
const inSound = (s, snd) => snd.newest ? SETS.indexOf(s) < snd.newest : snd.re.test(s.sounds + " " + s.mood + " " + s.tags.join(" "));

/* ---------- who is named where: an event or post counts for anyone whose name it carries ---------- */
const mentions = (text, name) => name.length >= 4 && new RegExp("(^|[^\\p{L}])" + name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "($|[^\\p{L}])", "iu").test(text);
/* who played, read from Ticket Tailor titles ("Grounded Live with …", "Listening Session with …", "… Live at Shai Space").
   Album listenings, screenings and workshops name no one, so they add no one. */
const SAME = { "alexander nut": "Alex Nut", "reuben": "Shai-lo", "brian d'souza": "Auntie Flo", "brian d\u2019souza": "Auntie Flo" }; // one person, two names
const ALSO = { "Auntie Flo": "Auntie Flo / Brian D'Souza" }; // how a person with two names is shown
const PLAYED_BY = [/^(?:berlin:\s*)?grounded live with (.+)$/i, /^listening session with (.+)$/i, /^live at shai:\s*(.+)$/i,
  /^in the round:\s*(.+)$/i, /^sound as ritual: a listening session with (.+)$/i, /^(.+?) (?:trio )?live at shai space$/i];
function performers(title) {
  const t = String(title || "").trim();
  for (const re of PLAYED_BY) {
    const m = t.match(re); if (!m) continue;
    return m[1].replace(/\([^)]*\)/g, "").split(/\s*(?:,|&|\band\b)\s*/i).map(s => s.trim()).filter(s => s.length > 1);
  }
  return [];
}
function buildPeople() {
  const P = new Map(), get = n => { if (!P.has(n)) P.set(n, { sets: [], events: [], posts: [], picks: [] }); return P.get(n); };
  SETS.forEach(s => get(s.artist).sets.push(s));
  const extra = PLAYED.people || {};
  // one spelling per person: a Grounded name wins, then the first spelling that isn't all capitals
  const spell = new Map([...P.keys()].map(n => [n.toLowerCase(), n]));
  const nameOf = raw => { const k = raw.toLowerCase(); if (SAME[k]) return SAME[k]; const had = spell.get(k);
    if (!had || (had === had.toUpperCase() && raw !== raw.toUpperCase() && !P.get(had)?.sets.length)) { if (had && P.has(had)) { P.set(raw, P.get(had)); P.delete(had); } spell.set(k, raw); return raw; } return had; };
  EVENTS.forEach(e => { e.played = performers(e.title).map(nameOf); e.played.forEach(get); });
  EVENTS.forEach(e => (e.with || []).forEach(get));
  Object.keys(extra).forEach(get);
  const known = [...P.keys()];
  EVENTS.forEach(e => {
    const text = [e.title, e.note, e.about].filter(Boolean).join(" ");
    const who = new Set([...(e.with || []), ...(e.played || [])]);
    known.forEach(n => mentions(text, n) && who.add(n));
    Object.entries(extra).forEach(([n, keys]) => (keys || []).some(k => String(k) === String(e.id) || e.title.toLowerCase().includes(String(k).toLowerCase())) && who.add(n));
    e.who = [...who]; e.who.forEach(n => get(n).events.push(e));
  });
  SHELF.forEach(r => r.by && get(SAME[r.by.toLowerCase()] || r.by).picks.push(r));
  POSTS.forEach(p => { p.who = known.filter(n => mentions(p.title + " " + (p.excerpt || ""), n)); p.who.forEach(n => get(n).posts.push(p)); });
  // the same person spelt two ways (MUSCLECARS, Musclecars) becomes one: the spelling with a Grounded set wins, then the one not in capitals
  const byKey = new Map();
  [...P.keys()].forEach(n => { const k = n.toLowerCase(); if (!byKey.has(k)) byKey.set(k, []); byKey.get(k).push(n); });
  byKey.forEach(names => {
    if (names.length < 2) return;
    names.sort((a, b) => (P.get(b).sets.length - P.get(a).sets.length) || ((a === a.toUpperCase()) - (b === b.toUpperCase())));
    const keep = P.get(names[0]);
    names.slice(1).forEach(n => { const t = P.get(n); ["sets", "events", "posts", "picks"].forEach(f => t[f].forEach(x => keep[f].includes(x) || keep[f].push(x))); P.delete(n); });
  });
  const hide = new Set((PLAYED.hide || []).map(n => n.toLowerCase()));
  P.forEach((t, n) => { t.events.sort((x, y) => String(x.start).localeCompare(String(y.start))); if (hide.has(n.toLowerCase()) || /\bscreen(ed|ing)\b/i.test(n) || (!t.sets.length && !t.events.length && !t.posts.length && !t.picks.length)) P.delete(n); });
  return P;
}

/* ---------- the room: sets flow with London's day, shuffled afresh each week ----------
   One shared room, so everyone hears the same thing: the music follows the day in London, where the room is.
   Each week (from Monday 05:00) is worked out the same way on every visitor's screen:
   a set leans towards its part of the day (data/dayparts.json), never plays twice within a day,
   and never comes back at the same time of day twice in one week. Two minutes of quiet sit between sets. */
const GAP = 120;
const PARTS = { waking: 7, morning: 11, afternoon: 15, golden: 19, late: 23, night: 3 }; // the middle of each part, London hours
let DAYPARTS = {};
const GUESS = [["waking", /ambient|qi gong|kora|piano|harp|meditat|nature|ritual|modern classical|guitar/i],
  ["late", /house|broken beat|\bdub\b|beats/i], ["night", /experimental|leftfield|electronica|electronic|downtempo|lo-fi|post-rock|rap/i],
  ["golden", /gospel|afro|highlife|africa|cumbia|ethiop|lovers rock|reggae/i], ["morning", /bossa|brazil|latin|m[uú]sica|desert blues|spiritual jazz/i]];
const partOf = s => DAYPARTS[s.id] || (GUESS.find(([, re]) => re.test(s.sounds + " " + s.mood + " " + s.tags.join(" "))) || ["afternoon"])[0];
const LON = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", hourCycle: "h23", weekday: "short", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });
const lon = t => { const o = {}; for (const p of LON.formatToParts(new Date(t))) o[p.type] = p.value; return o; };
const lonOffset = t => { const o = lon(t); return Date.UTC(+o.year, +o.month - 1, +o.day, +o.hour, +o.minute, +o.second) - Math.floor(t / 1000) * 1000; };
const lonHour = t => { const o = lon(t); return +o.hour + +o.minute / 60; };
function weekStart(t) { // the Monday 05:00, London time, on or before t
  const o = lon(t), d = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 }[o.weekday];
  const back = d === 0 && +o.hour < 5 ? 7 : d;
  const guess = Date.UTC(+o.year, +o.month - 1, +o.day - back, 5);
  return guess - lonOffset(guess);
}
const nextWeek = ws => weekStart(ws + 8 * 86400e3);
const circ = (a, b) => { const d = Math.abs(a - b) % 24; return Math.min(d, 24 - d); };
const rng = seed => () => { seed = seed + 0x6D2B79F5 | 0; let x = Math.imul(seed ^ seed >>> 15, 1 | seed); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; };
let WEEKS = new Map();
function week(ws) {
  if (WEEKS.has(ws)) return WEEKS.get(ws);
  const end = nextWeek(ws), R = rng(Math.floor(ws / 1000)), plays = new Map(), out = [];
  const known = SETS.filter(s => !s.date || Date.parse(s.date) < ws), POOL = known.length > 3 ? known : SETS; // sessions that arrive mid-week join the next week, so the order never jumps
  let t = ws, last = [];
  while (t < end) {
    const h = lonHour(t);
    let best = null, bs = Infinity;
    for (const s of POOL) {
      const p = plays.get(s.id) || [];
      if (last.includes(s.id) || p.some(x => t - x.t < 20 * 3600e3) || p.some(x => circ(x.h, h) < 3)) continue;
      const v = circ(PARTS[partOf(s)], h) + p.length * 3 + R() * 2.5;
      if (v < bs) { bs = v; best = s; }
    }
    if (!best) { const free = POOL.filter(s => !last.includes(s.id)); best = free[Math.floor(R() * free.length)] || POOL[0]; }
    const secs = Math.min(best.secs, (end - t) / 1000); // only the last set of a week can be cut short
    out.push({ set: best, at: t, secs });
    if (!plays.has(best.id)) plays.set(best.id, []);
    plays.get(best.id).push({ t, h });
    last = [best.id, ...last].slice(0, Math.min(10, POOL.length - 1));
    t += (secs + GAP) * 1000;
  }
  WEEKS.set(ws, out);
  return out;
}
function slotsAfter(t, n) { // the next n sets to start after t
  const out = []; let ws = weekStart(t);
  for (let guard = 0; out.length < n && guard < 3; guard++, ws = nextWeek(ws)) for (const s of week(ws)) if (s.at > t && out.length < n) out.push(s);
  return out;
}
function roomAt(t) {
  const w = week(weekStart(t));
  let k = w.length - 1; while (k > 0 && w[k].at > t) k--;
  const slot = w[k], off = (t - slot.at) / 1000;
  if (off >= 0 && off < slot.secs) return { set: slot.set, i: SETS.indexOf(slot.set), off, len: slot.secs, at: slot.at };
  const nx = slotsAfter(t, 1)[0]; // between sets: the quiet
  return { quiet: true, left: Math.max(0, (nx.at - t) / 1000), set: nx.set, i: SETS.indexOf(nx.set), off: 0, len: nx.secs, at: nx.at };
}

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
  } else if (w.startsWith("person:")) { title = w.slice(7) + " \u00b7 Grounded"; }
  else { i = +w; title = SETS[i].artist + " \u00b7 Grounded " + SETS[i].n; }
  const url = w.startsWith("person:") ? location.origin + "/p/" + slug(w.slice(7)) : i !== undefined ? shareLink(i, at) : location.origin + "/";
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
    const c = MINE.crates.find(x => x.name === current.crate), ids = c ? c.ids : [], k = ids.indexOf(current.set.id);
    const next = SETS.find(s => s.id === ids[k + 1]);
    if (next) { start(next, 0, false, current.crate); return; }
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

/* ---------- the playbar's uneven ripple ---------- */
(function wave() {
  const L = 1200, y = x => { const t = 2 * Math.PI * x / L, a = .55 + .45 * Math.sin(3 * t + .7); return 7 + .55 * a * (2 * Math.sin(11 * t) + 1.1 * Math.sin(19 * t + 1.3) + .6 * Math.sin(37 * t + .4)); };
  let d = "M0 " + y(0).toFixed(2);
  for (let x = 4; x <= 2 * L; x += 4) d += " L" + x + " " + y(x % L).toFixed(2);
  $("#w1").setAttribute("d", d); $("#w2").setAttribute("d", d);
})();

/* ---------- light: the page follows the listener's own day and season, not London's ----------
   Sunrise and sunset are worked out from the date and a rough latitude read from the browser's
   time zone (no location is asked for). The cream shifts a little through the day and the year. */
const TZ = (Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/London");
const LATS = [[/^Europe\/(Oslo|Stockholm|Helsinki|Reykjavik|Tallinn|Riga|Copenhagen|Vilnius)/, 59], [/^Europe\/(Lisbon|Madrid|Rome|Athens|Istanbul)/, 40], [/^Europe/, 51],
  [/^America\/(Anchorage|Juneau)/, 61], [/^America\/(Los_Angeles|Phoenix|Tijuana)/, 34], [/^America\/(Toronto|Montreal|Vancouver|New_York|Chicago|Denver|Detroit|Halifax|Winnipeg|Edmonton)/, 43],
  [/^America\/(Sao_Paulo|Montevideo|Asuncion)/, -24], [/^America\/(Argentina|Buenos_Aires|Santiago)/, -34], [/^America\/(Lima|La_Paz)/, -13], [/^America/, 15],
  [/^Africa\/(Cairo|Casablanca|Algiers|Tunis|Tripoli)/, 32], [/^Africa\/(Johannesburg|Maseru|Mbabane|Windhoek|Gaborone)/, -26], [/^Africa\/(Harare|Lusaka|Maputo|Blantyre|Lubumbashi)/, -16], [/^Africa/, 6],
  [/^Asia\/(Tokyo|Seoul|Shanghai|Beijing|Tehran|Tbilisi|Baku|Yerevan)/, 37], [/^Asia\/(Kolkata|Calcutta|Dubai|Karachi|Dhaka|Bangkok|Riyadh)/, 23], [/^Asia\/(Singapore|Jakarta|Kuala_Lumpur|Manila)/, 3], [/^Asia/, 30],
  [/^Australia\/(Hobart|Melbourne)/, -38], [/^Australia\/(Darwin)/, -12], [/^Australia/, -32], [/^Pacific\/(Auckland|Chatham)/, -40], [/^Pacific/, -15], [/^Indian/, -20]];
const LAT = (LATS.find(([re]) => re.test(TZ)) || [0, 51])[1];
const mixHex = (a, b, f) => "#" + [0, 2, 4].map(i => Math.round(parseInt(a.slice(1 + i, 3 + i), 16) * (1 - f) + parseInt(b.slice(1 + i, 3 + i), 16) * f).toString(16).padStart(2, "0")).join("");
const LIGHT = { night: "#E3DDD2", dawn: "#EEEDE7", morning: "#F3F0E8", afternoon: "#F0ECE3", golden: "#F3E8D6", evening: "#EAE2D4" };
const SEASON = { winter: "#E8E9E5", spring: "#ECEFE1", summer: "#F5ECDC", autumn: "#F1E5D0" };
const SAY = { night: "the room late at night", dawn: "the room at first light", morning: "the morning room", afternoon: "the room this afternoon", golden: "the room at golden hour", evening: "the room this evening" };
function sun(now = new Date()) {
  const start = new Date(now.getFullYear(), 0, 0), n = Math.floor((now - start) / 864e5);
  const dec = 23.44 * Math.sin(2 * Math.PI * (284 + n) / 365) * Math.PI / 180, lat = LAT * Math.PI / 180;
  const c = Math.max(-1, Math.min(1, -Math.tan(lat) * Math.tan(dec)));
  const half = Math.acos(c) * 12 / Math.PI;                            // half the length of the day, in hours
  const jan = new Date(now.getFullYear(), 0, 1).getTimezoneOffset(), jul = new Date(now.getFullYear(), 6, 1).getTimezoneOffset();
  const noon = 12 + (now.getTimezoneOffset() < Math.max(jan, jul) ? 1 : 0) + .1; // clocks moved forward in summer
  const h = now.getHours() + now.getMinutes() / 60;
  return { h, rise: noon - half, set: noon + half, noon };
}
function lightNow(now = new Date()) {
  const { h, rise, set, noon } = sun(now);
  const late = Math.max(set + 3.5, 22.5);
  const stops = [[0, "night"], [rise - 1.2, "night"], [rise, "dawn"], [rise + 2, "morning"], [noon + .5, "afternoon"], [set - 2, "afternoon"], [set - .4, "golden"], [set + 1.2, "evening"], [late, "night"], [24, "night"]]
    .map(([t, k]) => [Math.max(0, Math.min(24, t)), k]).sort((a, b) => a[0] - b[0]);
  let k = 0; while (k < stops.length - 2 && stops[k + 1][0] <= h) k++;
  const [t0, a] = stops[k], [t1, b] = stops[k + 1], f = t1 > t0 ? (h - t0) / (t1 - t0) : 0;
  const m = now.getMonth(), south = LAT < 0, sm = south ? (m + 6) % 12 : m;
  const season = sm === 11 || sm < 2 ? "winter" : sm < 5 ? "spring" : sm < 8 ? "summer" : "autumn";
  const phase = f < .5 ? a : b;
  // where the sun sits on the circle: rising on the left, highest at the top, setting on the right, under the floor at night
  const day = h >= rise && h <= set, frac = day ? (h - rise) / (set - rise) : ((h - set + 24) % 24) / (24 - (set - rise));
  const deg = day ? 180 + 180 * frac : 180 * frac;
  return { paper: mixHex(mixHex(LIGHT[a], LIGHT[b], f), SEASON[season], .22), phase, season, day, deg, height: day ? Math.sin(Math.PI * frac) : 0 };
}
function paintLight() {
  if (route === "about") { aboutDim(); return; }
  const L = lightNow(), root = document.documentElement.style;
  root.removeProperty("--ink"); root.removeProperty("--mute");
  if (route === "members") L.paper = mixHex(L.paper, "#C99A94", .3); // the members' room: the same light, warmed with dusty rose
  root.setProperty("--paper", L.paper);
  root.setProperty("--soft", mixHex(L.paper, "#5F5A52", .1));
  const rad = L.deg * Math.PI / 180, len = L.day ? 1 + 3 * (1 - L.height) : 0;
  root.setProperty("--sx", (-Math.cos(rad) * len).toFixed(2) + "px");
  root.setProperty("--sy", (len * .8).toFixed(2) + "px");
  root.setProperty("--sa", L.day ? (.10 + .08 * (1 - L.height)).toFixed(2) : "0");
  const dot = $("#sunDot");
  if (dot) { dot.setAttribute("cx", (220 + 219 * Math.cos(rad)).toFixed(1)); dot.setAttribute("cy", (220 + 219 * Math.sin(rad)).toFixed(1)); dot.setAttribute("opacity", L.day ? "1" : ".45"); }
  const say = $("#phaseSay"); if (say) say.textContent = SAY[L.phase];
}

/* the about page: as you read down, the room's light slowly goes down */
function aboutDim() {
  const root = document.documentElement.style, max = document.documentElement.scrollHeight - innerHeight;
  const f = Math.min(1, Math.max(0, scrollY / Math.max(1, max))), d = Math.pow(f, 1.6); // stays light for a while, then dims towards the end
  const paper = mixHex(lightNow().paper, "#181513", d);
  root.setProperty("--paper", paper); root.setProperty("--soft", mixHex(paper, d > .5 ? "#EDE6DA" : "#5F5A52", .1));
  root.setProperty("--ink", d > .5 ? "#EDE6DA" : "#141210"); root.setProperty("--mute", mixHex("#7A7268", "#968D82", d));
}
addEventListener("scroll", () => { if (route === "about") aboutDim(); }, { passive: true });

/* ---------- hover cards ---------- */
const card = $("#card");
let cardTimer = null;
const fine = matchMedia("(hover: hover) and (pointer: fine)");
const eventImg = e => e.image || "img/rugs-film.jpg";
function eventCardHTML(e) { // the tap-to-open version for phones
  return `<img src="${esc(eventImg(e))}" alt="" style="width:100%;aspect-ratio:16/9;object-fit:cover;display:block;margin-bottom:12px"><p>${esc(e.title)}</p><p class="mute">${fmtTime(e.start)}${e.end ? " until " + endPretty(e.end) : ""} · ${esc(e.where)}</p>${e.about ? `<p>${esc(e.about.slice(0, 260))}${e.about.length > 260 ? "…" : ""}</p>` : ""}<p><a href="${esc(e.url)}">(tickets and the full listing)</a></p>`;
}
const endPretty = t => String(t).replace(":00", "").replace(/^(\d+):?(\d*)$/, (m, h, mm) => (+h > 12 ? (+h - 12) + (mm ? "." + mm : "") + "pm" : +h + (mm ? "." + mm : "") + (+h < 12 ? "am" : "pm")));
function onNow() { // from Ticket Tailor: what's happening at Shai right now, or else the next thing
  const now = Date.now(), endOf = e => e.endAt ? +new Date(e.endAt) : +new Date(e.start) + 4 * 36e5;
  const live = EVENTS.find(e => +new Date(e.start) <= now && now < endOf(e));
  if (live) return { live: true, e: live };
  const next = EVENTS.find(e => +new Date(e.start) > now);
  return next ? { live: false, e: next } : null;
}
/* past nights: the last few events, each with the session recorded that night when it's up */
function recordedAt(e) {
  const t0 = +new Date(e.start), within = d => { const x = +new Date(d); return x >= t0 - 864e5 && x <= t0 + 150 * 864e5; };
  for (const n of (e.played && e.played.length ? e.played : e.who || [])) {
    const s = thread(n).sets.filter(x => x.date && within(x.date)).sort((a, b) => String(a.date).localeCompare(String(b.date)))[0];
    if (s) return { set: s };
    const m = MIXES.filter(x => x.date && within(x.date) && (mentions(x.title, n) || mixWho(x.title).toLowerCase() === n.toLowerCase())).sort((a, b) => String(a.date).localeCompare(String(b.date)))[0];
    if (m) return { mix: m };
  }
  return null;
}
function pastHTML(n = 6) {
  const now = Date.now(), past = EVENTS.filter(e => +new Date(e.start) < now - 6 * 36e5).sort((a, b) => String(b.start).localeCompare(String(a.start))).slice(0, n);
  if (!past.length) return "";
  return `<div class="lab"><span class="cap">past nights</span></div>` + past.map(e => { const rec = recordedAt(e), who = e.who || e.with || [];
    return `<div class="lab ev"><span class="cap">${fmtDay(e.start)}</span><span class="v">${esc(e.title)}</span>${who.length ? `<span class="v m">with ${who.map(personLink).join(", ")}</span>` : ""}${rec ? rec.set ? `<a class="v back-to" href="${setHref(SETS.indexOf(rec.set))}" data-card="set:${SETS.indexOf(rec.set)}">(listen back)</a>` : `<button class="v back-to" data-mix="${esc(rec.mix.id)}">(listen back)</button>` : ""}</div>`; }).join("");
}
/* a slow strip of photos from Shai on the what's on page: one picture changes every few seconds, no captions */
let PHOTOS = ["img/rugs-film.jpg", "img/friends.jpg", "img/hands.jpg", "img/red-room.jpg", "img/stillness.jpg", "img/speaker.jpg"], photoNext = 4, photoSlot = 0;
setInterval(() => {
  const strip = $("#shaiStrip"); if (!strip || document.hidden || PHOTOS.length < 5 || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const shown = [...strip.querySelectorAll("img")].map(i => i.getAttribute("src"));
  let src = PHOTOS[photoNext % PHOTOS.length], guard = 0; while (shown.includes(src) && guard++ < PHOTOS.length) src = PHOTOS[++photoNext % PHOTOS.length];
  photoNext++;
  const fig = strip.children[photoSlot % strip.children.length]; photoSlot += 3; // the frames change out of order, so it never reads as a slideshow
  const img = new Image(); img.alt = ""; img.style.opacity = "0"; img.src = src;
  img.onload = () => { fig.appendChild(img); requestAnimationFrame(() => { img.style.opacity = "1"; }); setTimeout(() => { while (fig.children.length > 1) fig.firstChild.remove(); }, 1800); };
}, 6000);
function cardFor(key) {
  const [kind, val] = key.split(":");
  if (kind === "event") { const e = EVENTS[+val]; if (!e) return null; return { img: eventImg(e), name: fmtDay(e.start).toLowerCase(), meta: fmtTime(e.start) + (e.end ? " until " + endPretty(e.end) : ""), text: e.about ? e.about.slice(0, 220) + (e.about.length > 220 ? "…" : "") : e.title }; }
  if (kind === "set") { const s = SETS[+val]; return { img: thumb(s.id), name: s.artist, meta: "(" + s.n + ") · " + Math.round(s.secs / 60) + " min", text: (s.mood ? s.mood + ". " : "") + s.sounds + "." }; }
  if (kind === "person") {
    const t = thread(val), s = t.sets[0], past = t.events.filter(e => new Date(e.start) < new Date());
    if (s) return { img: thumb(s.id), name: val, meta: t.sets.length + (t.sets.length > 1 ? " sessions" : " session"), text: "Latest: (" + s.n + ") " + s.sounds + "." };
    const e = past[past.length - 1] || t.events[0];
    return e ? { img: "img/speaker.jpg", name: val, meta: past.length ? "played at shai" : "coming up", text: e.title + ", " + fmtDay(e.start).toLowerCase() + "." } : null;
  }
  return null;
}
document.addEventListener("pointerover", e => {
  const el = e.target.closest("[data-card]");
  if (!el || !fine.matches) return;
  clearTimeout(cardTimer);
  cardTimer = setTimeout(() => {
    if (!el.isConnected || !el.matches(":hover")) return; // the page changed, or the pointer has moved on
    const c = cardFor(el.dataset.card); if (!c) return;
    card.innerHTML = `<img src="${esc(c.img)}" alt=""><span class="row"><span class="cap">${esc(c.name)}</span><span>${esc(c.meta)}</span></span><p>${esc(c.text)}</p>`;
    const r = el.getBoundingClientRect();
    let x = r.right + 16, y = r.top - 20;
    if (x + 300 > innerWidth - 12) x = Math.max(12, r.left - 316);
    y = Math.min(y, innerHeight - 56 - 300);
    card.style.left = x + "px"; card.style.top = Math.max(12, y) + "px";
    card.classList.add("on");
  }, 280);
});
document.addEventListener("pointerdown", () => { clearTimeout(cardTimer); card.classList.remove("on"); });
document.addEventListener("pointerout", e => { if (e.target.closest("[data-card]")) { clearTimeout(cardTimer); card.classList.remove("on"); } });

/* ---------- stillness: while you listen, a line draws round the circle for as long as you leave it be ---------- */
const STILL_GOAL = 20 * 60; // seconds
let stillFrom = null;
const stillStart = () => { stillFrom = Date.now(); };
const stillReset = () => { if (stillFrom) stillFrom = Date.now(); };
["wheel", "touchmove", "keydown"].forEach(ev => addEventListener(ev, stillReset, { passive: true }));
document.addEventListener("visibilitychange", () => document.hidden && stillReset());
function paintStill() {
  const arc = $("#calmArc"), say = $("#calm"); if (!arc || !say) return;
  const secs = stillFrom ? (Date.now() - stillFrom) / 1000 : 0, frac = Math.min(1, secs / STILL_GOAL);
  arc.setAttribute("stroke-dasharray", (1295 * frac).toFixed(1) + " 1295");
  const m = Math.floor(secs / 60);
  say.textContent = !stillFrom || secs < 60 ? "" : frac >= 1 ? "twenty minutes, just listening" : "still for " + word(m) + " minute" + (m === 1 ? "" : "s");
}

/* ---------- the rug: leave one stone a day; everyone's stones from today stay ---------- */
let STONES = [], STONES_LIVE = false;
const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Europe/London" });
const myStone = () => { try { const m = JSON.parse(localStorage.getItem("grounded-stone") || "null"); return m && m.day === today() ? m : null; } catch (_) { return null; } };
const TONES = ["#B9B1A4", "#A59C8E", "#8E8578", "#CAC2B5", "#746C61"];
function stoneSpan(st, mine) {
  const s = st.s || 0, w = 10 + (s % 7), h = Math.round(w * (.62 + (s % 5) * .05));
  const from = mine ? "you" + (st.from ? ", " + st.from : "") : st.from || "somewhere";
  return `<i class="stone${mine ? " mine" : ""}" data-from="${esc(from)}" title="from ${esc(from)}" style="left:${(st.x * 100).toFixed(2)}%;top:${(st.y * 100).toFixed(2)}%;width:${w}px;height:${h}px;background:${mine ? "var(--accent)" : TONES[s % TONES.length]};--r:${(s % 60) - 30}deg;transform:translate(-50%,-50%) rotate(var(--r))"></i>`;
}
function stonesHTML() {
  const mine = myStone();
  const own = mine && STONES.find(st => st.x === mine.x && st.y === mine.y);
  return STONES.filter(st => st !== own).map(st => stoneSpan(st, false)).join("") + (mine ? stoneSpan({ ...mine, from: own && own.from }, true) : "");
}
function paintRug() {
  const rug = $("#rug"), say = $("#rugSay"); if (!rug) return;
  rug.innerHTML = stonesHTML();
  const n = Math.max(STONES.length, myStone() ? 1 : 0);
  const places = new Set(STONES.map(st => st.from).filter(Boolean)).size;
  const count = !n ? "no one has sat here yet today" : (n < 60 ? word(n) : n) + (n === 1 ? " person has" : " people have") + " sat in the room today" + (places > 1 ? ", from " + (places < 60 ? word(places) : places) + " places" : "");
  say.textContent = (myStone() ? "yours is the orange one · " : "press the rug to leave a stone (it carries the city you're in) · ") + count;
}
async function leaveStone(x, y) {
  if (myStone()) return;
  const st = { x: +x.toFixed(3), y: +y.toFixed(3), s: Math.floor(Math.random() * 1000) };
  try { localStorage.setItem("grounded-stone", JSON.stringify({ ...st, day: today() })); } catch (_) {}
  STONES.push(st); paintRug();
  if (STONES_LIVE) try { const r = await fetch("/.netlify/functions/stones", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(st) }); if (r.ok) { STONES = (await r.json()).stones || STONES; paintRug(); } } catch (_) {}
}
document.addEventListener("click", e => {
  const rug = e.target.closest("#rug"); if (!rug) return;
  const r = rug.getBoundingClientRect();
  leaveStone(Math.min(.97, Math.max(.03, (e.clientX - r.left) / r.width)), Math.min(.85, Math.max(.15, (e.clientY - r.top) / r.height)));
});
document.addEventListener("keydown", e => { if (e.target.id === "rug" && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); leaveStone(.1 + Math.random() * .8, .25 + Math.random() * .5); } });

/* ---------- who's here: one small dot beside "on air" for each person in the room right now, yours in orange.
   Each open page makes up its own id and checks in once a minute; no cookies, nothing about the person. */
const MEID = Math.random().toString(36).slice(2, 12), MEDOT = MEID.slice(0, 6);
let HERE = { room: [], members: [] }, hereRoom = "", NODS = [], hereTimer = 0;
const hsh = s => [...s].reduce((a, c) => (Math.imul(a, 31) + c.charCodeAt(0)) >>> 0, 2166136261);
async function checkIn(room, leave, nod) {
  try {
    const r = await fetch("/.netlify/functions/here", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: MEID, room, leave: !!leave, nod: nod || undefined }), keepalive: true });
    if (r.ok && !leave) { const j = await r.json(); HERE[room] = j.dots || []; (j.nods || []).forEach(n => NODS.push(n)); paintHere(); }
  } catch (_) {}
}
const fewHere = () => (HERE[hereRoom] || []).filter(k => k !== MEDOT).length < 3;
function hereLoop() { // every five minutes; every twenty seconds when there are only a few of you, so a nod arrives while it still means something
  clearTimeout(hereTimer);
  hereTimer = setTimeout(() => { if (hereRoom && !document.hidden) checkIn(hereRoom); hereLoop(); }, fewHere() ? 20000 : 5 * 60000);
}
const NUMW = "two three four five six seven eight nine ten eleven twelve".split(" ");
function hereSays(n, room) {
  const late = (h => h < 5 || h >= 23)(new Date().getHours());
  if (n <= 1) return late ? "just you and the records" : room === "members" ? "you have the members' room to yourself" : "you have the room to yourself";
  if (n === 2) return "someone else is listening with you";
  if (n <= 12) return NUMW[n - 2] + " of you on the rug";
  return (room === "members" ? "a full members' room" : "the room's full tonight") + " \u00b7 " + n + " listening";
}
function paintHere() {
  const box = $("#here"); if (!box) return;
  const room = route === "members" ? "members" : "room";
  const others = (HERE[room] || []).filter(k => k !== MEDOT).slice(-60), n = others.length + 1, ids = [MEDOT, ...others];
  // a huddle, never a grid: each dot settles near the middle, a little further out the more of you there are, and a little lopsided
  const R = Math.min(42, 8 + Math.sqrt(n) * 6.5), lean = (hsh(String(n)) % 40 - 20) / 10;
  box.innerHTML = ids.map((k, j) => { const h = hsh(k), a = (h % 3600) / 3600 * Math.PI * 2, d = j === 0 ? 2 : Math.pow((h >>> 12) % 1000 / 1000, .7) * R;
    const x = 50 + lean + Math.cos(a) * d * 1.2, y = 50 + Math.sin(a) * d * .85, glow = NODS.includes(String(k).slice(0, 6));
    return `<i${k === MEDOT ? ' class="me"' : n === 2 ? ` class="other${glow ? " nod" : ""}" data-nod="${k}" role="button" tabindex="0" aria-label="send a nod"` : ""} style="left:${x.toFixed(1)}%;top:${y.toFixed(1)}%;animation-delay:-${h % 11}s"></i>`; }).join("");
  box.dataset.say = hereSays(n, room) + (n === 2 ? " \u00b7 press their dot to nod" : "");
  box.classList.toggle("two", n === 2); box.classList.toggle("full", n > 12);
  box.setAttribute("aria-label", hereSays(n, room));
  if (NODS.length) { NODS = []; setTimeout(paintHere, 2600); }
}
document.addEventListener("click", e => {
  const d = e.target.closest("#here [data-nod]");
  if (d) { e.preventDefault(); checkIn(hereRoom || "room", false, d.dataset.nod); const me = $("#here .me"); if (me) { me.classList.remove("sent"); void me.offsetWidth; me.classList.add("sent"); } return; }
  const h = e.target.closest("#here"); if (h) h.classList.toggle("tell");
});
function hereFollow() { // walking between the room and the members' room moves your dot with you
  const room = route === "members" ? "members" : "room";
  if (room !== hereRoom) { if (hereRoom) checkIn(hereRoom, true); hereRoom = room; checkIn(room).then(hereLoop); }
  paintHere();
}
addEventListener("visibilitychange", () => { if (!document.hidden && hereRoom) { checkIn(hereRoom); hereLoop(); } });
addEventListener("pagehide", () => { if (hereRoom) checkIn(hereRoom, true); });
{ const top = document.querySelector(".top"); if (top) top.insertAdjacentHTML("beforeend", '<span class="here in-bar" id="here" role="img" tabindex="0" aria-label="people here"></span>'); } // under the page's name, in the top bar

/* ---------- tracklists: one word on each set page; members see the tracks, everyone else a note about membership ---------- */
// which of our sets a Patreon post means: by number, and by the first word of the artist's name when two share a number
function setFor(n, who) {
  const c = SETS.filter(x => x.n === n);
  return c.length < 2 ? c[0] || null : c.find(x => who && slug(x.artist).startsWith(who)) || null;
}
const tracksFor = s => TRACKS.sets.find(x => setFor(x.n, x.who) === s) || null;
/* members: signed in with Patreon in a small window, so they never leave the site */
let ME = { member: false };
async function refreshMember() { try { ME = await getJSON("/.netlify/functions/member?me"); } catch (_) { ME = { member: false }; } }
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
let crateOpen = false; // keeps the crate menu open while you add to it
function crateMenu(s) {
  const list = MINE.crates.map(c => `<button data-into="${esc(c.name)}" data-set="${s.id}">${c.ids.includes(s.id) ? '<i class="dot"></i>' : ""}${esc(c.name)}</button>`).join("");
  return `<details class="crates"${crateOpen ? " open" : ""}><summary>(add to a crate)</summary><div class="crate-list">${list}<form id="newCrate" data-set="${s.id}"><input name="name" placeholder="a new crate" maxlength="40" autocomplete="off"><button class="cap">make</button></form></div></details>`;
}

/* ---------- the members' mixes: sessions and guest mixes from Patreon, played here through Mixcloud ---------- */
let MIXES = [], mixKind = "all", mixSound = "", mixQ = "";
const inMixSound = (m, snd) => !snd || (snd.newest ? MIXES.indexOf(m) < snd.newest : snd.re.test((m.genres || []).join(" ") + " " + m.title + " " + (m.about || "")));
const setItem = s => ({ id: "yt-" + s.id, set: s, title: s.artist + ", Grounded (" + s.n + ")", who: s.artist, kind: "grounded session", date: s.date, secs: s.secs, here: true, genres: (TAGS[s.id] && TAGS[s.id].genres) || [], about: s.sounds });
const allItems = () => [...MIXES, ...SETS.map(setItem)].sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
const mixShown = () => { const snd = SOUNDS.find(x => x.slug === mixSound);
  return allItems().filter(m => (mixKind === "all" || m.kind === mixKind) && (!snd || (m.set ? inSound(m.set, snd) : inMixSound(m, snd)))); };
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
const mixRow = m => {
  const set = m.set, i = set ? SETS.indexOf(set) : -1, on = set ? ytOn(set) : !!(MIXNOW && MIXNOW.mix.id === m.id && !MIXNOW.paused), can = !!(set || m.here);
  const name = set ? set.artist : rowName(m), genres = m.genres || [];
  const tl = set ? (tracksFor(set) ? `<button class="mtl" data-tracklist="${i}">(tracklist)</button>` : "") : (m.count ? `<button class="mtl" data-mixtl="${esc(m.id)}">(tracklist)</button>` : "");
  return `<div class="mix c${on ? " on" : ""}"><button class="mplay${can ? " pb" : " out"}" ${set ? `data-play="${i}"` : `data-mix="${esc(m.id)}"`} aria-label="${on ? "Pause" : can ? "Play" : "Open on Patreon:"} ${esc(name)}">${on ? PAUSEICON : can ? PLAYICON() : "(patreon)"}</button>`
    + `<button class="mname" data-mopen aria-expanded="false"><span class="v">${esc(name)}</span><span class="m"> \u00b7 ${esc(mixLine(m))}</span></button><span class="mlen">${m.secs ? Math.round(m.secs / 60) + " min" : ""}</span>`
    + `<span class="mx">${m.date ? `<span>${esc(fmtDate(m.date))}</span>` : ""}${!set && m.title !== name ? `<span>${esc(m.title)}</span>` : ""}${genres.map(g => `<button data-mixtag="${esc(g)}">${esc(g)}</button>`).join("")}${tl}${set ? `<a href="${setHref(i)}">(session page)</a>` : ""}</span></div>`;
};
let mixLimit = 20; // twenty at a time, then "(show more)"
const mixMoreHTML = n => n > mixLimit ? `<button data-mixmore>(show more)</button><span class="m"> \u00b7 ${mixLimit} of ${n}</span>` : "";
function showMixTracklist(m) { // members see every track, and pressing a time plays the mix from there
  if (!m.tracks) { openPop("for members", `<p>The tracklist for ${esc(mixWho(m.title))}'s session${m.count ? ", all " + (m.count < 60 ? word(m.count) : m.count) + " tracks," : ""} is for members. Sign in with Patreon if you're one already.</p>`, true); return; }
  openPop("tracklist", `<p>${esc(m.title)}</p><ol class="tl">${m.tracks.map(x => `<li>${x.t != null && m.key ? `<button class="ts" data-mixat="${x.t}" data-mixid="${esc(m.id)}">${hms(x.t)}</button>` : x.t != null ? `<span class="ts">${hms(x.t)}</span>` : `<span class="ts"></span>`}<span>${esc(x.a)}, <span class="song">${esc(x.s)}</span></span></li>`).join("")}</ol>`, false);
}
/* everything the members' room can play: the mixes that play here, and every Grounded set from YouTube */
const roomPool = () => [...MIXES.filter(m => m.here && m.secs > 60),
  ...SETS.map(s => ({ id: "yt-" + s.id, title: s.artist + ", Grounded (" + s.n + ")", who: s.artist, kind: "grounded session", secs: s.secs, date: s.date, set: s, here: true }))];
const roomName = x => x.who || mixWho(x.title);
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
    w.events.progress.on(pos => { if (MIXNOW && mixWidget === w) MIXNOW.pos = pos; });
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
  if (MIXNOW.via && MIXNOW.via.startsWith("crate:")) { const name = MIXNOW.via.slice(6), c = MINE.crates.find(x => x.name === name), ids = c ? c.ids : [];
    const next = SETS.find(s => s.id === ids[ids.indexOf(m.set && m.set.id) + 1]); if (next) { start(next, 0, false, name); return; } }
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
let mfindTimer = null, mfindSeq = 0;
function findMixes(q) {
  q = q.trim();
  const list = $("#mixList"), say = $("#mixSay"); if (!list) return;
  const shown = mixShown(); mixQ = q;
  const more = $("#mixMore");
  if (!q) { list.innerHTML = shown.slice(0, mixLimit).map(mixRow).join(""); if (more) more.innerHTML = mixMoreHTML(shown.length); say.textContent = shown.length + " sessions and mixes"; return; }
  if (more) more.innerHTML = ""; // a search shows every match
  const sd = new Map(setDocs().map(d => [d.s, d.words]));
  const { hits, fixed } = fuzzy(q, shown.map(m => ({ m, words: m.set ? new Set([...sd.get(m.set), ...norm(m.kind).split(" ")]) : new Set(norm([m.title, m.kind, m.about, ...(m.genres || []), ...(m.artists || []), ...(m.tracks || []).map(t => t.a + " " + t.s)].join(" ")).split(" ").filter(Boolean)) })));
  const local = hits.map(d => d.m);
  const paint = (ids = [], fixedThere = null) => {
    const rows = local.concat(shown.filter(m => ids.includes(m.id) && !local.includes(m)));
    list.innerHTML = rows.length ? rows.map(mixRow).join("") : `<p class="empty">nothing for “${esc(q)}” yet</p>`;
    const meant = fixed || fixedThere;
    say.textContent = rows.length + " found" + (meant ? " · showing “" + meant + "”" : "");
  };
  paint();
  if (!LIVE) return;
  clearTimeout(mfindTimer);
  const mine = ++mfindSeq;
  mfindTimer = setTimeout(async () => { try { const r = await getJSON("/.netlify/functions/mixes?q=" + encodeURIComponent(q)); if (mine === mfindSeq) paint(r.ids || [], r.fixed); } catch (_) {} }, 350);
}

/* ---------- pages ---------- */
const clock = t => new Date(t).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }); // the listener's own time
function upNext(r, n = 4) { // the next few sets and when they start, in the listener's own time
  return slotsAfter(r.at, n).map(x => ({ i: SETS.indexOf(x.set), set: x.set, at: clock(x.at) })); // (in the quiet, r is the set about to start)
}
const todayCaps = () => new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }).toUpperCase().replace(/^(\d+) (\w+) (\d+)$/, "$2 $1, $3");
const ringSVG = () => `<svg viewBox="0 0 440 440" aria-hidden="true"><g class="turn"><circle cx="220" cy="220" r="219" fill="none" stroke="#141210" stroke-width="1.2"/></g><circle id="sunDot" cx="220" cy="1" r="5" fill="#D9581F"/><circle id="calmArc" cx="220" cy="220" r="206" fill="none" stroke="#141210" stroke-width=".8" stroke-dasharray="0 1295" transform="rotate(-90 220 220)" opacity=".55"/><circle id="arc" cx="220" cy="220" r="219" fill="none" stroke="#141210" stroke-width="3" stroke-dasharray="0 1376" transform="rotate(-90 220 220)"/></svg>`;
const setRow = (s, i, note) => `<a class="set" href="${setHref(i)}" data-card="set:${i}"><span class="t"><span class="n">(${esc(s.n)})</span><span class="cap">${esc(s.artist)}</span>${SEEN.has(s.id) ? '<i class="dot" title="you have been here"></i>' : ""}</span><span class="s">${note ? esc(note) : esc(s.sounds.toLowerCase())}</span></a>`;
const setTile = (s, i, note) => `<a class="set tile" href="${setHref(i)}" data-card="set:${i}"><img src="${thumb(s.id)}" alt="" loading="lazy"><span class="txt"><span class="t"><span class="n">(${esc(s.n)})</span><span class="cap">${esc(s.artist)}</span>${SEEN.has(s.id) ? '<i class="dot" title="you have been here"></i>' : ""}</span><span class="s">${note ? esc(note) : esc(s.sounds.toLowerCase())}</span></span></a>`;
const fmtDay = iso => new Date(iso).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" }).toUpperCase().replace(",", "");
const fmtTime = iso => endPretty(new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })); // "19:00" -> "7pm"
const upcoming = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return EVENTS.filter(e => new Date(e.start) >= d); };
const fmtDate = iso => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }).toLowerCase();
const members = () => POSTS.filter(p => !p.public);
const postRow = p => `<div class="lab ev"><span class="cap">${esc(p.kind)}${p.date ? " · " + esc(fmtDate(p.date)) : ""}</span><span class="v">${esc(p.title)}</span>${p.who && p.who.length ? `<span class="v m">with ${p.who.map(personLink).join(", ")}</span>` : ""}${p.excerpt ? `<span class="v m">${esc(p.excerpt)}</span>` : ""}<a class="v ${p.public ? "" : "lock"}" style="font-size:19px" href="${esc(p.url)}" target="_blank" rel="noopener">${p.public ? "(listen on patreon)" : "(for members — listen on patreon)"}</a></div>`;
const personLink = n => PEOPLE.has(n) ? `<a href="#person-${slug(n)}" data-card="person:${esc(n)}">${esc(ALSO[n] || n)}</a>` : esc(n);

const views = {
  room() {
    const r = roomAt(Date.now()), q = r.quiet;
    return { where: "the room (" + (q ? "quiet" : r.set.n) + ")", html: `<section class="page room${q ? " is-quiet" : ""}">
<div class="left">
<div class="lab"><span class="cap mute">${q ? "a moment of quiet, then" : "on air now"}</span><span class="v name">${personLink(r.set.artist)}</span></div>
<div class="lab" style="margin-left:clamp(20px,4vw,60px)"><span class="cap" id="rSounds">${esc(r.set.sounds)}</span><span class="line">${q ? `<span>begins in</span><i></i><span id="rPos">${hms(r.left)}</span>` : `<span id="rPos">${hms(r.off)}</span><i></i><span id="rLen">${hms(r.len)}</span>`}</span>${q ? "" : `<span class="v mtrack" id="rTrack">${roomTrackHTML(r)}</span>`}</div>
<figure class="room-film"><button class="stillbtn" data-room aria-label="Listen in to the room"><img class="still" data-slot="${r.set.id}" src="${thumb(r.set.id)}" alt="${esc(r.set.artist)} at the decks for Grounded"><span class="playring">${q ? "wait" : PLAYICON()}</span></button>
<div class="acts">${q ? "" : `<button class="btn film" data-theatre="room">watch the film</button>`}<a class="btn" href="${setHref(r.i)}">the session</a><button class="btn" data-share="room">share</button></div></figure>
</div>
<div class="right">
<a class="ring${q ? " resting" : ""}" id="ring" href="${yt(r.set.id, r.off)}" target="_blank" rel="noopener" aria-label="Listen in to the room">${ringSVG()}<span class="say" id="say">${ringSay(q)}</span><span class="calm" id="calm"></span></a>
</div>
<div class="room-below">
<div class="lab later"><span class="cap">later on</span>${upNext(r).map(u => `<a class="v" href="${setHref(u.i)}" data-card="set:${u.i}"><span class="t">${u.at}</span>${esc(u.set.artist)}</a>`).join("")}</div>
${glimpseHTML()}
<div class="words"><p>Grounded is music filmed in a small room in Peckham, played all the way through, the way it was meant to be heard.</p><p>The room never closes. Whatever's playing now, everyone here is hearing it too. Between sessions, it rests for two minutes.</p><p>Take your shoes off. Stay as long as you like.</p></div>
</div>
<div class="rug-wrap extra"><div class="rug-lab"><span class="cap">the rug</span><span id="rugSay" class="mute"></span></div><div class="rug" id="rug" role="button" tabindex="0" aria-label="Leave a stone on the rug">${stonesHTML()}</div></div>
<p class="just"><button class="btn" data-just>${JUST ? "show the small things" : "just listen"}</button></p>
</section>` };
  },
  sets(arg, snd) {
    const mine = !snd && ME.member && MIXES.length; // members see every mix here too, not only the Grounded sessions
    const sw = mine ? `<div class="kinds"><a href="#sets"${arg !== "mixes" ? " aria-current=page" : ""}>grounded sessions</a><a href="#sets-mixes"${arg === "mixes" ? " aria-current=page" : ""}>members' mixes (${MIXES.length})</a></div>` : "";
    if (mine && arg === "mixes") return { where: "members' mixes (" + MIXES.length + ")", html: `<section class="page">${sw}<div class="mixes" id="mixList">${MIXES.map(mixRow).join("")}</div></section>` };
    const m = String(arg || "").match(/^(.*?)(?:-?(\d+))?$/);
    const sound = snd ? SOUNDS.find(x => x.slug === m[1]) : null;
    const pool = sound ? SETS.filter(s => inSound(s, sound)) : SETS;
    const page = Math.max(1, +m[2] || 1), pages = Math.max(1, Math.ceil(pool.length / PER_PAGE));
    const base = sound ? "#sound-" + sound.slug + "-" : "#sets-";
    const slice = pool.slice((page - 1) * PER_PAGE, page * PER_PAGE);
    const tabs = `<div class="sounds"><span class="mute">or by sound</span>${SOUNDS.map(x => `<a href="${sound === x ? "#sets" : "#sound-" + x.slug}"${sound === x ? " aria-current=page" : ""}>${esc(x.name)}</a>`).join("")}</div>`;
    return { where: sound ? sound.name + " (" + pool.length + ")" : "sessions (" + SETS.length + ")", html: `<section class="page">
${sw}<label class="find big"><span class="cap">look for</span><input id="find" type="search" placeholder="an artist, a track, a sound…" autocomplete="off"></label>${tabs}
<div class="sets tiles" id="setList">${slice.map(s => setTile(s, SETS.indexOf(s))).join("")}</div>
<div class="pager" id="pager"><span>page ${page} of ${pages}</span>${page > 1 ? `<a href="${base}${page - 1}">previous</a>` : ""}${page < pages ? `<a href="${base}${page + 1}">next page</a>` : ""}</div>
<p class="mute foot-note">every session recorded at Shai Space, ${sound ? "newest first" : "newest first, back to (001)"}</p>
</section>` };
  },
  sound(arg) { return views.sets(arg, true); },
  mixes() { return views.members(); },
  members() { // the members' room: the home page's twin, in a rose light, with the member's own name
    const r = mixRoomAt(Date.now()), inRoom = inMroom(), all = mixShown();
    const kinds = ["all", "grounded session", ...new Set(MIXES.map(m => m.kind))];
    const now = MIXNOW && MIXNOW.room ? MIXNOW.mix : r && r.mix, full = now && (mixById(now.id) || now), off = mroomPos(r);
    const pic = now && (now.set ? thumb(now.set.id) : full.picture); // a set's own still, or the picture in the Patreon post; never Mixcloud's
    const first = ME.member && ME.name ? esc(String(ME.name).trim().split(/\s+/)[0]) : "";
    const join = `<button data-signin>(sign in with patreon)</button> <a href="https://www.patreon.com/cw/ShaiSpace1" data-window>(become a member)</a>`;
    return { where: "members", html: `<section class="page room members-room">
<div class="onair-head"><span class="cap"><i class="dot onair"></i>${first ? "welcome back, " + first : "for members"} · the members' room</span></div>
${now ? `<div class="left">
<div class="lab blurb"><span class="v">every grounded session and guest mix<br>back to back, all day and all night</span><span class="v mute phase" id="phaseSay"></span></div>
<div class="lab"><span class="cap">listening with</span><span class="v name">${esc(roomName(now))}</span></div>
<div class="lab" style="margin-left:clamp(20px,4vw,60px)"><span class="cap">${esc(now.kind)}${now.date ? " · " + esc(fmtDate(now.date)) : ""}</span><span class="line"><span id="mPos">${hms(off)}</span><i></i><span>${hms(now.secs)}</span></span><span class="v mtrack" id="mTrack">${esc(nowLine(nowTrack(now, off)))}</span></div>
${pic ? `<figure style="margin:0 0 0 clamp(20px,4vw,60px)"><button class="stillbtn" data-mixroom aria-label="Listen in to the members' room"><img class="still"${now.set ? ` data-slot="${now.set.id}"` : ""} src="${esc(pic)}" alt="${esc(now.title)}"><span class="playring">${inRoom ? "(listening)" : PLAYICON()}</span></button><figcaption class="cap-note">(now) ${esc(now.title)}</figcaption></figure>` : `<p class="cap-note" style="margin:0 0 0 clamp(20px,4vw,60px)">(now) ${esc(now.title)}</p>`}
<div class="lab later"><span class="cap">later in the members' room</span>${mixSlotsAfter(r ? r.at : Date.now(), 4).map(x => `<span class="v"><span class="t">${clock(x.at)}</span>${esc(roomName(x.mix))}</span>`).join("")}</div>
</div>
<div class="right">
<a class="ring${inRoom ? "" : " resting"}" id="mring" href="#members" data-mixroom aria-label="Listen in to the members' room">${ringSVG().replace('id="arc"', 'id="marc"')}<span class="say" id="msay">${inRoom ? "listening" : BIGPLAY}</span></a>
<div class="words">${first ? `<p>${hello()}, ${first}.</p><p>The room behind the room: every session and mix we've recorded, playing day and night, and every member here hears the same thing.</p>` : `<p>The room behind the room: every session and mix we've recorded, playing day and night, for the people who keep Shai going.</p><p>${join}</p>`}</div>
</div>` : `<div class="left"><p class="empty">${LIVE ? "(the members' room opens as soon as the first mixes are in)" : "(the members' room opens once the site is connected to Patreon)"}</p></div>`}
<div class="rug-wrap mlist">
<label class="find big"><span class="cap">look for</span><input id="mfind" type="search" placeholder="an artist, a track, a session…" autocomplete="off"></label>
<div class="sounds">${kinds.map(k => `<button data-mixkind="${esc(k)}"${k === mixKind ? " aria-current=page" : ""}>${esc(k === "all" ? "everything" : k.replace(/mix$/, "mixe") + "s")}</button>`).join("")}</div>
<div class="sounds"><span class="mute">or by sound</span>${SOUNDS.map(x => `<button data-mixsound="${x.slug}"${x.slug === mixSound ? " aria-current=page" : ""}>${esc(x.name)}</button>`).join("")}</div>
<div class="mixes" id="mixList">${all.slice(0, mixQ ? all.length : mixLimit).map(mixRow).join("") || `<p class="empty">(no members' mixes yet)</p>`}</div>
<p class="mixmore" id="mixMore">${mixQ ? "" : mixMoreHTML(all.length)}</p>
<p class="mute foot-note" id="mixSay">${all.length} sessions and mixes${ME.member ? ` · <button data-signout>(sign out)</button>` : ""}</p>
</div>
</section>` };
  },
  set(arg) { // liner notes on a laptop: the name across the top, then picture, details and what you can do; one column on a phone
    const i = +arg, s = SETS[i]; if (!s) return views.sets();
    seen(s.id);
    const more = thread(s.artist).sets.filter(x => x !== s);
    const resume = MINE.pos[s.id] > 60 && MINE.pos[s.id] < s.secs - 60 ? MINE.pos[s.id] : 0, kept = MINE.kept.includes(s.id);
    const genres = (TAGS[s.id] && TAGS[s.id].genres) || [], tl = tracksFor(s);
    return { where: "grounded (" + s.n + ")", html: `<section class="page setp">
<header class="sp-top"><div class="lab"><span class="cap">grounded (${esc(s.n)}) · listening with</span><span class="v big">${personLink(s.artist)}</span></div></header>
<figure class="sp-pic"><button class="stillbtn" data-play="${i}" aria-label="Play ${esc(s.artist)}'s session here"><img class="still" data-slot="${s.id}" src="${thumb(s.id)}" alt="${esc(s.artist)} at the decks for Grounded"><span class="playring">${PLAYICON()}</span></button><figcaption class="cap-note">(${esc(s.n)}) filmed at Shai Space <button class="wide-only" data-theatre="${i}">(watch the film)</button></figcaption></figure>
<dl class="sp-facts">
<dt class="cap">sounds</dt><dd>${esc(s.sounds.toLowerCase())}${s.mood ? `<span class="mute">, ${esc(s.mood.toLowerCase())}</span>` : ""}</dd>
${genres.length ? `<dt class="cap">tags</dt><dd class="tags">${genres.map(g => `<a href="#look-${encodeURIComponent(g)}">${esc(g)}</a>`).join("")}</dd>` : ""}
<dt class="cap">length</dt><dd>${length(s.secs)}</dd>
${tl && tl.count ? `<dt class="cap">tracks</dt><dd>${tl.count < 60 ? word(tl.count) : tl.count}</dd>` : ""}
<dt class="cap">filmed</dt><dd>Shai Space, Peckham</dd>
</dl>
<div class="sp-acts"><a href="${yt(s.id)}" target="_blank" rel="noopener" data-play="${i}">(listen in)</a>${resume ? `<a href="${yt(s.id, resume)}" data-play="${i}" data-at="${resume}">(carry on from ${hms(resume)})</a>` : ""}<button data-keep="${s.id}">${kept ? "(kept)" : "(keep)"}</button><button data-share="${i}">(share)</button>${crateMenu(s)}${tracklistHTML(s, i)}</div>
${more.length ? `<div class="sp-more"><span class="cap">also from ${esc(s.artist)}</span>${more.map(x => `<a href="${setHref(SETS.indexOf(x))}" data-card="set:${SETS.indexOf(x)}">(${esc(x.n)}) ${esc(x.sounds.toLowerCase())}</a>`).join("")}</div>` : ""}
</section>` };
  },
  on() {
    const list = upcoming();
    return { where: "what's on", html: `<section class="page two">
<div class="list">${(o => o ? `<div class="lab now-at-shai"><span class="cap"><i class="dot${o.live ? " onair" : ""}"></i>${o.live ? "on now at shai" : "next at shai"}</span><span class="v">${esc(o.e.title)}<span class="mute"> · ${o.live ? (o.e.end ? "until " + endPretty(o.e.end) : "tonight") : esc(fmtDay(o.e.start).toLowerCase()) + ", " + fmtTime(o.e.start)}</span></span></div>` : "")(onNow())}${list.length ? list.map((e, k) => `<div class="lab ev"><span class="cap">${k === 0 ? '<i class="dot"></i>' : ""}${fmtDay(e.start)}</span><span class="v" data-card="event:${EVENTS.indexOf(e)}" data-event="${EVENTS.indexOf(e)}">${esc(e.title)}</span><span class="v m">${esc(e.kind)}, ${esc(e.where)}${(e.who || e.with || []).length ? " · with " + (e.who || e.with).map(personLink).join(", ") : ""}</span><span class="v line" style="font-size:20px"><span>${fmtTime(e.start)}</span><i></i><span>${esc(e.end.replace(":00", "").replace(/^(\d+):?(\d*)$/, (m, h, mm) => (+h > 12 ? (+h - 12) + (mm ? "." + mm : "") + "pm" : +h + (mm ? "." + mm : "") + (+h < 12 ? "am" : "pm"))))}</span><a href="${esc(e.url)}" style="margin-left:18px">(tickets)</a></span></div>`).join("") : `<p class="empty">nothing listed just now</p>`}</div>
<div class="list past">${pastHTML()}</div>
<div class="shai-strip-wrap"><div class="shai-strip" id="shaiStrip" aria-hidden="true">${[0, 1, 2, 3].map(k => `<figure><img src="${esc(PHOTOS[k % PHOTOS.length])}" alt="" loading="lazy"></figure>`).join("")}</div><p class="cap-note">come and listen with us — tea is on us, last entry when the music starts</p></div>
</section>` };
  },
  shelf(arg) {
    const pick = SHELF.find(r => r.id === arg) || SHELF[0];
    const pickers = [...new Set(SHELF.map(r => r.by))];
    const tile = r => `<a class="rec-tile${r === pick ? " on" : ""}" href="#shelf-${esc(r.id)}" draggable="false">${r.cover
      ? `<img src="${esc(r.cover)}" alt="${esc(r.title)} by ${esc(r.artist)}" loading="lazy" draggable="false">`
      : `<span class="plain"><span class="cap">${esc(r.artist)}</span><span>${esc(r.title)}</span></span>`}<span class="under"><span class="cap">${esc(r.artist)}</span><span>picked by ${esc(r.by)}</span></span></a>`;
    const player = pick.album ? `<iframe class="bc" title="${esc(pick.title)} on Bandcamp" src="https://bandcamp.com/EmbeddedPlayer/album=${esc(pick.album)}/size=small/bgcol=f0ece3/linkcol=d9581f/transparent=true/" seamless></iframe>` : "";
    return { where: "the shelf (" + SHELF.length + ")", html: `<section class="page">
<div class="lab" style="margin-bottom:22px"><span class="cap">the shelf</span><span class="v" style="font-size:26px">records ${pickers.length > 1 ? "we and our guests" : "we"} keep reaching for</span></div>
<div class="strip" id="strip">${SHELF.map(tile).join("")}</div>
<p class="mute strip-hint">drag or scroll sideways · press a record to hear it</p>
<div class="pick">
<div class="lab"><span class="cap">${esc(pick.artist)}</span><span class="v big" style="font-size:clamp(32px,4vw,48px)">${esc(pick.title)}</span></div>
<div class="lab"><span class="v m">${esc(pick.line)}</span><span class="v m">${esc(pick.label)} · picked by ${personLink(SAME[pick.by.toLowerCase()] || pick.by)}</span></div>
${player}
<div class="links" style="margin-left:clamp(28px,5vw,70px)"><a href="${esc(pick.url)}">(listen and buy on ${esc(pick.where)})</a></div>
</div>
<p class="mute" style="margin-top:44px;max-width:560px;font-size:19px">Everyone who plays Grounded leaves three records on the shelf. Buy them from the people who made them.</p>
</section>` };
  },
  people() {
    const names = [...PEOPLE.keys()].sort((a, b) => a.localeCompare(b));
    return { where: "people (" + names.length + ")", html: `<section class="page"><div class="lab" style="margin-bottom:30px"><span class="cap">everyone who has played</span><span class="v" style="font-size:26px">open anyone to follow their thread through Shai</span></div><div class="people">${names.map(personLink).join("")}</div></section>` };
  },
  person(arg) { // their thread through Shai: every night, set, mix and record, in time order, then everything of theirs to play
    const name = [...PEOPLE.keys()].find(n => slug(n) === arg); if (!name) return views.people();
    const t = thread(name), now = Date.now(), latest = t.sets[0];
    const mixes = MIXES.filter(m => mentions(m.title, name) || mixWho(m.title).toLowerCase() === name.toLowerCase());
    const when = s => { if (s.date) return +new Date(s.date); const m = String(s.age || "").match(/(\d+|an?)\s+(min|hour|day|week|mo|yr|year)/i); if (!m) return now; const n = /^\d/.test(m[1]) ? +m[1] : 1; return now - n * { min: 6e4, hour: 36e5, day: 864e5, week: 6048e5, mo: 2592e6, yr: 31536e6, year: 31536e6 }[m[2].toLowerCase()]; };
    const rows = [
      ...t.events.map(e => ({ at: +new Date(e.start), mark: +new Date(e.start) > now ? "soon" : "night", cap: +new Date(e.start) > now ? "coming up" : "at shai", text: esc(e.title), href: +new Date(e.start) > now ? e.url : "" })),
      ...t.sets.map(s => ({ at: when(s), mark: "play", cap: "grounded (" + esc(s.n) + ")", text: esc(s.sounds.toLowerCase()), play: `data-play="${SETS.indexOf(s)}"`, href: "#set-" + SETS.indexOf(s) })),
      ...mixes.map(m => ({ at: +new Date(m.date), mark: m.here ? "play" : "night", cap: esc(m.kind), text: esc(m.title), mix: m.id })),
      ...t.picks.map(r => ({ at: r.at ? +new Date(r.at) : now - 1, mark: "shelf", cap: "on the shelf", text: esc(r.artist) + ", " + esc(r.title), href: "#shelf-" + esc(r.id) }))
    ].sort((a, b) => a.at - b.at);
    const day = at => new Date(at).toLocaleDateString("en-GB", { month: "short", year: "numeric" }).toLowerCase();
    const row = r => `<li class="th-row th-${r.mark}"><span class="th-when">${r.mark === "soon" ? "next" : day(r.at)}</span><i class="th-dot" aria-hidden="true"></i><span class="th-what"><span class="cap">${r.cap}</span>${r.mix ? `<button class="th-text" data-mix="${esc(r.mix)}">${r.text}</button>` : r.href ? `<a class="th-text" href="${esc(r.href)}">${r.text}</a>` : `<span class="th-text">${r.text}</span>`}</span></li>`;
    const heard = heardIn(name, t);
    return { where: "people", html: `<section class="page person">
<div class="pp-top">
<figure class="pp-pic">${latest ? `<button class="stillbtn" data-play="${SETS.indexOf(latest)}" aria-label="Play ${esc(name)}'s latest session"><img class="still" data-slot="${latest.id}" src="${thumb(latest.id)}" alt="${esc(name)} at the decks for Grounded"><span class="playring">${PLAYICON()}</span></button><figcaption class="cap-note">(${esc(latest.n)}) their latest session</figcaption>` : ""}</figure>
<div class="lab"><span class="cap">people in the room</span><span class="v big">${esc(ALSO[name] || name)}</span><span class="v"><button class="btn" data-share="person:${esc(name)}">share</button></span><span class="v mute pp-count">${[t.sets.length && word(Math.min(t.sets.length, 19)) + (t.sets.length === 1 ? " grounded session" : " grounded sessions"), mixes.length && word(Math.min(mixes.length, 19)) + (mixes.length === 1 ? " mix" : " mixes"), t.events.length && word(Math.min(t.events.length, 19)) + (t.events.length === 1 ? " night at shai" : " nights at shai")].filter(Boolean).join(" · ")}</span></div>
</div>
${rows.length ? `<div class="pp-thread"><div class="lab"><span class="cap">their thread through shai</span></div><ol class="th">${rows.map(row).join("")}</ol></div>` : ""}
${t.sets.length || mixes.length ? `<div class="pp-play"><div class="lab"><span class="cap">everything of theirs to play</span></div>
${t.sets.length ? `<div class="sets tiles">${t.sets.map(s => setTile(s, SETS.indexOf(s))).join("")}</div>` : ""}
${mixes.length ? `<div class="mixes">${mixes.map(mixRow).join("")}</div>` : ""}</div>` : ""}
${heard.length ? `<div class="pp-heard"><span class="cap">their music in other sets</span>${heard.map(x => `<a href="${setHref(SETS.indexOf(x))}" data-card="set:${SETS.indexOf(x)}">(${esc(x.n)}) ${esc(x.artist)}</a>`).join("")}</div>` : ""}
</section>` };
  },
  look(arg) { return views.sets(); }, // a search, filled in after the page is drawn (see go)
  kept() {
    const kept = MINE.kept.map(id => SETS.find(s => s.id === id)).filter(Boolean);
    const going = Object.keys(MINE.pos).map(id => SETS.find(s => s.id === id)).filter(s => s && MINE.pos[s.id] < s.secs - 60);
    const row = (s, crate) => `<span class="krow">${setRow(s, SETS.indexOf(s))}${crate ? `<button class="mute" data-out="${esc(crate)}|${s.id}" aria-label="Take out of ${esc(crate)}">(take out)</button>` : ""}</span>`;
    const crates = MINE.crates.map(c => {
      const list = c.ids.map(id => SETS.find(s => s.id === id)).filter(Boolean);
      return `<div class="crate"><div class="lab"><span class="cap">${esc(c.name)} · ${list.length} ${list.length === 1 ? "session" : "sessions"}</span><span class="v links">${list.length ? `<a href="${setHref(SETS.indexOf(list[0]))}" data-play="${SETS.indexOf(list[0])}" data-crate="${esc(c.name)}">(play the crate)</a>` : ""}<button data-drop-crate="${esc(c.name)}">(remove crate)</button></span></div><div class="sets">${list.map(s => row(s, c.name)).join("") || `<p class="empty">empty for now — add sessions from any session's page</p>`}</div></div>`;
    }).join("");
    return { where: "kept", html: `<section class="page">
<div class="lab" style="margin-bottom:26px"><span class="cap">kept</span><span class="v" style="font-size:26px">the sessions you've kept, and your crates</span></div>
${going.length ? `<div class="lab sub"><span class="cap">carry on</span></div><div class="sets" style="margin-bottom:34px">${going.map(s => `<a class="set" href="${setHref(SETS.indexOf(s))}" data-play="${SETS.indexOf(s)}" data-at="${MINE.pos[s.id]}"><span class="t"><span class="n">(${esc(s.n)})</span><span class="cap">${esc(s.artist)}</span></span><span class="s">from ${hms(MINE.pos[s.id])} of ${hms(s.secs)}</span></a>`).join("")}</div>` : ""}
<div class="lab sub"><span class="cap">kept sessions</span></div>
<div class="sets" style="margin-bottom:40px">${kept.map(s => row(s)).join("") || `<p class="empty">press (keep) on any session to find it here</p>`}</div>
${crates}
<form id="newCrate" class="find" style="margin-top:34px"><span class="cap">new crate</span><input name="name" placeholder="sunday mornings, for the drive…" maxlength="40" autocomplete="off"><button class="cap">make</button></form>
<p class="mute" style="max-width:560px;font-size:18px;margin-top:30px">Kept on this device for now. Once membership moves onto the site, your crates follow you everywhere.</p>
</section>` };
  },
  notes() {
    return { where: "the notebook", html: `<section class="page two">
<div class="list">
<div class="lab"><span class="cap">the notebook</span><span class="v big">notes left in the room</span></div>
<p style="margin:0;max-width:520px;font-size:22px">A record that found you at the right time. A night on the rugs. Something you heard here and can't shake. Leave a few lines; we read every one before it goes up.</p>
<form id="noteForm" class="note-form">
<textarea name="text" rows="6" maxlength="700" placeholder="write here…" required></textarea>
<div class="note-fields"><input name="about" maxlength="80" placeholder="about — a record, a set, a night"><input name="name" maxlength="40" placeholder="your name — optional"></div>
<div class="links"><button type="submit">(leave the note)</button><span class="mute" id="noteSay" style="font-size:18px"></span></div>
</form>
</div>
<div class="list notes" id="notesList"><p class="empty">(opening the notebook)</p></div>
</section>` };
  },
  about() {
    return { where: "about", html: `<section class="page about-page">
<p>We opened Shai Space in Peckham because we wanted somewhere to connect. A room with rugs, good speakers and cups of tea, where people could sit together with music that's soulful and searching (jazz, soul, dub, ambient, gospel, sounds from across the diaspora) and actually hear it.</p>
<p>Grounded grew out of those evenings. We started filming the sessions so people who couldn't get to Peckham could still sit in. Now some of the people who come through our door found us that way, from the other side of the world.</p>
<div class="gap"></div>
<p>Until now it's all lived on other people's platforms, in between adverts and whatever the feed wanted to show you next. This site is our attempt at a home for it: everything we've recorded, in one calm place, where nothing is pulling you somewhere else.</p>
<p>Look for an artist, a track or a sound, and we'll show you the sessions it turns up in. Follow someone's thread from their first night at Shai to their latest mix. Find the records our guests keep going back to, and buy them from the people who made them. Or press play on the room and leave it running while you work, cook or rest.</p>
<div class="gap"></div>
<p>Every set here was played by someone we trust, for a room they cared about. Most of the money from the music on YouTube goes to its rights holders, as it should, so the people who become members are what let us keep filming, keep the tea free and keep the doors open.</p>
<p class="sign">Reuben (Shai-lo) and Sami</p>
<div class="end">
<button class="listen" data-room aria-label="Listen in to the room"><i>${PLAYICON()}</i>(listen in)</button>
<div class="small"><a href="#sets">look for something</a> \u00b7 <a href="#on">what's on at Shai</a> \u00b7 <a href="#members">become a member</a></div>
</div>
</section>` };
  },
  stats() { return { where: "the numbers", html: `<section class="page stats-page" id="statsPage"><p class="empty">(opening the numbers)</p></section>` }; },
  "notes-admin"() {
    return { where: "the notebook · to read", html: `<section class="page"><div class="lab" style="margin-bottom:24px"><span class="cap">waiting to be read</span><span class="v" style="font-size:26px">approve or remove each note</span></div><div id="adminList"></div></section>` };
  },
  circle() {
    return { where: "the circle", html: `<section class="page two">
<div class="list">
<div class="lab"><span class="cap">the shai circle</span><span class="v big">pull up a cushion</span></div>
<p style="margin:0;max-width:520px;font-size:23px">Our WhatsApp Community: news from the room, first go at tickets, and a place to swap what you've been listening to. No algorithm, just us.</p>
<div class="links"><a href="https://chat.whatsapp.com/Iyo92ZsUs3uB7xvQyGdakM">(join on whatsapp)</a></div>
</div>
<figure style="margin:0"><img class="photo" src="img/friends.jpg" alt="Two friends laughing on the rugs at Shai"><figcaption class="cap-note">after a session, on the rugs</figcaption></figure>
</section>` };
  }
};

let route = "room";
function go(stay) {
  const h = location.hash.slice(1) || "room", y = scrollY;
  if (!stay) crateOpen = false;
  const keep = /^shelf/.test(h) && route === "shelf" && $("#strip") ? $("#strip").scrollLeft : null;
  if (h === "notes") { location.replace("#room"); return; } // the notebook rests for now; its page comes back later
  const gk = h.match(/^grounded-(.+)$/), gi = gk ? SETS.findIndex(s => setKey(s) === gk[1].toLowerCase()) : -1;
  if (gk && T0 && gi >= 0) { MINE.pos[SETS[gi].id] = T0; saveMine(); } // someone shared this moment: "carry on from" starts there
  if (T0 && SETS.length) { T0 = 0; history.replaceState(null, "", location.pathname + location.hash); }
  const m = gk ? [h, "set", String(gi)] : h.match(/^(sets|set|person|sound|shelf|look)-(.+)$/);
  const name = m ? m[1] : h, arg = m ? m[2] : null;
  const v = (views[name] || views.room)(arg);
  route = views[name] ? name : "room";
  $("#view").innerHTML = v.html;
  $("#where").textContent = v.where;
  document.querySelectorAll(".nav a").forEach(a => a.toggleAttribute("aria-current", a.getAttribute("href") === "#" + (route === "set" || route === "sound" || route === "look" ? "sets" : route === "shelf" ? "shelf" : route === "person" ? "people" : route === "mixes" ? "members" : route)));
  document.querySelectorAll(".nav a[aria-current]").forEach(a => a.setAttribute("aria-current", "page"));
  clearTimeout(cardTimer); card.classList.remove("on");
  $("#back").hidden = route === "room";
  if (route === "room") paintRug();
  const find = $("#find"); if (find) find.addEventListener("input", () => findSets(find.value));
  const mfind = $("#mfind"); if (mfind) { mfind.addEventListener("input", () => findMixes(mfind.value)); if (mixQ) { mfind.value = mixQ; findMixes(mixQ); } } // a search survives the page redrawing
  if (keep !== null) { $("#strip").scrollLeft = keep; } else scrollTo(0, stay ? y : 0);
  const strip = $("#strip"); if (strip) dragStrip(strip);
  if (route === "look" && find) { let q = ""; try { q = decodeURIComponent(arg); } catch (_) { q = arg; } find.value = q; findSets(q); }
  if (route === "notes") loadNotes();
  if (route === "notes-admin") adminNotes();
  if (route === "stats") openStats();
  if (!stay) note("view", { p: route === "notes-admin" ? "notes" : route });
  if ((route === "members") !== document.documentElement.classList.contains("in-members")) { // walking into or out of the members' room: the light changes over a second, not a minute
    const h = document.documentElement; h.classList.add("swap"); h.classList.toggle("in-members", route === "members"); setTimeout(() => h.classList.remove("swap"), 1600);
  }
  document.documentElement.classList.toggle("on-about", route === "about");
  moreOpen(["shelf", "members", "mixes", "kept", "about", "circle"].includes(route));
  paintLight(); tick(); place(); hereFollow();
}
function dragStrip(el) { // press and drag the row of records sideways
  let x0 = 0, s0 = 0, moved = false, down = false;
  el.addEventListener("pointerdown", e => { if (e.pointerType !== "mouse") return; down = true; moved = false; x0 = e.clientX; s0 = el.scrollLeft; });
  el.addEventListener("pointermove", e => { if (!down) return; const dx = e.clientX - x0; if (!moved && Math.abs(dx) > 4) { moved = true; el.classList.add("dragging"); el.setPointerCapture(e.pointerId); } if (moved) el.scrollLeft = s0 - dx; });
  const up = () => { down = false; setTimeout(() => el.classList.remove("dragging"), 0); };
  el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
  el.addEventListener("click", e => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
}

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
  const out = new Map(), m = slack(w);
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
let findTimer = null, findSeq = 0;
function findSets(q) {
  q = q.trim();
  const list = $("#setList"), pager = $("#pager"); if (!list) return;
  if (!q) { go(); const f = $("#find"); f && f.focus(); return; }
  const { hits, fixed } = fuzzy(q, setDocs());
  const local = hits.map(d => d.s);
  const paint = (more = [], posts = 0, fixedThere = null) => {
    const extra = [];
    more.forEach(m => { const s = setFor(m.n, m.who); if (s && !local.includes(s) && !extra.some(e => e.s === s)) extra.push({ s, note: "in the tracklist" }); });
    const rows = local.map(s => setTile(s, SETS.indexOf(s))).concat(extra.map(e => setTile(e.s, SETS.indexOf(e.s), e.note)));
    const meant = fixed || fixedThere;
    list.innerHTML = rows.length ? rows.join("") : `<p class="empty">nothing for “${esc(q)}” yet</p>`;
    pager.innerHTML = `<span>${rows.length} found${meant ? ` · showing “${esc(meant)}”` : ""}</span>${posts ? `<a href="#members">and ${posts} in the members' mixes</a>` : ""}`;
  };
  paint();
  if (!LIVE) return;
  clearTimeout(findTimer);
  const mine = ++findSeq;
  findTimer = setTimeout(async () => {
    try { const r = await getJSON("/.netlify/functions/tracklists?q=" + encodeURIComponent(q)); if (mine === findSeq) paint(r.tracks || [], (r.posts || []).length, r.fixed); } catch (_) {}
  }, 350);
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

/* ---------- back: one step back through the pages, or up a level if arriving fresh ---------- */
let depth = 0, stepping = false;
const parent = () => route === "set" || route === "sound" ? "#sets" : route === "person" ? "#people" : "#room";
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
  if (e.target.closest("[data-room]")) { e.preventDefault(); stillStart(); const r = roomAt(Date.now()); if (r.quiet && mode !== "link") { restInRoom(r); return; } if (!start(r.set, r.off, true)) open(yt(r.set.id, r.off), "_blank", "noopener"); return; }
  const p = e.target.closest("[data-play]");
  if (p && !p.dataset.at && MIXNOW && mixWidget && MIXNOW.mix.set === SETS[+p.dataset.play] && !MIXNOW.via) { e.preventDefault(); mixWidget.togglePlay(); return; }
  if (p && p.classList.contains("pb") && current && current.set === SETS[+p.dataset.play] && playing && player && player.getPlayerState && !current.room) {
    e.preventDefault(); const was = player.getPlayerState() === 1; togglePause(e);
    p.innerHTML = was ? PLAYICON() : PAUSEICON; p.closest(".mix") && p.closest(".mix").classList.toggle("on", !was); return; }
  if (p) { const s = SETS[+p.dataset.play], at = +p.dataset.at || 0; e.preventDefault(); if (p.closest("#pop")) closePop(); if (!start(s, at, false, p.dataset.crate || null)) open(yt(s.id, at), "_blank", "noopener"); return; }
  const big = e.target.closest("[data-theatre]");
  if (big) { // start it if it isn't already playing, then make it big
    e.preventDefault(); const w = big.dataset.theatre;
    const already = playing && current && (w === "room" ? current.room : current.set === SETS[+w]);
    if (!already) { if (w === "room") listenRoom(); else start(SETS[+w], MINE.pos[SETS[+w].id] || 0, false); }
    theatre(true); return;
  }
  const mx = e.target.closest("[data-mix]");
  if (mx) { e.preventDefault(); const m = mixById(mx.dataset.mix); if (!m) return;
    if (!m.here) { open(m.url, "_blank", "noopener"); return; }
    if (!m.key) { openPop("for members", `<p>${esc(m.title)} is for members. Sign in with Patreon if you're one already.</p>`, true); return; }
    if (MIXNOW && MIXNOW.mix === m && mixWidget) { mixWidget.togglePlay(); return; }
    playMix(m, 0, false); return; }
  if (e.target.closest("[data-mixroom]")) { e.preventDefault(); listenMixRoom(); return; }
  if (e.target.closest("[data-glimpse]")) { e.preventDefault(); openPop("the members' room", `<p>Behind the room there's another one. It plays every Grounded session and every guest mix we've ever recorded, back to back, day and night, with the name of each song as it plays. It's for the people who keep Shai going.</p>`, true); return; }
  if (e.target.closest("[data-tease]")) { e.preventDefault(); openPop(ME.member ? "for listener members" : "for members", ME.member
    ? `<p>The name of every song as it plays, and the full tracklist for every session, come with the Listener tier.</p>`
    : `<p>Members see the name of every song as it plays, every tracklist, and the members' room: every session and guest mix, all day and night.</p>`, true); return; }
  const ev = e.target.closest("[data-event]");
  if (ev && !fine.matches) { e.preventDefault(); const x = EVENTS[+ev.dataset.event]; if (x) openPop(fmtDay(x.start).toLowerCase(), eventCardHTML(x), false); return; }
  const mtl = e.target.closest("[data-mixtl]");
  if (mtl) { e.preventDefault(); const m = mixById(mtl.dataset.mixtl); if (m) showMixTracklist(m); return; }
  const mat = e.target.closest("[data-mixat]");
  if (mat) { e.preventDefault(); const m = mixById(mat.dataset.mixid), at = +mat.dataset.mixat; closePop();
    if (MIXNOW && MIXNOW.mix === m && mixWidget) mixWidget.seek(at); else playMix(m, at, false); return; }
  const mtag = e.target.closest("[data-mixtag]");
  if (mtag) { e.preventDefault(); const f = $("#mfind"); if (f) { f.value = mtag.dataset.mixtag; findMixes(f.value); f.scrollIntoView({ block: "center", behavior: "smooth" }); } return; }
  const mk = e.target.closest("[data-mixkind]");
  if (mk) { e.preventDefault(); mixKind = mk.dataset.mixkind; mixLimit = 20; go(true); return; }
  const mo = e.target.closest("[data-mopen]");
  if (mo) { e.preventDefault(); const row = mo.closest(".mix"), open = !row.classList.contains("open"); row.classList.toggle("open", open); mo.setAttribute("aria-expanded", open); return; }
  if (e.target.closest("[data-mixmore]")) { e.preventDefault(); mixLimit += 20; const shown = mixShown(), list = $("#mixList");
    list.insertAdjacentHTML("beforeend", shown.slice(mixLimit - 20, mixLimit).map(mixRow).join("")); $("#mixMore").innerHTML = mixMoreHTML(shown.length); return; }
  const ms = e.target.closest("[data-mixsound]");
  if (ms) { e.preventDefault(); mixSound = mixSound === ms.dataset.mixsound ? "" : ms.dataset.mixsound; mixLimit = 20; go(true); return; }
  if (e.target.closest("#mixClose")) { e.preventDefault(); stopMix(); return; }
  if (e.target.closest("#veilClose")) { e.preventDefault(); theatre(false); return; }
  if (e.target.closest("[data-signin]")) { e.preventDefault(); patreonWindow("/.netlify/functions/member?login"); return; }
  const win = e.target.closest("a[data-window]");
  if (win) { e.preventDefault(); patreonWindow(win.href); return; }
  if (e.target.closest("[data-signout]")) { e.preventDefault(); fetch("/.netlify/functions/member?logout").finally(async () => { stopMix(); await refreshMember(); await loadMixes(); go(true); }); return; }
  const tl = e.target.closest("[data-tracklist]");
  if (tl) { e.preventDefault(); showTracklist(+tl.dataset.tracklist); return; }
  if (e.target.closest("#popClose") || e.target.id === "pop") { e.preventDefault(); closePop(); return; }
  const keep = e.target.closest("[data-keep]");
  if (keep) { e.preventDefault(); const id = keep.dataset.keep; MINE.kept = MINE.kept.includes(id) ? MINE.kept.filter(x => x !== id) : [id, ...MINE.kept]; saveMine(); go(true); return; }
  const into = e.target.closest("[data-into]");
  if (into) { e.preventDefault(); const c = MINE.crates.find(x => x.name === into.dataset.into), id = into.dataset.set; if (c) { c.ids = c.ids.includes(id) ? c.ids.filter(x => x !== id) : [...c.ids, id]; saveMine(); crateOpen = true; go(true); } return; }
  const drop = e.target.closest("[data-drop-crate]");
  if (drop) { e.preventDefault(); if (confirmDrop(drop)) { MINE.crates = MINE.crates.filter(x => x.name !== drop.dataset.dropCrate); saveMine(); go(true); } return; }
  const out = e.target.closest("[data-out]");
  if (out) { e.preventDefault(); const [name, id] = out.dataset.out.split("|"); const c = MINE.crates.find(x => x.name === name); if (c) { c.ids = c.ids.filter(x => x !== id); saveMine(); go(true); } return; }
});
// removing a crate asks once, in place: the first press turns the word into "(sure? press again)"
function confirmDrop(el) { if (el.dataset.sure) return true; el.dataset.sure = "1"; el.textContent = "(sure? press again)"; setTimeout(() => { if (el.isConnected) { delete el.dataset.sure; el.textContent = "(remove crate)"; } }, 4000); return false; }
document.addEventListener("submit", e => {
  const f = e.target;
  if (f.id === "newCrate") {
    e.preventDefault();
    const name = f.name.value.trim().slice(0, 40), id = f.dataset.set;
    if (!name) return;
    let c = MINE.crates.find(x => x.name.toLowerCase() === name.toLowerCase());
    if (!c) { c = { name, ids: [] }; MINE.crates.push(c); }
    if (id && !c.ids.includes(id)) c.ids.push(id);
    saveMine(); crateOpen = !!id; go(true);
  }
  if (f.id === "noteForm") { e.preventDefault(); sendNote(f); }
  if (f.id === "keyForm") { e.preventDefault(); try { sessionStorage.setItem("grounded-key", f.key.value.trim()); } catch (_) {} if (route === "stats") openStats(); else adminNotes(); }
});
/* the members' note: a small card over the page */
function openPop(title, body, join) { $("#popTitle").textContent = title; $("#popBody").innerHTML = body; $("#popJoin").hidden = !join; $("#popSign").hidden = !join || ME.member; $("#pop").hidden = false; $("#popClose").focus(); }
function closePop() { $("#pop").hidden = true; }
addEventListener("keydown", e => { if (e.key !== "Escape") return; if (!$("#pop").hidden) closePop(); else if (THEATRE) theatre(false); });
$("#barBtn").addEventListener("click", e => {
  if (MIXNOW) { e.preventDefault(); if (mixWidget) mixWidget.togglePlay(); return; }
  if (mode === "loading") { e.preventDefault(); stillStart(); listenRoom(e); return; }
  if (mode !== "yt") { const r = roomAt(Date.now()); const a = document.createElement("a"); a.href = yt(r.set.id, r.off); a.target = "_blank"; a.rel = "noopener"; a.click(); return; }
  togglePause(e);
});

/* ---------- every second: move the room on ---------- */
function paintBar() {
  if (MIXNOW) {
    const nx = MIXNOW.room ? (mixSlotsAfter(Date.now(), 1)[0] || {}).mix : null;
    const fromRoom = MIXNOW.via === "room", rn = fromRoom ? (slotsAfter(Date.now(), 1)[0] || {}).set : null;
    $("#barState").innerHTML = '<i class="dot"></i>' + (MIXNOW.room ? "members" : "listening"); $("#barNow").textContent = MIXNOW.mix.title;
    $("#barNext").textContent = nx ? "next, " + (nx.who || nx.title) : rn ? "next, " + rn.artist : ""; $("#barBtn").textContent = MIXNOW.paused ? "listen" : "pause";
    document.body.classList.remove("quiet"); return;
  }
  const r = roomAt(Date.now()), own = playing && current && !current.room;
  const s = own ? current.set : r.set;
  const quietNow = !own && r.quiet;
  $("#barState").innerHTML = playing ? '<i class="dot"></i>listening' : '<i class="dot onair"></i>';
  $("#barNow").textContent = quietNow ? "a moment of quiet" : s.artist + ", Grounded (" + s.n + ")";
  const next = quietNow ? r.set : (slotsAfter(r.at, 1)[0] || {}).set;
  $("#barNext").textContent = next ? "next, " + next.artist + (quietNow ? " in " + hms(r.left) : "") : "";
  if (own && current.mroom) { const nm = (mixSlotsAfter(Date.now(), 1)[0] || {}).mix; $("#barState").innerHTML = '<i class="dot"></i>members'; $("#barNext").textContent = nm ? "next, " + roomName(nm) : ""; }
  $("#barBtn").textContent = playing && ((current && current.quiet) || (player && player.getPlayerState && player.getPlayerState() === 1)) ? "pause" : "listen";
  document.body.classList.toggle("quiet", quietNow);
}
let roomKey = "";
const BIGPLAY = '<svg class="bigplay" width="46" height="52" viewBox="0 0 16 18" aria-hidden="true"><path d="M2 2.6c0-1.2 1.3-1.9 2.3-1.3l10 6.4c.9.6.9 2 0 2.6l-10 6.4C3.3 17.3 2 16.6 2 15.4z" fill="currentColor"/></svg>';
const ringSay = q => q ? "a moment of quiet" : stillFrom ? "listening" : BIGPLAY;
function tick() {
  if (!SETS.length) return;
  if (playing) place();
  const r = roomAt(Date.now()), frac = r.quiet ? 0 : r.off / r.len;
  if (MIXNOW) { $("#done").style.width = (Math.min(1, MIXNOW.pos / (MIXNOW.mix.secs || 1)) * 100).toFixed(2) + "%"; paintPill(); }
  else if (!(playing && current && !current.room)) $("#done").style.width = (frac * 100).toFixed(2) + "%";
  else if (player && player.getCurrentTime) {
    const t = player.getCurrentTime() || 0; $("#done").style.width = (t / current.set.secs * 100).toFixed(2) + "%";
    if (t > 60 && Math.floor(t) % 10 === 0) { MINE.pos[current.set.id] = Math.floor(t); saveMine(); } // so you can carry on later
  }
  paintBar();
  if (route === "members") { // the members' room moves on like the room itself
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
    const arc = $("#arc"); if (arc) arc.setAttribute("stroke-dasharray", (1376 * frac).toFixed(1) + " 1376");
    const pos = $("#rPos"); if (pos) pos.textContent = hms(r.quiet ? r.left : r.off);
    const rt = $("#rTrack"); if (rt && ME.member && ME.tracklists) rt.textContent = nowLine(nowTrack({ set: r.set }, r.off));
    const gw = $("#gWho"), gm = gw && mixRoomAt(Date.now()); if (gm) { gw.textContent = roomName(gm.mix); $("#gWhat").textContent = " \u00b7 " + (gm.mix.set ? "grounded session" : gm.mix.kind); }
    const ring = $("#ring"); if (ring) ring.href = yt(r.set.id, r.off);
    const key = (r.quiet ? "quiet-" : "") + r.at;
    if (roomKey && key !== roomKey) { roomKey = key; go(true); return; } // a set has ended or begun
    roomKey = key;
    const say = $("#say"), sv = ringSay(r.quiet); if (say && say.dataset.v !== sv) { say.dataset.v = sv; say.innerHTML = sv; }
    paintStill();
  }
}

/* ---------- counting, kindly: how the site is used, with no cookies, no ids and nothing about the person ----------
   This browser remembers only the day, week and month it last said hello, so each person counts once a day, once a
   week and once a month. Listening is counted in minutes. Counts go in a small batch every fifteen minutes and when the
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
setInterval(() => { // a minute of listening: what kind, which session or mix, and the hour in the listener's own day
  if (COUNT.off) return;
  let k = "", id = "";
  if (MIXNOW && !MIXNOW.paused) { k = MIXNOW.room ? "members' room" : MIXNOW.via === "room" ? "the room" : MIXNOW.mix.set ? "a session" : "mix"; id = MIXNOW.mix.title; }
  else if (playing && current && !current.quiet && player && player.getPlayerState && player.getPlayerState() === 1) { k = current.room ? "the room" : current.mroom ? "members' room" : "a session"; id = current.set.artist + ", Grounded (" + current.set.n + ")"; }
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
  ["#popJoin,a[data-window]", "become a member"], ["[data-mixroom]", "members' room"], ["#ring,[data-room]", "listen to the room"], ["[data-play]", "play a session"], ["[data-mix]", "play a mix"],
  ["[data-event]", "event card"], ["[data-keep]", "keep"], ["[data-into]", "add to a crate"], ["[data-theatre]", "watch bigger"], ["#mixPill", "mix pill"], ["#barBtn", "playbar"],
  [".pick .links a,.strip a", "the shelf"], ["a[href*='tickettailor']", "tickets"], ["a[href*='chat.whatsapp']", "join the circle"], ["#rug", "leave a stone"], ["[data-mixtag]", "genre tag"],
  ["[data-mixkind],[data-mixsound],.sounds a", "filter"]];
document.addEventListener("click", e => { for (const [sel, a] of ACTS) if (e.target.closest(sel)) { note("act", { a }); return; } }, true);
document.addEventListener("submit", e => { if (e.target.id === "noteForm") note("act", { a: "leave a note" }); if (e.target.id === "newCrate") note("act", { a: "make a crate" }); }, true);
document.addEventListener("change", e => { if (e.target.id === "find" || e.target.id === "mfind") { const q = e.target.value.trim(); if (q.length > 1) note("find", { q }); } }, true); // what people look for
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
    getJSON("data/sets.json"), opt("data/events.json"), opt("data/shelf.json"), opt("data/played.json"), opt("data/dayparts.json"),
    opt("/.netlify/functions/latest"), opt("data/dates.json"), opt("data/photos.json"), opt("data/tags.json")]);
  EVENTS = EVENTS || []; SHELF = SHELF || []; PLAYED = PLAYED || {};
  Object.entries((parts && parts.parts) || {}).forEach(([id, p]) => { if (PARTS[p.part] !== undefined) DAYPARTS[id] = p.part; });
  if (Array.isArray(latest)) { const known = new Set(SETS.map(s => s.id)); SETS = [...latest.filter(s => !known.has(s.id)), ...SETS]; }
  const dates = (D && D.dates) || {}; SETS.forEach(s => { if (dates[s.id] && !s.date) s.date = dates[s.id]; });
  if (ph && Array.isArray(ph.photos) && ph.photos.length) PHOTOS = ph.photos;
  TAGS = (tg && tg.sets) || {};
  WEEKS = new Map(); MWEEKS = new Map();
  const cancelled = () => { const bare = v => String(v || "").replace(/^ev_/, ""), gone = new Set((PLAYED.cancelled || []).map(bare)); EVENTS = EVENTS.filter(e => !gone.has(bare(e.id)) && !gone.has(bare(String(e.url || "").split("/").pop()))); }; // nights that were called off
  cancelled(); PEOPLE = buildPeople();
  go(); setInterval(tick, 1000); setInterval(paintLight, 60 * 1000);
  // then everything else, side by side, filling in as it arrives
  const [posts, tickets, stones, tracks, audio] = await Promise.all([opt("/.netlify/functions/patreon"), opt("/.netlify/functions/tickets"), opt("/.netlify/functions/stones"), opt("/.netlify/functions/tracklists"), opt("/.netlify/functions/mixes?sessions"), refreshMember(), loadMixes()]);
  if (tracks && Array.isArray(tracks.sets)) TRACKS = tracks;
  AUDIO = (audio && audio.sessions) || {};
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
addEventListener("resize", () => { place(); placeDock(); });
paintLight();
loadYT();
boot().catch(() => { $("#view").innerHTML = '<p class="empty">(the room could not open just now — try again in a moment)</p>'; });
}
