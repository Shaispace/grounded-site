/* Grounded, 3 of 8: the room. The playbar's ripple, the light, hover cards, stillness, the rug, and who's here. */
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
  root.setProperty("--night", route === "members" ? "#3A3433" : "#353231"); // with the lights down: ash, and a touch of the dusty rose in the members' room
  const rad = L.deg * Math.PI / 180, len = L.day ? 1 + 3 * (1 - L.height) : 0;
  root.setProperty("--sx", (-Math.cos(rad) * len).toFixed(2) + "px");
  root.setProperty("--sy", (len * .8).toFixed(2) + "px");
  root.setProperty("--sa", L.day ? (.10 + .08 * (1 - L.height)).toFixed(2) : "0");
  const say = $("#phaseSay"); if (say) say.textContent = SAY[L.phase];
}

/* the mark on the big circle burns like a stick of incense: a swell in the ink that goes round once in LAP, a little shorter
   all the time, and is gone when it reaches the gap in the line. Then the circle is empty for a breath, and a new one is drawn.
   Once in every STILLNESS the pause is longer, and everything that moves on the page goes still with it (ma, the space between).
   The music plays on. It runs on the clock, so it's the same moment for everyone. With reduced motion, one turn takes the
   whole of STILLNESS. To change the speed, change LAP: a whole number of laps has to fit in STILLNESS. */
const STILLNESS = 45 * 60, LAP = matchMedia("(prefers-reduced-motion: reduce)").matches ? STILLNESS : 90; // seconds
const MA = 16, BREATH = Math.min(MA, LAP * .05), STICK = .56; // seconds: the long pause and the short one; then half its first length, in radians
let LINE = null; // how far the drawn line is from the centre, all the way round, read once from the line itself
function lineAt(arc) {
  const n = 720, total = arc.getTotalLength(); if (!total) return null;
  const at = k => { const p = arc.getPointAtLength(total * k), x = p.x - 220, y = p.y - 220; return { a: Math.atan2(y, x), r: Math.hypot(x, y) }; };
  const start = at(0).a, turn = a => ((a - start) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI), pts = [];
  for (let i = 0; i <= n; i++) { const p = at(i / n); pts.push([i ? turn(p.a) : 0, p.r]); }
  const end = pts[n][0]; pts.push([2 * Math.PI, pts[0][1]]); // across the gap, from the end of the line back to its start
  let j = 0; const r = [];
  for (let i = 0; i < n; i++) { const a = i / n * 2 * Math.PI; while (pts[j + 1][0] < a) j++; const [a0, r0] = pts[j], [a1, r1] = pts[j + 1]; r.push(r0 + (r1 - r0) * (a1 > a0 ? (a - a0) / (a1 - a0) : 0)); }
  return { start, end, r };
}
function inkPath(L, mid, half, weight) { // the swell centred at an angle from the gap: it builds slowly, and the heavy end leads
  if (half < .004) return "";
  const n = L.r.length, out = [], inn = [];
  const radius = a => { const x = ((a / (2 * Math.PI)) % 1 + 1) % 1 * n, i = Math.floor(x), f = x - i; return L.r[i % n] * (1 - f) + L.r[(i + 1) % n] * f; };
  for (let i = 0; i <= 60; i++) {
    const u = i / 30 - 1, x = u * half, v = u < .62 ? (u + 1) / 1.62 - 1 : (u - .62) / .38, w = weight * Math.pow(Math.cos(Math.PI * v) / 2 + .5, 1.3);
    const edge = .5 * Math.min(1, w / .5), r = radius(mid + x), c = Math.cos(L.start + mid + x), s = Math.sin(L.start + mid + x);
    const p = r + w * (1 + .1 * Math.sin(21 * x + 2)) + edge, q = r - w * .8 * (1 + .14 * Math.sin(16 * x)) - edge;
    out.push((220 + p * c).toFixed(2) + " " + (220 + p * s).toFixed(2)); inn.unshift((220 + q * c).toFixed(2) + " " + (220 + q * s).toFixed(2));
  }
  return "M" + out.concat(inn).join("L") + "Z";
}
function paintInk() {
  const ink = $("#ink"), t = Date.now() / 1000 % STILLNESS, s = t % LAP, gap = t < LAP ? MA : BREATH;
  document.body.classList.toggle("ma", !!ink && t < MA);
  if (!ink || document.hidden) return;
  LINE = LINE || lineAt(ink.previousElementSibling); if (!LINE) return;
  if (s <= gap) { ink.setAttribute("d", ""); return; }
  // its front moves at one steady speed from the start of the line to the end. It comes out of the start of the line as it goes, until it's as long as it should be by then
  const f = (s - gap) / (LAP - gap), front = LINE.end * f, burnt = 2 * STICK * (1 - f), half = Math.pow(Math.pow(front, -6) + Math.pow(burnt, -6), -1 / 6) / 2;
  ink.setAttribute("d", inkPath(LINE, front - half, half, 5.4 * Math.pow(half / STICK, .47)));
}

