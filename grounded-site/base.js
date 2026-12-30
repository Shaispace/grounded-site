/* Grounded, 1 of 8: the basics. Helpers, the menu, the data, who has played, and the room's week. */
/* Grounded: the room, every set, what's on, passed on, people.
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
const yt = (id, t) => { const s = SETS.find(x => x.id === id && x.sound); return s ? "https://www.mixcloud.com" + s.sound : ytFilm(id, t); }; // a session with no film opens its sound
const ytFilm = (id, t) => "https://www.youtube.com/watch?v=" + id + (t ? "&t=" + Math.floor(t) + "s" : "");
/* the play button (option B): a soft triangle inside a thin ring, like the room's circle; two soft bars while it plays */
const PLAYICON = (fill = "currentColor") => `<svg width="15" height="17" viewBox="0 0 16 18" aria-hidden="true" style="margin-left:3px"><path d="M1.57 5.1C1.6 4.76 1.63 4.23 1.7 3.88C1.78 3.54 1.88 3.26 2.01 3.04C2.14 2.82 2.3 2.67 2.48 2.57C2.67 2.46 2.87 2.41 3.12 2.41C3.37 2.41 3.66 2.46 3.99 2.56C4.33 2.67 4.81 2.92 5.1 3.06C5.4 3.2 5.54 3.28 5.75 3.4C5.97 3.51 6.19 3.62 6.41 3.73C6.62 3.84 6.84 3.95 7.06 4.06C7.27 4.18 7.49 4.29 7.7 4.41C7.92 4.52 8.13 4.64 8.34 4.77C8.55 4.89 8.76 5.01 8.97 5.14C9.17 5.27 9.38 5.4 9.58 5.54C9.79 5.67 9.99 5.81 10.19 5.95C10.39 6.08 10.59 6.22 10.8 6.36C11 6.49 11.12 6.55 11.41 6.75C11.7 6.95 12.24 7.29 12.55 7.56C12.85 7.82 13.08 8.08 13.24 8.33C13.4 8.59 13.49 8.84 13.51 9.11C13.52 9.38 13.47 9.65 13.33 9.93C13.18 10.21 12.96 10.5 12.66 10.78C12.36 11.06 11.81 11.41 11.51 11.61C11.22 11.81 11.09 11.85 10.88 11.97C10.66 12.08 10.45 12.19 10.23 12.3C10.02 12.41 9.8 12.52 9.58 12.63C9.37 12.74 9.15 12.85 8.94 12.97C8.73 13.08 8.52 13.2 8.31 13.32C8.1 13.45 7.9 13.58 7.7 13.71C7.49 13.85 7.3 13.99 7.1 14.13C6.9 14.26 6.7 14.41 6.51 14.55C6.31 14.69 6.11 14.83 5.91 14.97C5.71 15.11 5.58 15.22 5.3 15.37C5.02 15.53 4.56 15.78 4.23 15.89C3.9 16 3.59 16.05 3.32 16.04C3.05 16.02 2.82 15.94 2.63 15.81C2.44 15.68 2.31 15.49 2.2 15.27C2.09 15.04 2.01 14.77 1.96 14.44C1.91 14.11 1.9 13.62 1.88 13.29C1.87 12.96 1.88 12.75 1.86 12.48C1.85 12.21 1.83 11.93 1.81 11.66C1.78 11.39 1.75 11.11 1.72 10.84C1.69 10.57 1.66 10.29 1.63 10.02C1.6 9.75 1.57 9.47 1.55 9.2C1.53 8.93 1.51 8.66 1.5 8.38C1.48 8.11 1.48 7.84 1.48 7.56C1.48 7.29 1.48 7.02 1.49 6.74C1.5 6.47 1.51 6.19 1.52 5.92C1.54 5.65 1.54 5.44 1.57 5.1Z" fill="${fill}"/></svg>`;
const PAUSEICON = `<svg width="14" height="16" viewBox="0 0 14 16" aria-hidden="true"><path d="M1.2 2.6C1.3 1.3 2.2.9 3.1 1 4.4 1.1 5 1.9 4.9 3.1L5.1 13.2C5.1 14.6 4.2 15.1 3 15 1.8 15 1 14.4 1.1 13.1ZM9.1 2.9C9 1.7 9.9 1.1 11 1.2 12.2 1.2 12.9 1.8 12.9 2.8L12.7 13C12.7 14.2 12 14.8 10.9 14.7 9.7 14.7 9 14.1 9 13Z" fill="currentColor"/></svg>`;

