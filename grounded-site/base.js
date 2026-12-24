/* Grounded, 1 of 8: the basics. Helpers, the menu, the data, who has played, and the room's week. */
/* Grounded: the room, every set, what's on, the shelf, people.
   Data comes from data/*.json; on the live site the Netlify functions add
   new YouTube sets, Patreon posts and Ticket Tailor events on top. */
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
/* the play button (option B): a soft triangle inside a thin ring, like the room's circle; two soft bars while it plays */
const PLAYICON = (fill = "currentColor") => `<svg width="15" height="17" viewBox="0 0 16 18" aria-hidden="true" style="margin-left:3px"><path d="M2 2.6c0-1.2 1.3-1.9 2.3-1.3l10 6.4c.9.6.9 2 0 2.6l-10 6.4C3.3 17.3 2 16.6 2 15.4z" fill="${fill}"/></svg>`;
const PAUSEICON = `<svg width="14" height="16" viewBox="0 0 14 16" aria-hidden="true"><rect x="1" y="1" width="4" height="14" rx="1.6" fill="currentColor"/><rect x="9" y="1" width="4" height="14" rx="1.6" fill="currentColor"/></svg>`;

/* additions kept out of index.html: their styles, two more pages in the menu, and the members' note.
   The menu sits in the top bar, between "grounded" and the page's name, where the line was. */
document.head.insertAdjacentHTML("beforeend", '<link rel="stylesheet" href="room.css"><link rel="stylesheet" href="members.css"><link rel="stylesheet" href="design.css">');
{ const nav = document.querySelector(".nav"), top = document.querySelector(".top"); if (nav && top) { const rule = top.querySelector(".rule"); if (rule) rule.replaceWith(nav); else top.after(nav); nav.classList.add("in-top"); } if (nav) nav.innerHTML = '<div class="nav-main"><a href="#room">listen</a><a href="#sets">sessions</a><a href="#people">people</a><a href="#members">members</a><button class="nav-open" aria-expanded="false" aria-controls="navMore">more</button></div>'
  + '<div class="nav-more" id="navMore"><a href="#on">what\'s on</a><a href="#shelf">the shelf</a><a href="#kept">saved</a><a href="#about">about</a><a href="#circle">the circle</a></div>'; }
const moreOpen = on => { document.documentElement.classList.toggle("more-open", on); const b = document.querySelector(".nav-open"); if (b) { b.setAttribute("aria-expanded", on); b.textContent = on ? "\u00d7" : "more"; b.setAttribute("aria-label", on ? "fewer pages" : "more pages"); } };
document.addEventListener("click", e => { if (e.target.closest(".nav-open")) moreOpen(!document.documentElement.classList.contains("more-open")); });
document.body.insertAdjacentHTML("beforeend", `<div class="pop" id="pop" hidden role="dialog" aria-modal="true" aria-labelledby="popTitle"><div class="box"><span class="cap" id="popTitle">for members</span><div id="popBody"></div><div class="links" style="font-size:21px"><button data-signin id="popSign">(sign in with patreon)</button><a id="popJoin" href="https://www.patreon.com/cw/ShaiSpace1" data-window>(become a member)</a><button id="popClose">(close)</button></div></div></div>`);

let SETS = [], EVENTS = [], SHELF = [], POSTS = [], PLAYED = {};
let PEOPLE = new Map(); // name -> { sets, events, posts }
let SEEN = new Set();
try { SEEN = new Set(JSON.parse(localStorage.getItem("grounded-seen") || "[]")); } catch (_) {}
const seen = id => { SEEN.add(id); try { localStorage.setItem("grounded-seen", JSON.stringify([...SEEN])); } catch (_) {} };
/* where you got to in a session, on this device. What members save lives with their membership (see crates.js);
   anything kept here from before moves across the first time they sign in */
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