/* the about page: as you read down, the room's light slowly goes down, and the column of words moves from the wall to the
   middle of the room (--drift in room.css, 0 to 1). It only follows the scroll; with reduced motion it rests in the middle */
const STILL = matchMedia("(prefers-reduced-motion: reduce)");
function aboutLines(w) { // set each line on its own, so it can move from left aligned to centred without the words re-wrapping
  if (w.dataset.at === String(w.clientWidth)) return;
  w.dataset.at = w.clientWidth;
  for (const p of w.children) {
    p.textContent = p.textContent; // back to plain words, so they wrap afresh at this width
    const t = p.firstChild, r = document.createRange(), lines = []; let top = null;
    for (const m of t.data.matchAll(/\S+\s*/g)) {
      r.setStart(t, m.index); r.setEnd(t, m.index + m[0].trimEnd().length);
      const y = r.getBoundingClientRect().top;
      if (top === null || y - top > 4) { lines.push(""); top = y; }
      lines[lines.length - 1] += m[0];
    }
    p.replaceChildren(...lines.map(l => { const s = document.createElement("span"); s.className = "ln"; s.textContent = l; return s; }));
    for (const s of p.children) s.style.setProperty("--free", Math.max(0, p.clientWidth - s.getBoundingClientRect().width).toFixed(1) + "px");
  }
}
document.fonts?.addEventListener("loadingdone", () => { const w = $("#aboutWords"); if (w) { delete w.dataset.at; aboutDrift(); } });
function aboutDrift() {
  const w = $("#aboutWords"); if (!w) return;
  aboutLines(w);
  // 0 at the top of the page, 1 once the last line has come up to the middle of the screen
  const last = w.lastElementChild.getBoundingClientRect(), end = last.top + scrollY + last.height / 2 - innerHeight / 2;
  const most = Math.max(1, Math.min(end, document.documentElement.scrollHeight - innerHeight));
  w.style.setProperty("--drift", STILL.matches ? 1 : Math.min(1, Math.max(0, scrollY / most)).toFixed(4));
}
function aboutDim() {
  const root = document.documentElement.style, max = document.documentElement.scrollHeight - innerHeight;
  const f = Math.min(1, Math.max(0, scrollY / Math.max(1, max))), d = Math.pow(f, 1.6); // stays light for a while, then dims towards the end
  const paper = mixHex(lightNow().paper, "#353231", d), low = d > .59; // the ink turns over where dark and light words read equally well
  root.setProperty("--paper", paper); root.setProperty("--soft", mixHex(paper, low ? "#EDE6DA" : "#5F5A52", .1));
  root.setProperty("--ink", low ? "#EDE6DA" : "#353231"); root.setProperty("--mute", mixHex("#7A7268", "#B5ACA0", d));
  aboutDrift();
}
for (const e of ["scroll", "resize"]) addEventListener(e, () => { if (route === "about") aboutDim(); }, { passive: true });
STILL.addEventListener("change", () => { if (route === "about") aboutDim(); });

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
/* a night's name and date, as short as they go */
const shortDay = iso => new Date(iso).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }).replace(",", "");
const nightName = t => String(t).replace(/^shai space presents:?\s+/i, "").replace(/\s+/g, " ").trim();
const away = e => /shai space/i.test(e.where || "Shai Space") ? "" : e.where; // only said when it isn't at Shai
/* past nights: every recording made at a night at Shai, with the night it was made. The date in a recording's title is sometimes
   mistyped, so a night on Ticket Tailor with the same name wins, unless something was on that very day */
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
function titleDay(t) {
  const a = String(t).match(/(\d{1,2})(?:st|nd|rd|th)?\s+([a-z]{3})[a-z]*\s+(\d{4})/i), b = String(t).match(/(\d{1,2})\/(\d{1,2})\/(\d{2})\b/);
  if (a && MONTHS.includes(a[2].toLowerCase())) return new Date(+a[3], MONTHS.indexOf(a[2].toLowerCase()), +a[1], 19);
  return b ? new Date(2000 + +b[3], +b[2] - 1, +b[1], 19) : null;
}
function nights() {
  const same = (x, y) => x.toDateString() === y.toDateString(), low = s => String(s).toLowerCase();
  return MIXES.filter(m => /grounded live|shai by day|\|\s*listening session/i.test(m.title) && !/worldwide fm|barbican/i.test(m.title)).map(m => {
    const d = titleDay(m.title), up = new Date(m.date), day = /shai by day/i.test(m.title), who = low(mixWho(m.title));
    const near = EVENTS.filter(e => { const t = new Date(e.start); return t <= up && up - t < 150 * 864e5; }), named = near.filter(e => low(e.title).includes(who));
    const e = d && (day ? near : named).find(x => same(new Date(x.start), d)) || !day && named.sort((x, y) => String(y.start).localeCompare(String(x.start)))[0];
    return { m, at: e ? new Date(e.start) : d && d <= up ? d : up };
  }).sort((x, y) => y.at - x.at);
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

/* ---------- the rug: it lies under the circle. Everyone listening now is a dark stone on it, yours with a ring round it.
   Yours waits beside the words under the rug until you place it. It stays until midnight in London, paler once you've gone, and
   you can move it as often as you like. Pointing at a stone, or tapping it, says who it is in that same line ---------- */
let STONES = [], STONES_LIVE = false;
const rugSVG = '<svg viewBox="0 0 560 80" preserveAspectRatio="none" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M45 1Q280 -2 515 2Q539 41 560 78Q290 82 0 80Q22 41 45 1Z" stroke-width="1.8" vector-effect="non-scaling-stroke"/><path d="M43.2 3.7Q39.3 3.1 36.2 6M38.5 11.6Q34.1 11 30.5 14.2M33.2 20.5Q29.1 19.9 25.8 23.2M29 27.8Q25 27.2 21.8 31.1M24.6 35.3Q20.4 34.7 17 38.2M19.2 44.7Q14.9 44.1 11.3 46.4M15.6 51Q10.8 50.4 6.8 54M10.8 59.6Q6.1 59 2.3 61.7M6.7 66.9Q1.6 66.3 -2.6 68.4M2.5 74.4Q-2.4 73.8 -6.5 77.7M516.9 3.8Q520.6 3.2 523.7 7.5M522.2 12.8Q525.8 12.2 528.7 15.8M527.4 21.6Q531.3 21 534.6 25.3M530.7 27.2Q535.1 26.6 538.8 30.7M536.5 37.2Q540.6 36.6 544 39.1M540.7 44.6Q545.7 44 549.7 47.9M545.4 52.9Q550.3 52.3 554.4 55.4M548.9 58.9Q553.6 58.3 557.6 60.5M554.1 68.4Q559.3 67.8 563.5 70.7M558.3 76Q562.7 75.4 566.3 79.1" stroke-width="1.4" vector-effect="non-scaling-stroke"/></g></svg>'; // the edge, then ten short strands at each end
const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Europe/London" });
const myStone = () => { try { const m = JSON.parse(localStorage.getItem("grounded-stone") || "null"); return m && m.day === today() ? m : null; } catch (_) { return null; } };
const TONES = [42, 50, 38, 46, 34]; // earlier pebbles are the same clay, fainter: how much of it is left, in %
/* the rug lies on the floor, so it's narrower at the back: a place on it (0 to 1 each way) and where that is on the page */
const rugWide = y => (.84 + .16 * y) * .92;
const onRug = (x, y) => [50 + (x - .5) * 100 * rugWide(y), 10 + y * 76];
const placeName = t => ({ "United Kingdom": "the UK", "United States": "the US", "Netherlands": "the Netherlands" })[t] || t; // when only the country is known
function stoneSpan(st, kind) { // kind: "" left earlier today, "now" here now, "mine" you
  const s = st.s || 0, w = (9 + (s % 5)) * (.8 + .4 * st.y), h = w * (.62 + (s % 5) * .03), [x, y] = onRug(st.x, st.y);
  const who = kind === "mine" ? route === "room" ? "yours, move it where you like" : "this one is you" : kind === "now" ? st.nod ? "listening now" + (st.from ? " from " + placeName(st.from) : "") + ", press to send a nod" : "listening now" + (st.from ? " from " + placeName(st.from) : "") : "listened earlier" + (st.from ? " from " + placeName(st.from) : "");
  return `<i class="stone${kind ? " " + kind : ""}" data-who="${esc(who)}"${st.nod ? ` data-nod="${esc(st.nod)}" role="button" tabindex="0" aria-label="send a nod"` : ""} style="left:${x.toFixed(2)}%;top:${y.toFixed(2)}%;width:${w.toFixed(1)}px;height:${h.toFixed(1)}px;${kind ? "" : `background:color-mix(in srgb,var(--clay) ${TONES[s % TONES.length]}%,var(--paper));`}--r:${(s % 40) - 20}deg;transform:translate(-50%,-50%) rotate(var(--r))"></i>`;
}
function stonesHTML() {
  const mine = myStone(), own = mine && STONES.find(st => st.s === mine.s);
  const own1 = route !== "room", others = (HERE[own1 ? hereRoom : "room"] || []).filter(k => k !== MEDOT).slice(-60), at = k => { const h = hsh(k); return { x: .08 + (h % 997) / 997 * .84, y: .1 + ((h >>> 11) % 991) / 991 * .8, s: h % 1000 }; };
  const left = own1 ? "" : STONES.filter(st => st !== own).map(st => stoneSpan(st, "")).join("");
  return left + others.map(k => stoneSpan({ ...at(k), from: TOWNS[k], nod: others.length === 1 ? k : "" }, "now")).join("") + (mine || own1 ? stoneSpan(mine && !own1 ? mine : at(MEDOT), "mine") : "");
}
const pebbleSay = () => route !== "room" ? hereSays((HERE[hereRoom] || []).filter(k => k !== MEDOT).length + 1, route) : myStone() ? "pebbles from today's listeners" : "place your pebble on the rug";
let rugWas = "", told = null, carry = null, carried = 0; // told: the stone the words are about; carry: your stone, while you hold it
function sayPebble() {
  const line = $("#pebbleSay"), words = told || pebbleSay(); if (!line) return;
  if (line.textContent !== words) line.textContent = words;
  line.classList.toggle("waits", route === "room" && !told && !myStone());
}
function tellStone(el) {
  document.querySelectorAll(".rug .tell").forEach(s => s.classList.remove("tell"));
  told = el ? el.dataset.who : null; if (el) el.classList.add("tell");
  sayPebble();
}
function paintRug() {
  const box = $("#rugStones"); if (!box) { rugWas = ""; return; }
  if (carry && carry.on) return;
  sayPebble();
  const html = stonesHTML(); if (html !== rugWas || !box.children.length) { box.classList.toggle("settled", !!rugWas); rugWas = html; box.innerHTML = html; }
}
async function leaveStone(x, y) { // place your stone, or move it
  const had = myStone(), st = { x: +x.toFixed(3), y: +y.toFixed(3), s: had ? had.s : Math.floor(Math.random() * 1000) }, own = had && STONES.find(o => o.s === st.s);
  try { localStorage.setItem("grounded-stone", JSON.stringify({ ...st, day: today() })); } catch (_) {}
  if (own) Object.assign(own, st); else STONES.push(st);
  told = null; paintRug();
  if (!had) { const m = $("#rug .stone.mine"); if (m) m.classList.add("fresh"); }
  if (STONES_LIVE) try { const r = await fetch("/.netlify/functions/stones", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(st) }); if (r.ok) { STONES = (await r.json()).stones || STONES; paintRug(); } } catch (_) {}
}
function rugSpot(e) { // where on the rug a press is, kept inside its edges
  const r = $("#rug").getBoundingClientRect(), y = Math.min(.92, Math.max(.08, ((e.clientY - r.top) / r.height * 100 - 10) / 76));
  return [Math.min(.97, Math.max(.03, .5 + ((e.clientX - r.left) / r.width - .5) / rugWide(y))), y];
}
/* drag your stone about on the rug, or up onto it from the words */
document.addEventListener("pointerdown", e => { if (!e.button && e.isPrimary && e.target.closest("#rug .stone.mine,#pebbleSay.waits")) carry = { x: e.clientX, y: e.clientY, on: false }; });
document.addEventListener("pointermove", e => {
  if (!carry || !e.isPrimary || !$("#rug")) return;
  if (!carry.on) {
    if (Math.hypot(e.clientX - carry.x, e.clientY - carry.y) < 4) return;
    if (!$("#rug .stone.mine")) $("#rugStones").insertAdjacentHTML("beforeend", stoneSpan({ x: .5, y: .5, s: 0 }, "mine"));
    tellStone(null); $("#pebbleSay").classList.remove("waits");
    carry.on = true; document.documentElement.classList.add("carrying");
  }
  carry.at = rugSpot(e);
  const m = $("#rug .stone.mine"), [x, y] = onRug(...carry.at); m.style.left = x + "%"; m.style.top = y + "%";
});
["pointerup", "pointercancel"].forEach(ev => document.addEventListener(ev, e => {
  if (!carry || !e.isPrimary) return;
  const { on, at } = carry; carry = null; if (!on) return;
  document.documentElement.classList.remove("carrying"); carried = Date.now(); leaveStone(...at);
}));
document.addEventListener("pointerover", e => { if (e.pointerType === "mouse" && !carry && $("#pebbleSay")) { const s = e.target.closest(".rug .stone"); if (s || told) tellStone(s); } });
let hush = 0;
document.addEventListener("click", e => {
  const rug = e.target.closest(".rug"); if (!rug || Date.now() - carried < 300) return;
  const nod = e.target.closest("[data-nod]");
  if (nod) { checkIn(hereRoom || "room", false, nod.dataset.nod); const me = $(".rug .stone.mine"); if (me) { me.classList.remove("sent"); void me.offsetWidth; me.classList.add("sent"); } return; }
  if (rug.id !== "rug") { const s = !fine.matches && e.target.closest(".stone"); if (s) { tellStone(s); clearTimeout(hush); hush = setTimeout(() => tellStone(null), 4000); } return; } // the day's stones are left at home
  const s = e.target.closest(fine.matches ? ".stone.mine" : ".stone"); // with a mouse, pointing has already said who it is, so a press always places yours
  if (s) { tellStone(s); clearTimeout(hush); if (!fine.matches) hush = setTimeout(() => tellStone(null), 4000); return; }
  leaveStone(...rugSpot(e));
});
document.addEventListener("keydown", e => {
  if (e.target.id !== "rug") return;
  const m = myStone(), go = { ArrowLeft: [-.04, 0], ArrowRight: [.04, 0], ArrowUp: [0, -.08], ArrowDown: [0, .08] }[e.key];
  if (go && m) { e.preventDefault(); leaveStone(Math.min(.97, Math.max(.03, m.x + go[0])), Math.min(.92, Math.max(.08, m.y + go[1]))); }
  else if ((e.key === "Enter" || e.key === " ") && !m) { e.preventDefault(); leaveStone(.1 + Math.random() * .8, .25 + Math.random() * .5); }
});

