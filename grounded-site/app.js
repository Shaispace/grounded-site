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
const yt = (id, t) => "https://www.youtube.com/watch?v=" + id + (t ? "&t=" + Math.floor(t) + "s" : "");
const PER_PAGE = 12;

let SETS = [], EVENTS = [], SHELF = [], POSTS = [], PLAYED = {};
let PEOPLE = new Map(); // name -> { sets, events, posts }
let SEEN = new Set();
try { SEEN = new Set(JSON.parse(localStorage.getItem("grounded-seen") || "[]")); } catch (_) {}
const seen = id => { SEEN.add(id); try { localStorage.setItem("grounded-seen", JSON.stringify([...SEEN])); } catch (_) {} };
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
const SAME = { "alexander nut": "Alex Nut", "reuben": "Shai-lo" }; // one person, two names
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
  P.forEach((t, n) => { t.events.sort((x, y) => String(x.start).localeCompare(String(y.start))); if (!t.sets.length && !t.events.length && !t.posts.length && !t.picks.length) P.delete(n); });
  return P;
}

/* ---------- the room: every set in turn, newest first, timed to the clock ---------- */
const ANCHOR = Date.UTC(2026, 11, 21, 0, 0, 0);
let TOTAL = 1;
function roomAt(t) {
  let off = (((t - ANCHOR) / 1000) % TOTAL + TOTAL) % TOTAL, i = 0;
  while (off >= SETS[i].secs) { off -= SETS[i].secs; i++; }
  return { set: SETS[i], i, off };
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
function place() {
  if (!playing) { screen.classList.add("hide"); return; }
  screen.classList.remove("hide");
  const slot = current && document.querySelector(`[data-slot="${current.set.id}"]`);
  if (slot) { // sits on the page itself, so it scrolls with the picture instead of chasing it
    const r = slot.getBoundingClientRect();
    Object.assign(screen.style, { position: "absolute", left: (r.left + scrollX) + "px", top: (r.top + scrollY) + "px", width: r.width + "px", height: r.height + "px" });
  } else {
    const w = Math.min(356, innerWidth - 32);
    Object.assign(screen.style, { position: "fixed", left: (innerWidth - w - 16) + "px", top: (innerHeight - 56 - 16 - Math.max(200, w * 9 / 16)) + "px", width: w + "px", height: Math.max(200, w * 9 / 16) + "px" });
  }
}
function start(set, at, room) {
  current = { set, room }; seen(set.id);
  if (mode === "loading") { pending = () => { if (!start(set, at, room)) open(yt(set.id, at), "_blank", "noopener"); }; return true; }
  if (mode !== "yt") return false;
  playing = true;
  if (!player) {
    player = new YT.Player("yt", { videoId: set.id, playerVars: { start: Math.floor(at), autoplay: 1, rel: 0, modestbranding: 1, playsinline: 1 },
      events: { onStateChange: e => { if (e.data === 0) advance(); } } });
  } else player.loadVideoById({ videoId: set.id, startSeconds: Math.floor(at) });
  place(); paintBar(); return true;
}
function advance() {
  if (current && current.room) { const r = roomAt(Date.now() + 1500); start(r.set, r.off, true); }
  else { playing = false; place(); paintBar(); }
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
  else { if (current && current.room) { const r = roomAt(Date.now()); player.loadVideoById({ videoId: r.set.id, startSeconds: Math.floor(r.off) }); } else player.playVideo(); $("#barBtn").textContent = "pause"; }
}

/* ---------- the playbar's uneven ripple ---------- */
(function wave() {
  const L = 1200, y = x => { const t = 2 * Math.PI * x / L, a = .55 + .45 * Math.sin(3 * t + .7); return 7 + .55 * a * (2 * Math.sin(11 * t) + 1.1 * Math.sin(19 * t + 1.3) + .6 * Math.sin(37 * t + .4)); };
  let d = "M0 " + y(0).toFixed(2);
  for (let x = 4; x <= 2 * L; x += 4) d += " L" + x + " " + y(x % L).toFixed(2);
  $("#w1").setAttribute("d", d); $("#w2").setAttribute("d", d);
})();

/* ---------- hover cards ---------- */
const card = $("#card");
let cardTimer = null;
const fine = matchMedia("(hover: hover) and (pointer: fine)");
function cardFor(key) {
  const [kind, val] = key.split(":");
  if (kind === "set") { const s = SETS[+val]; return { img: thumb(s.id), name: s.artist, meta: "(" + s.n + ") · " + Math.round(s.secs / 60) + " min", text: (s.mood ? s.mood + ". " : "") + s.sounds + "." }; }
  if (kind === "person") {
    const t = thread(val), s = t.sets[0], past = t.events.filter(e => new Date(e.start) < new Date());
    if (s) return { img: thumb(s.id), name: val, meta: t.sets.length + (t.sets.length > 1 ? " sets" : " set"), text: "Latest: (" + s.n + ") " + s.sounds + "." };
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

/* ---------- pages ---------- */
const clock = t => new Date(t).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/London" });
function upNext(r, n = 4) { // the next few sets and when they start, London time
  const out = []; let t = Date.now() + (r.set.secs - r.off) * 1000;
  for (let k = 1; k <= n; k++) { const i = (r.i + k) % SETS.length; out.push({ i, set: SETS[i], at: clock(t) }); t += SETS[i].secs * 1000; }
  return out;
}
const todayCaps = () => new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }).toUpperCase().replace(/^(\d+) (\w+) (\d+)$/, "$2 $1, $3");
const ringSVG = () => `<svg viewBox="0 0 440 440" aria-hidden="true"><g class="turn"><circle cx="220" cy="220" r="219" fill="none" stroke="#141210" stroke-width="1.2"/><circle cx="220" cy="1" r="5" fill="#D9581F"/></g><circle id="calmArc" cx="220" cy="220" r="206" fill="none" stroke="#141210" stroke-width=".8" stroke-dasharray="0 1295" transform="rotate(-90 220 220)" opacity=".55"/><circle id="arc" cx="220" cy="220" r="219" fill="none" stroke="#141210" stroke-width="3" stroke-dasharray="0 1376" transform="rotate(-90 220 220)"/></svg>`;
const setRow = (s, i, note) => `<a class="set" href="#set-${i}" data-card="set:${i}"><span class="t"><span class="n">(${esc(s.n)})</span><span class="cap">${esc(s.artist)}</span>${SEEN.has(s.id) ? '<i class="dot" title="you have been here"></i>' : ""}</span><span class="s">${note ? esc(note) : esc(s.sounds.toLowerCase())}</span></a>`;
const fmtDay = iso => new Date(iso).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" }).toUpperCase().replace(",", "");
const fmtTime = iso => new Date(iso).toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit" }).replace(":00", "").replace(" ", "");
const upcoming = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return EVENTS.filter(e => new Date(e.start) >= d); };
const fmtDate = iso => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }).toLowerCase();
const members = () => POSTS.filter(p => !p.public);
const postRow = p => `<div class="lab ev"><span class="cap">${esc(p.kind)}${p.date ? " · " + esc(fmtDate(p.date)) : ""}</span><span class="v">${esc(p.title)}</span>${p.who && p.who.length ? `<span class="v m">with ${p.who.map(personLink).join(", ")}</span>` : ""}${p.excerpt ? `<span class="v m">${esc(p.excerpt)}</span>` : ""}<a class="v ${p.public ? "" : "lock"}" style="font-size:19px" href="${esc(p.url)}" target="_blank" rel="noopener">${p.public ? "(listen on patreon)" : "(for members — listen on patreon)"}</a></div>`;
const personLink = n => PEOPLE.has(n) ? `<a href="#person-${slug(n)}" data-card="person:${esc(n)}">${esc(n)}</a>` : esc(n);