/* additions kept out of index.html: their styles, two more pages in the menu, and the members' note.
   The menu sits in the top bar, between "grounded" and the page's name, where the line was. */
{ const b = document.getElementById("back"); if (b) { b.setAttribute("aria-label", "back"); b.innerHTML = '<svg viewBox="0 0 30 16" width="30" height="16" aria-hidden="true"><path d="M28.6 8.5C22.4 7.4 16.2 8.9 10.3 8.2C7.3 7.9 4.6 8 1.7 8.1M8.3 1.8C6.6 4.3 4.4 6.4 1.6 8.1C4.1 9.4 6.4 11.4 8 14.1" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>'; } }
document.head.insertAdjacentHTML("beforeend", '<link rel="stylesheet" href="room.css"><link rel="stylesheet" href="members.css"><link rel="stylesheet" href="design.css">');
{ const nav = document.querySelector(".nav"), top = document.querySelector(".top"); if (nav && top) { const rule = top.querySelector(".rule"); if (rule) rule.replaceWith(nav); else top.after(nav); nav.classList.add("in-top"); } if (nav) nav.innerHTML = '<div class="nav-main"><a href="#room" class="home-mark" aria-label="Grounded, home"><i></i></a><a href="#room">on air</a><a href="#sets">sessions</a><a href="#people">people</a><a href="#members">members</a><button class="nav-open" aria-expanded="false" aria-controls="navMore">more</button></div>'
  + '<div class="nav-more" id="navMore"><a href="#on">what\'s on</a><a href="#passed">passed on</a><a href="#about">about</a><button class="lights" id="lights"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12.3 2.4C17.6 2.4 21.7 6.7 21.6 12.1C21.5 17.5 17.3 21.7 11.9 21.6C6.6 21.5 2.4 17.2 2.4 11.9C2.5 6.7 6.8 2.5 12.3 2.4Z" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M12.3 2.4C17.6 2.4 21.7 6.7 21.6 12.1C21.5 17.5 17.3 21.7 11.9 21.6C12.3 15.2 11.8 8.8 12.3 2.4Z" fill="currentColor"/></svg><span></span></button></div>'; }