/* ---------- who's here: one small dot beside "on air" for each person in the room right now, yours in orange.
   Each browser makes up its own id for the day, shared by all its tabs, so one browser is one stone; no cookies, nothing about the person but the town they listen from, and only while they are here.
   Pages opened by a machine (our own checks of the site) don't count. */
const MEID = (() => {
  const made = Math.random().toString(36).slice(2, 12).padEnd(10, "0");
  try {
    const had = JSON.parse(localStorage.getItem("grounded-here") || "null");
    if (had && had.day === today() && /^[a-z0-9]{10}$/.test(had.id)) return had.id;
    localStorage.setItem("grounded-here", JSON.stringify({ id: made, day: today() }));
  } catch (_) {}
  return made;
})(), MEDOT = MEID.slice(0, 6), MACHINE = navigator.webdriver === true || /HeadlessChrome/.test(navigator.userAgent);
let HERE = { room: [], members: [] }, TOWNS = {}, hereRoom = "", NODS = [], hereTimer = 0;
const hsh = s => [...s].reduce((a, c) => (Math.imul(a, 31) + c.charCodeAt(0)) >>> 0, 2166136261);
/* when one tab leaves, this browser's other tabs in the same room put the stone back */
const TABS = "BroadcastChannel" in window ? new BroadcastChannel("grounded-here") : null;
if (TABS) TABS.onmessage = e => { if (e.data && e.data.left === hereRoom) setTimeout(() => { if (hereRoom === e.data.left) checkIn(hereRoom); }, 1500); };
async function checkIn(room, leave, nod) {
  if (MACHINE) return;
  if (leave && TABS) TABS.postMessage({ left: room });
  try {
    const r = await fetch("/.netlify/functions/here", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: MEID, room, leave: !!leave, nod: nod || undefined }), keepalive: true });
    if (r.ok && !leave) { const j = await r.json(); HERE[room] = j.dots || []; TOWNS = j.from || {}; (j.nods || []).forEach(n => NODS.push(n)); paintHere(); }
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
  if (n <= 1) return late ? "just you and the records" : room === "members" ? "you have the members' room to yourself" : room === "in" ? "you have this one to yourself" : "you have the room to yourself";
  if (n === 2) return "someone else is listening with you";
  if (n <= 12) return NUMW[n - 2] + " of you on the rug";
  return (room === "members" ? "a full members' room" : "the room's full tonight") + " \u00b7 " + n + " listening";
}
function paintHere() {
  if ($(".page.home")) { paintRug(); if (NODS.length) { NODS = []; const o = $(".rug [data-nod]"); if (o) { o.classList.add("nod"); setTimeout(() => o.classList.remove("nod"), 2600); } } return; } // on the home page, in the members' room and with a mix full screen, everyone sits on the rug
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
function hereFollow() { // walking between the room and the members' room moves your dot with you; so does opening a mix full screen
  const room = route === "members" ? "members" : route === "in" && IN ? "mix-" + keyOf(IN) : "room";
  if (room !== hereRoom) { if (hereRoom) checkIn(hereRoom, true); hereRoom = room; checkIn(room).then(hereLoop); }
  paintHere();
}
addEventListener("visibilitychange", () => { if (!document.hidden && hereRoom) { checkIn(hereRoom); hereLoop(); } });
addEventListener("pagehide", () => { if (hereRoom) checkIn(hereRoom, true); });
{ const top = document.querySelector(".top"); if (top) top.insertAdjacentHTML("beforeend", '<span class="here in-bar" id="here" role="img" tabindex="0" aria-label="people here"></span>'); } // under the page's name, in the top bar