const views = {
  room() {
    const r = roomAt(Date.now());
    return { where: "the room (" + r.set.n + ")", html: `<section class="page room">
<div class="lab date"><span class="cap"><i class="dot onair"></i>grounded radio · on air</span><span class="v">every set, back to back, all day and all night<br>from Shai Space, Peckham</span></div>
<div class="left">
<div class="lab"><span class="cap">sounds by</span><span class="v name">${personLink(r.set.artist)}</span></div>
<div class="lab" style="margin-left:clamp(20px,4vw,60px)"><span class="cap" id="rSounds">${esc(r.set.sounds)}</span><span class="line"><span id="rPos">${hms(r.off)}</span><i></i><span id="rLen">${hms(r.set.secs)}</span></span></div>
<figure style="margin:0 0 0 clamp(20px,4vw,60px)"><button class="stillbtn" data-room aria-label="Listen in to the room"><img class="still" data-slot="${r.set.id}" src="${thumb(r.set.id)}" alt="${esc(r.set.artist)} at the decks for Grounded"><span class="playring">(play)</span></button><figcaption class="cap-note">(now) <a href="#set-${r.i}">${esc(r.set.artist)}, filmed at Shai</a></figcaption></figure>
<div class="lab later"><span class="cap">later on grounded radio</span>${upNext(r).map(u => `<a class="v" href="#set-${u.i}" data-card="set:${u.i}"><span class="t">${u.at}</span>${esc(u.set.artist)}</a>`).join("")}</div>
</div>
<div class="right">
<a class="ring" id="ring" href="${yt(r.set.id, r.off)}" target="_blank" rel="noopener" aria-label="Listen in to the room">${ringSVG()}<span class="say" id="say">(press to listen)</span><span class="calm" id="calm"></span></a>
<div class="words"><p>Grounded is music filmed in a small room in Peckham, played all the way through, the way it was meant to be heard.</p><p>The room never closes. Whatever's playing now, everyone here is hearing it too.</p><p>Take your shoes off. Stay as long as you like.</p></div>
</div>
<div class="rug-wrap"><div class="rug-lab"><span class="cap">the rug</span><span id="rugSay" class="mute"></span></div><div class="rug" id="rug" role="button" tabindex="0" aria-label="Leave a stone on the rug">${stonesHTML()}</div></div>
</section>` };
  },
  sets(arg, snd) {
    const m = String(arg || "").match(/^(.*?)(?:-?(\d+))?$/);
    const sound = snd ? SOUNDS.find(x => x.slug === m[1]) : null;
    const pool = sound ? SETS.filter(s => inSound(s, sound)) : SETS;
    const page = Math.max(1, +m[2] || 1), pages = Math.max(1, Math.ceil(pool.length / PER_PAGE));
    const base = sound ? "#sound-" + sound.slug + "-" : "#sets-";
    const slice = pool.slice((page - 1) * PER_PAGE, page * PER_PAGE);
    const tabs = `<div class="sounds"><span class="mute">or by sound</span>${SOUNDS.map(x => `<a href="${sound === x ? "#sets" : "#sound-" + x.slug}"${sound === x ? " aria-current=page" : ""}>${esc(x.name)}</a>`).join("")}</div>`;
    return { where: sound ? sound.name + " (" + pool.length + ")" : "every set (" + SETS.length + ")", html: `<section class="page">
<div class="lab" style="margin-bottom:26px"><span class="cap">recorded at Shai Space</span><span class="v" style="font-size:26px">${sound ? esc(sound.name) + ", newest first" : "newest first, back to (001)"}</span></div>
<label class="find"><span class="cap">look for</span><input id="find" type="search" placeholder="an artist, a track, a genre" autocomplete="off"></label>${tabs}
<div class="sets" id="setList">${slice.map(s => setRow(s, SETS.indexOf(s))).join("")}</div>
<div class="pager" id="pager"><span>page ${page} of ${pages}</span>${page > 1 ? `<a href="${base}${page - 1}">previous</a>` : ""}${page < pages ? `<a href="${base}${page + 1}">next page</a>` : ""}</div>
</section>` };
  },
  sound(arg) { return views.sets(arg, true); },
  mixes() { return views.members(); },
  members() {
    const list = members(), sessions = list.filter(p => p.kind === "listening session"), guests = list.filter(p => p.kind === "guest mix"), rest = list.filter(p => p.kind !== "listening session" && p.kind !== "guest mix");
    const group = (title, ps) => ps.length ? `<div class="lab sub"><span class="cap">${title} (${ps.length})</span></div>${ps.map(postRow).join("")}` : "";
    return { where: "members", html: `<section class="page two">
<div class="list">
<div class="lab"><span class="cap">for members</span><span class="v big">the rest of the room</span></div>
<p style="margin:0;max-width:520px;font-size:22px">Listening sessions, guest mixes, full tracklists and downloads, kept for the people who keep Shai going.</p>
<div class="links"><a href="https://www.patreon.com/cw/ShaiSpace1" target="_blank" rel="noopener">(become a member)</a></div>
${list.length ? group("listening sessions", sessions) + group("guest mixes", guests) + group("more from patreon", rest) : `<p class="empty">(the members' mixes appear here once the site is connected to Patreon)</p>`}
</div>
<figure style="margin:0"><img class="photo" src="img/red-room.jpg" alt="The listening room at Shai in warm red light"><figcaption class="cap-note">sessions recorded in the room</figcaption></figure>
</section>` };
  },
  set(arg) {
    const i = +arg, s = SETS[i]; if (!s) return views.sets();
    seen(s.id);
    const more = thread(s.artist).sets.filter(x => x !== s);
    return { where: "grounded (" + s.n + ")", html: `<section class="page two">
<figure style="margin:0"><button class="stillbtn" data-play="${i}" aria-label="Play ${esc(s.artist)}'s set here"><img class="still" style="width:min(520px,100%)" data-slot="${s.id}" src="${thumb(s.id)}" alt="${esc(s.artist)} at the decks for Grounded"><span class="playring">(play)</span></button><figcaption class="cap-note">(${esc(s.n)}) filmed at Shai Space</figcaption></figure>
<div class="list">
<div class="lab"><span class="cap">sounds by</span><span class="v big">${personLink(s.artist)}</span></div>
<div class="lab"><span class="cap">${esc(s.sounds)}</span>${s.mood ? `<span class="v">${esc(s.mood.toLowerCase())}</span>` : ""}</div>
<div class="lab"><span class="cap">length</span><span class="v">${length(s.secs)}</span></div>
<div class="lab"><span class="cap">tracklist</span><span class="v">the first five tracks sit here for everyone;<br>the rest, the download and the notes are for members</span></div>
<div class="links" style="margin-left:clamp(28px,5vw,70px)"><a href="${yt(s.id)}" target="_blank" rel="noopener" data-play="${i}">(listen in)</a><a href="https://www.patreon.com/cw/ShaiSpace1">(join as a member)</a></div>
${more.length ? `<div class="lab"><span class="cap">also from ${esc(s.artist)}</span>${more.map(x => `<a class="v" href="#set-${SETS.indexOf(x)}" data-card="set:${SETS.indexOf(x)}">(${esc(x.n)}) ${esc(x.sounds.toLowerCase())}</a>`).join("")}</div>` : ""}
</div></section>` };
  },
  on() {
    const list = upcoming();
    return { where: "what's on", html: `<section class="page two">
<div class="list">${list.length ? list.map((e, k) => `<div class="lab ev"><span class="cap">${k === 0 ? '<i class="dot"></i>' : ""}${fmtDay(e.start)}</span><span class="v">${esc(e.title)}</span><span class="v m">${esc(e.kind)}, ${esc(e.where)}${(e.who || e.with || []).length ? " · with " + (e.who || e.with).map(personLink).join(", ") : ""}</span><span class="v line" style="font-size:20px"><span>${fmtTime(e.start)}</span><i></i><span>${esc(e.end.replace(":00", "").replace(/^(\d+):?(\d*)$/, (m, h, mm) => (+h > 12 ? (+h - 12) + (mm ? "." + mm : "") + "pm" : +h + (mm ? "." + mm : "") + (+h < 12 ? "am" : "pm"))))}</span><a href="${esc(e.url)}" style="margin-left:18px">(tickets)</a></span></div>`).join("") : `<p class="empty">nothing listed just now</p>`}</div>
<figure style="margin:0"><img class="photo" src="img/rugs-film.jpg" alt="People lying on the rugs during a Sunday listening session, shot on film"><figcaption class="cap-note">come and listen with us — tea is on us, last entry when the music starts</figcaption></figure>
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
  person(arg) {
    const name = [...PEOPLE.keys()].find(n => slug(n) === arg); if (!name) return views.people();
    const t = thread(name), now = new Date(), latest = t.sets[0];
    const past = t.events.filter(e => new Date(e.start) < now), soon = t.events.filter(e => new Date(e.start) >= now);
    const block = (title, rows) => rows.length ? `<div class="lab"><span class="cap">${title}</span><div class="thread v">${rows.join("")}</div></div>` : "";
    return { where: "people", html: `<section class="page two">
<figure style="margin:0">${latest
  ? `<img class="still" style="width:min(520px,100%)" src="${thumb(latest.id)}" alt="${esc(name)} at the decks for Grounded"><figcaption class="cap-note">(${esc(latest.n)}) their latest set</figcaption>`
  : `<img class="photo" src="img/speaker.jpg" alt="A speaker in the listening room at Shai"><figcaption class="cap-note">no film yet — but they've been in the room</figcaption>`}</figure>
<div class="list">
<div class="lab"><span class="cap">people in the room</span><span class="v big">${esc(name)}</span></div>
${block("their sets for grounded", t.sets.slice().reverse().map(s => `<a href="#set-${SETS.indexOf(s)}" data-card="set:${SETS.indexOf(s)}">(${esc(s.n)}) ${esc(s.sounds.toLowerCase())} <span class="mute">— ${esc(s.age)}</span></a>`))}
${block("played at shai", past.map(e => `<span>${esc(e.title)} <span class="mute">— ${esc(fmtDate(e.start))}</span></span>`))}
${block("for members", t.posts.map(p => `<a href="${esc(p.url)}" target="_blank" rel="noopener">${esc(p.title)} <span class="mute">— ${p.public ? "open to all" : "members only"}</span></a>`))}
${block("on their shelf", t.picks.map(r => `<a href="#shelf-${esc(r.id)}">${esc(r.artist)}, ${esc(r.title)}</a>`))}
${block("coming up", soon.map(e => `<a href="${esc(e.url)}">${esc(fmtDay(e.start).toLowerCase())}: ${esc(e.title)} <span class="mute">— tickets</span></a>`))}
</div></section>` };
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
function go() {
  const h = location.hash.slice(1) || "room";
  const keep = /^shelf/.test(h) && route === "shelf" && $("#strip") ? $("#strip").scrollLeft : null;
  const m = h.match(/^(sets|set|person|sound|shelf)-(.+)$/);
  const name = m ? m[1] : h, arg = m ? m[2] : null;
  const v = (views[name] || views.room)(arg);
  route = views[name] ? name : "room";
  $("#view").innerHTML = v.html;
  $("#where").textContent = v.where;
  document.querySelectorAll(".nav a").forEach(a => a.toggleAttribute("aria-current", a.getAttribute("href") === "#" + (route === "set" || route === "sound" ? "sets" : route === "shelf" ? "shelf" : route === "person" ? "people" : route === "mixes" ? "members" : route)));
  document.querySelectorAll(".nav a[aria-current]").forEach(a => a.setAttribute("aria-current", "page"));
  clearTimeout(cardTimer); card.classList.remove("on");
  $("#back").hidden = route === "room";
  if (route === "room") paintRug();
  const find = $("#find"); if (find) find.addEventListener("input", () => findSets(find.value));
  if (keep !== null) { $("#strip").scrollLeft = keep; } else scrollTo(0, 0);
  const strip = $("#strip"); if (strip) dragStrip(strip);
  tick(); place();
}
function dragStrip(el) { // press and drag the row of records sideways
  let x0 = 0, s0 = 0, moved = false, down = false;
  el.addEventListener("pointerdown", e => { if (e.pointerType !== "mouse") return; down = true; moved = false; x0 = e.clientX; s0 = el.scrollLeft; });
  el.addEventListener("pointermove", e => { if (!down) return; const dx = e.clientX - x0; if (!moved && Math.abs(dx) > 4) { moved = true; el.classList.add("dragging"); el.setPointerCapture(e.pointerId); } if (moved) el.scrollLeft = s0 - dx; });
  const up = () => { down = false; setTimeout(() => el.classList.remove("dragging"), 0); };
  el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
  el.addEventListener("click", e => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
}

/* ---------- look for: filter every set as you type ---------- */
let findTimer = null, findSeq = 0;
function findSets(q) {
  q = q.trim().toLowerCase();
  const list = $("#setList"), pager = $("#pager"); if (!list) return;
  if (!q) { go(); const f = $("#find"); f && f.focus(); return; }
  const local = SETS.filter(s => (s.artist + " " + s.sounds + " " + s.mood + " " + s.tags.join(" ") + " " + s.n).toLowerCase().includes(q));
  const paint = (eps = [], posts = 0) => {
    const extra = SETS.filter(s => eps.includes(s.n) && !local.includes(s));
    const rows = local.map(s => setRow(s, SETS.indexOf(s))).concat(extra.map(s => setRow(s, SETS.indexOf(s), "in the tracklist")));
    list.innerHTML = rows.length ? rows.join("") : `<p class="empty">nothing for “${esc(q)}” yet</p>`;
    pager.innerHTML = `<span>${rows.length} found</span>${posts ? `<a href="#members">and ${posts} in the members' mixes</a>` : ""}`;
  };
  paint();
  if (!LIVE) return;
  clearTimeout(findTimer);
  const mine = ++findSeq;
  findTimer = setTimeout(async () => {
    try { const r = await getJSON("/.netlify/functions/patreon?q=" + encodeURIComponent(q)); if (mine === findSeq) paint(r.episodes || [], (r.posts || []).length); } catch (_) {}
  }, 350);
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
  if (e.target.closest("[data-room]")) { e.preventDefault(); stillStart(); const r = roomAt(Date.now()); if (!start(r.set, r.off, true)) open(yt(r.set.id, r.off), "_blank", "noopener"); return; }
  const p = e.target.closest("[data-play]");
  if (p) { const s = SETS[+p.dataset.play]; e.preventDefault(); if (!start(s, 0, false)) open(yt(s.id), "_blank", "noopener"); }
});
$("#barBtn").addEventListener("click", e => {
  if (mode === "loading") { e.preventDefault(); stillStart(); listenRoom(e); return; }
  if (mode !== "yt") { const r = roomAt(Date.now()); const a = document.createElement("a"); a.href = yt(r.set.id, r.off); a.target = "_blank"; a.rel = "noopener"; a.click(); return; }
  togglePause(e);
});

/* ---------- every second: move the room on ---------- */
function paintBar() {
  const r = roomAt(Date.now());
  const s = playing && current && !current.room ? current.set : r.set;
  $("#barState").innerHTML = playing ? '<i class="dot"></i>listening' : '<i class="dot onair"></i>on air';
  $("#barNow").textContent = s.artist + ", Grounded (" + s.n + ")";
  const next = SETS[(r.i + 1) % SETS.length];
  $("#barNext").textContent = "next, " + next.artist;
  $("#barBtn").textContent = playing && player && player.getPlayerState && player.getPlayerState() === 1 ? "pause" : "listen";
}
function tick() {
  if (!SETS.length) return;
  if (playing) place();
  const r = roomAt(Date.now()), frac = r.off / r.set.secs;
  $("#done").style.width = (frac * 100).toFixed(2) + "%";
  paintBar();
  if (route === "room") {
    const arc = $("#arc"); if (arc) arc.setAttribute("stroke-dasharray", (1376 * frac).toFixed(1) + " 1376");
    const pos = $("#rPos"); if (pos) pos.textContent = hms(r.off);
    const ring = $("#ring"); if (ring) ring.href = yt(r.set.id, r.off);
    if ($("#rLen") && $("#rLen").textContent !== hms(r.set.secs)) go(); // a new set has started
    const say = $("#say"); if (say) say.textContent = stillFrom ? "(listening)" : "(press to listen)";
    paintStill();
  }
}

/* ---------- start ---------- */
async function getJSON(u) { const r = await fetch(u); if (!r.ok) throw new Error(u); return r.json(); }
async function boot() {
  [SETS, EVENTS, SHELF, PLAYED] = await Promise.all(["data/sets.json", "data/events.json", "data/shelf.json", "data/played.json"].map(getJSON));
  // live additions, where the site's functions are running
  const [latest, posts, tickets, stones] = await Promise.allSettled(["/.netlify/functions/latest", "/.netlify/functions/patreon", "/.netlify/functions/tickets", "/.netlify/functions/stones"].map(getJSON));
  if (stones.status === "fulfilled" && Array.isArray(stones.value.stones)) { STONES = stones.value.stones; STONES_LIVE = true; }
  if (latest.status === "fulfilled" && Array.isArray(latest.value)) { const known = new Set(SETS.map(s => s.id)); SETS = [...latest.value.filter(s => !known.has(s.id)), ...SETS]; }
  if (posts.status === "fulfilled" && Array.isArray(posts.value)) { POSTS = posts.value; LIVE = true; }
  if (tickets.status === "fulfilled" && Array.isArray(tickets.value) && tickets.value.length) {
    // keep the hand-written details (who's playing, a nicer title) for events we already list
    const mine = new Map(EVENTS.map(e => [String(e.url).split("/").pop(), e]));
    EVENTS = tickets.value.map(e => { const k = mine.get(String(e.url).split("/").pop()) || mine.get(String(e.id).replace(/^ev_/, "")); return k ? { ...e, ...k, start: e.start, about: e.about } : e; });
  }
  TOTAL = SETS.reduce((a, s) => a + s.secs, 0);
  PEOPLE = buildPeople();
  go(); setInterval(tick, 1000);
}
addEventListener("hashchange", () => { if (stepping) { stepping = false; depth = Math.max(0, depth - 1); } else depth++; go(); });
addEventListener("resize", place);
loadYT();
boot().catch(() => { $("#view").innerHTML = '<p class="empty">(the room could not open just now — try again in a moment)</p>'; });
}