/* the lights: cream and ink swapped over, if someone asks for it. Kept on their device; the head of index.html reads it before anything is drawn */
const isDark = () => document.documentElement.classList.contains("dark");
const sayLights = () => { const b = document.getElementById("lights"), t = isDark() ? "lights up" : "lights down"; if (b) { b.title = t; b.setAttribute("aria-label", t); b.lastElementChild.textContent = t; } const m = document.querySelector("meta[name=theme-color]"); if (m) m.content = isDark() ? "#353231" : "#F0ECE3"; };
let turning = 0;
const turnLights = () => { const h = document.documentElement; h.classList.add("turning"); void h.offsetWidth; clearTimeout(turning); turning = setTimeout(() => h.classList.remove("turning"), 900); }; // the page's colour changes in under a second, instead of its usual slow minute
document.addEventListener("click", e => {
  if (!e.target.closest("#lights")) return;
  turnLights(); document.documentElement.classList.toggle("dark");
  try { localStorage.setItem("grounded-dark", isDark() ? "1" : "0"); } catch (_) {}
  sayLights();
});
sayLights();
const moreOpen = on => { document.documentElement.classList.toggle("more-open", on); const b = document.querySelector(".nav-open"); if (b) { b.setAttribute("aria-expanded", on); b.textContent = on ? "\u00d7" : "more"; b.setAttribute("aria-label", on ? "fewer pages" : "more pages"); } };
document.addEventListener("click", e => { if (e.target.closest(".nav-open")) moreOpen(!document.documentElement.classList.contains("more-open")); });
document.body.insertAdjacentHTML("beforeend", `<div class="pop" id="pop" hidden role="dialog" aria-modal="true" aria-labelledby="popTitle"><div class="box"><span class="cap" id="popTitle">for members</span><div id="popBody"></div><div class="links" style="font-size:21px"><button data-signin id="popSign">(sign in with patreon)</button><a id="popJoin" href="#members" data-offer>(become a member)</a><button id="popClose">(close)</button></div></div></div>`);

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
SOUNDS.unshift({ name: "new to the room", slug: "new-to-the-room", newest: 61 }); // everything from the last two months, counted in days
const isNew = (x, days) => !!x.date && Date.now() - Date.parse(x.date) < days * 864e5;
const inSound = (s, snd) => snd.newest ? isNew(s, snd.newest) : snd.re.test(s.sounds + " " + s.mood + " " + s.tags.join(" "));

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
/* an album listening always says so, or the artist's name reads as if they'll be there. New ones on Ticket Tailor called "Album Listening: (record) by (artist)" get it by themselves */
const isAlbum = e => e.kind === "album listening" || /^(shai space presents:?\s+)?album listening\b/i.test(e.title || "");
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
    known.forEach(n => mentions(text, n) && (!isAlbum(e) || text.includes(n)) && who.add(n)); // an album called "... Its Grace" isn't GRACE coming to play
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
   a set leans towards the parts of the day it suits (data/dayparts.json), never plays twice within a day,
   and never comes back at the same time of day twice in one week. Sets run back to back, with no silence between them,
   so the room can be left playing in a café or a shop. */
const PARTS = { waking: 7, morning: 11, afternoon: 15, golden: 19, late: 23, night: 3 }; // the middle of each part, London hours
let DAYPARTS = {}; // id -> the parts Reuben chose for it
const ONLY = new Set(); // the ones that never start outside those parts ("only" in data/dayparts.json)
/* anything he hasn't placed (a new session, a members' mix) learns from what he has: each genre or word in its title
   votes for the parts he gave the sets that share it, and it takes every part that scores close to the best */
const PLAIN = /^(and|the|of|from|to|a|with|sounds?|music|journey|across|beyond|deep|alternative|alt|into|for)$/;
const soundWords = t => [...new Set((String(t).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/r ?& ?b/g, "rnb").replace(/hip[- ]hop/g, "hiphop").match(/[a-z]+/g) || []).filter(w => !PLAIN.test(w)))];
const wordsOf = s => soundWords([s.sounds, s.mood, ...((TAGS[s.id] && TAGS[s.id].genres) || [])].filter(Boolean).join(" "));
let TAUGHT = null;
function learnParts(words) {
  const all = Object.keys(PARTS);
  if (!TAUGHT) TAUGHT = SETS.filter(s => DAYPARTS[s.id]).map(s => ({ parts: DAYPARTS[s.id], words: wordsOf(s) }));
  if (!TAUGHT.length) return ["afternoon"];
  const share = (l, p) => l.filter(x => x.parts.includes(p)).length / l.length, score = all.map(p => share(TAUGHT, p));
  for (const w of words) {
    const like = TAUGHT.filter(x => x.words.includes(w)); if (!like.length) continue;
    const pull = Math.log(1 + TAUGHT.length / like.length) * like.length / (like.length + 1);
    all.forEach((p, i) => score[i] += pull * share(like, p));
  }
  const top = Math.max(...score);
  return all.filter((p, i) => score[i] >= top * .7);
}
let LEARNT = new Map();
const partsOf = s => { if (DAYPARTS[s.id]) return DAYPARTS[s.id]; if (!LEARNT.has(s.id)) LEARNT.set(s.id, learnParts(wordsOf(s))); return LEARNT.get(s.id); };
const fromHome = (parts, h) => Math.min(...parts.map(p => circ(PARTS[p], h))); // hours from the nearest part it suits
const barred = (s, h) => ONLY.has(s.id) && fromHome(partsOf(s), h) >= 2; // each part runs two hours either side of its middle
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
/* when each set (or mix) played last week, so the new week can keep it away from the same hours. Counted from 28 December 2026,
   starting over every 13 weeks so a visitor's screen never has to work back further than that */
function lastWeek(ws, make, idOf) {
  const n = Math.round((ws - Date.UTC(2026, 11, 28, 5)) / (7 * 86400e3)), heard = new Map();
  if (n > 0 && n % 13) for (const x of make(weekStart(ws - 3 * 86400e3))) { const id = idOf(x); if (!heard.has(id)) heard.set(id, []); heard.get(id).push(lonHour(x.at)); }
  return (id, h) => (heard.get(id) || []).filter(x => circ(x, h) < 3).length * 4;
}
/* a new session starts with a guessed length. When the real one is filled in, "guess" and "from" in data/sets.json keep the week already under way as it was */
const lenIn = (s, ws) => s.guess && ws < Date.parse(s.from) ? s.guess : s.secs;
let WEEKS = new Map();
function week(ws) {
  if (WEEKS.has(ws)) return WEEKS.get(ws);
  const end = nextWeek(ws), R = rng(Math.floor(ws / 1000)), plays = new Map(), out = [];
  const known = SETS.filter(s => !s.date || Date.parse(s.date) < ws), POOL = known.length > 3 ? known : SETS; // sessions that arrive mid-week join the next week, so the order never jumps
  const again = lastWeek(ws, week, x => x.set.id);
  let t = ws, last = [];
  while (t < end) {
    const h = lonHour(t);
    let best = null, bs = Infinity;
    for (const s of POOL) {
      const p = plays.get(s.id) || [];
      if (last.includes(s.id) || p.some(x => t - x.t < 20 * 3600e3) || p.some(x => circ(x.h, h) < 3)) continue;
      const v = fromHome(partsOf(s), h) + again(s.id, h) + p.length * 3 + R() * 2.5;
      if (v < bs && !barred(s, h)) { bs = v; best = s; } // checked last, so the rest of the week keeps its order
    }
    if (!best) { const free = POOL.filter(s => !last.includes(s.id) && !barred(s, h)); best = free[Math.floor(R() * free.length)] || POOL[0]; }
    const secs = Math.min(lenIn(best, ws), (end - t) / 1000); // only the last set of a week can be cut short
    out.push({ set: best, at: t, secs });
    if (!plays.has(best.id)) plays.set(best.id, []);
    plays.get(best.id).push({ t, h });
    last = [best.id, ...last].slice(0, Math.min(10, POOL.length - 1));
    t = Math.round(t + secs * 1000);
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
  const slot = w[k], off = Math.max(0, (t - slot.at) / 1000);
  return { set: slot.set, i: SETS.indexOf(slot.set), off, len: slot.secs, at: slot.at };
}
/* what to play when something in a room ends (key: which one ended). A film can finish a little before or after its listed length,
   and a brand new one's length is only a guess, so: never the one that just ended again, and the next one from its first note
   unless the room is already a minute into it */
function follow(now, later, ended, key) {
  const line = [now, ...later], k = line.findIndex(x => key(x) === ended), nx = line[k + 1] || now;
  return { ...nx, off: nx === now && now.off > 60 ? now.off : nx.skip || 0 }; // skip: a TV starts some sessions a little way in (tv.js)
}
const roomAfter = id => { const r = roomAt(Date.now()); return follow(r, slotsAfter(r.at, 4), id, x => x.set.id); };
