/* Grounded, 5 of 8: every page, and moving between them. */
/* ---------- pages ---------- */
const clock = t => new Date(t).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }); // the listener's own time
const peckham = () => { const o = lon(Date.now()); return o.hour + ":" + o.minute; }; // the time in the room, wherever you are
const AWAY = () => -new Date().getTimezoneOffset() * 60e3 !== lonOffset(Date.now()); // the listener's clock isn't Peckham's, so their own times say so
function upNext(r, n = 4) { // the next few sets and when they start, in the listener's own time
  return slotsAfter(r.at, n).map(x => ({ i: SETS.indexOf(x.set), set: x.set, at: clock(x.at) }));
}
const todayCaps = () => new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }).toUpperCase().replace(/^(\d+) (\w+) (\d+)$/, "$2 $1, $3");
const ringSVG = () => `<svg viewBox="0 0 440 440" aria-hidden="true"><g class="turn"><path d="M352.1 44.3C354.8 46.8 363.2 53.7 368.4 58.7C373.7 63.7 378.8 68.8 383.5 74.3C388.3 79.7 392.9 85.3 397.1 91.1C401.4 97 405.3 103 409 109.3C412.6 115.5 415.9 121.9 418.9 128.5C421.9 135.1 424.6 141.8 426.9 148.6C429.2 155.5 431.1 162.4 432.7 169.5C434.3 176.5 435.6 183.6 436.5 190.7C437.3 197.9 437.9 205.1 438.1 212.3C438.2 219.5 438.1 226.7 437.5 233.8C437 241 436.2 248.2 435 255.2C433.8 262.3 432.2 269.4 430.4 276.3C428.5 283.2 426.3 290.1 423.8 296.8C421.3 303.6 418.5 310.2 415.4 316.7C412.3 323.1 408.8 329.5 405.1 335.6C401.4 341.8 397.3 347.8 393 353.5C388.7 359.3 384 364.8 379.2 370.1C374.3 375.4 369.1 380.5 363.7 385.3C358.3 390 352.6 394.6 346.7 398.7C340.9 402.9 334.7 406.8 328.5 410.4C322.2 414 315.7 417.2 309.1 420.1C302.5 423 295.7 425.6 288.9 427.8C282 430 275 431.9 268 433.5C260.9 435 253.8 436.2 246.6 437C239.5 437.9 232.3 438.4 225.1 438.5C217.9 438.7 210.6 438.4 203.4 437.9C196.3 437.3 189.1 436.4 182 435.2C174.9 434 167.8 432.4 160.9 430.4C154 428.5 147.1 426.2 140.4 423.6C133.7 421 127 418.1 120.6 414.9C114.2 411.6 107.9 408 101.8 404.1C95.8 400.3 89.8 396.1 84.2 391.6C78.6 387.1 73.1 382.3 68 377.3C62.8 372.3 57.9 367 53.3 361.4C48.7 355.9 44.3 350.1 40.3 344.1C36.3 338.2 32.6 331.9 29.3 325.6C25.9 319.3 22.8 312.7 20.1 306.1C17.4 299.5 15 292.7 13 285.8C10.9 279 9.2 272 7.8 265C6.4 258 5.4 250.9 4.7 243.8C3.9 236.7 3.5 229.5 3.5 222.4C3.4 215.2 3.7 208.1 4.3 200.9C4.9 193.8 5.8 186.7 7.1 179.7C8.3 172.7 9.9 165.7 11.8 158.8C13.8 151.9 16 145.1 18.6 138.4C21.2 131.8 24.2 125.2 27.4 118.8C30.7 112.4 34.3 106.2 38.2 100.2C42.1 94.1 46.3 88.3 50.8 82.7C55.3 77.1 60.1 71.7 65.1 66.6C70.2 61.5 75.5 56.6 81 52C86.6 47.5 92.4 43.2 98.3 39.2C104.3 35.2 110.5 31.5 116.9 28.2C123.2 24.8 129.7 21.8 136.4 19.1C143 16.3 149.8 14 156.7 11.9C163.5 9.9 170.5 8.2 177.6 6.8C184.6 5.4 191.7 4.4 198.8 3.7C206 3.1 213.1 2.8 220.3 2.8C227.4 2.8 234.6 3.1 241.8 3.8C248.9 4.5 256 5.6 263 6.9C270 8.3 277 10.1 283.9 12.1C290.7 14.2 297.5 16.6 304.1 19.4C310.7 22.1 317.2 25.3 323.5 28.7C329.8 32.1 338.8 38.1 341.9 39.9C345 41.7 345.2 41.4 342.2 39.4C339.2 37.5 330.1 31.6 323.8 28.2C317.5 24.7 311 21.6 304.4 18.8C297.8 16 291 13.5 284.1 11.3C277.3 9.2 270.3 7.4 263.2 5.9C256.2 4.5 249 3.4 241.9 2.6C234.7 1.9 227.5 1.5 220.3 1.5C213.1 1.4 205.9 1.8 198.7 2.5C191.5 3.1 184.4 4.2 177.3 5.5C170.2 6.9 163.2 8.6 156.3 10.7C149.4 12.7 142.5 15.1 135.9 17.8C129.2 20.5 122.6 23.6 116.2 26.9C109.8 30.3 103.6 34 97.5 38C91.5 42 85.7 46.3 80.1 50.9C74.5 55.5 69.2 60.4 64.1 65.6C59 70.7 54.2 76.1 49.7 81.8C45.1 87.4 40.9 93.3 37 99.4C33.1 105.4 29.5 111.7 26.2 118.2C22.9 124.6 19.9 131.2 17.3 137.9C14.7 144.6 12.4 151.5 10.4 158.4C8.5 165.3 6.8 172.4 5.5 179.4C4.2 186.5 3.3 193.7 2.6 200.8C2 208 1.7 215.2 1.8 222.4C1.8 229.6 2.2 236.8 2.9 243.9C3.6 251.1 4.7 258.2 6.1 265.3C7.4 272.4 9.2 279.4 11.2 286.3C13.3 293.2 15.7 300.1 18.5 306.8C21.2 313.5 24.3 320.1 27.7 326.5C31.1 332.8 34.8 339.1 38.8 345.1C42.8 351.2 47.2 357 51.8 362.6C56.5 368.2 61.4 373.6 66.6 378.7C71.8 383.8 77.3 388.6 83 393.1C88.7 397.6 94.7 401.9 100.8 405.7C106.9 409.6 113.3 413.2 119.8 416.5C126.3 419.8 133 422.7 139.8 425.3C146.5 427.9 153.5 430.1 160.5 432.1C167.5 434 174.6 435.6 181.7 436.8C188.9 438.1 196.1 439 203.3 439.5C210.5 440.1 217.8 440.3 225.1 440.2C232.3 440.1 239.6 439.6 246.8 438.8C254 438 261.3 436.8 268.4 435.3C275.5 433.8 282.5 431.9 289.5 429.7C296.4 427.4 303.2 424.8 309.9 421.9C316.6 419 323.1 415.7 329.4 412.1C335.8 408.5 342 404.6 347.9 400.4C353.8 396.2 359.6 391.6 365 386.8C370.5 382 375.8 376.9 380.7 371.6C385.7 366.2 390.4 360.6 394.8 354.8C399.2 349.1 403.3 343 407.1 336.8C410.9 330.6 414.4 324.2 417.5 317.7C420.7 311.2 423.5 304.5 426.1 297.7C428.6 290.9 430.8 283.9 432.6 276.9C434.5 269.9 436 262.8 437.2 255.6C438.4 248.5 439.2 241.2 439.7 234C440.2 226.8 440.3 219.5 440.1 212.2C440 205 439.4 197.7 438.5 190.5C437.6 183.3 436.4 176.1 434.8 169C433.2 161.9 431.2 154.8 428.9 147.9C426.7 141 424 134.2 421 127.6C418 120.9 414.7 114.4 411 108.1C407.4 101.8 403.4 95.6 399.1 89.7C394.8 83.8 390.2 78.1 385.4 72.6C380.5 67.2 375.3 62 369.9 57.1C364.4 52.3 355.6 45.8 352.7 43.7C349.7 41.5 349.5 41.8 352.1 44.3Z" fill="var(--ink)"/><path id="arc" d="M352.4 44C356.1 47.2 367.6 56.2 374.5 63C381.5 69.8 388 77.2 393.9 84.8C399.9 92.5 405.4 100.7 410.2 109.1C415.1 117.5 419.4 126.3 423.1 135.3C426.7 144.2 429.8 153.6 432.2 162.9C434.7 172.3 436.4 181.9 437.6 191.5C438.8 201.1 439.3 210.9 439.2 220.6C439.1 230.2 438.3 239.9 437 249.5C435.6 259.1 433.7 268.6 431.1 277.9C428.6 287.2 425.5 296.5 421.8 305.4C418 314.3 413.7 323.1 408.9 331.5C404.1 339.8 398.7 348 392.8 355.7C386.9 363.3 380.4 370.7 373.5 377.5C366.6 384.3 359.2 390.7 351.4 396.6C343.7 402.4 335.4 407.7 326.9 412.4C318.4 417.1 309.5 421.2 300.5 424.7C291.5 428.2 282.1 431.1 272.7 433.4C263.3 435.6 253.6 437.2 244 438.2C234.3 439.2 224.6 439.6 214.9 439.3C205.2 439.1 195.5 438.2 186 436.7C176.4 435.2 166.9 433.1 157.6 430.4C148.3 427.7 139.1 424.3 130.2 420.4C121.4 416.5 112.7 412 104.5 406.9C96.2 401.8 88.2 396.2 80.7 390C73.2 383.9 66.1 377.1 59.6 370C53 362.9 46.9 355.2 41.4 347.3C35.9 339.4 30.9 331 26.5 322.3C22.2 313.7 18.4 304.8 15.2 295.7C12 286.6 9.5 277.2 7.5 267.8C5.5 258.4 4.1 248.8 3.3 239.3C2.6 229.7 2.4 220 2.8 210.5C3.2 200.9 4.3 191.3 5.9 181.8C7.5 172.4 9.7 162.9 12.6 153.8C15.4 144.6 18.8 135.5 22.8 126.8C26.8 118 31.4 109.4 36.6 101.3C41.8 93.2 47.5 85.3 53.7 78C60 70.6 66.8 63.6 73.9 57.2C81.1 50.8 88.8 44.8 96.8 39.4C104.8 34 113.2 29.1 121.9 24.8C130.5 20.6 139.5 16.9 148.6 13.8C157.7 10.7 167.1 8.2 176.5 6.3C186 4.5 195.6 3.2 205.2 2.6C214.8 2 224.5 2 234 2.6C243.6 3.2 253.3 4.5 262.7 6.3C272.1 8.2 281.5 10.7 290.6 13.9C299.6 17 308.6 20.7 317.2 25C325.8 29.3 337.9 37.2 342.1 39.7" pathLength="1376" fill="none" stroke="var(--ink)" stroke-width="3" stroke-dasharray="0 1376"/><path id="ink" fill="var(--ink)"/></g><circle id="calmArc" cx="220" cy="220" r="206" fill="none" stroke="var(--ink)" stroke-width=".8" stroke-dasharray="0 1295" transform="rotate(-90 220 220)" opacity=".55"/></svg>`;
const setTile = (s, i, note) => `<a class="set tile" href="${setHref(i)}" data-card="set:${i}"><img src="${thumb(s.id)}" alt="" loading="lazy"><span class="txt"><span class="t"><span class="n">(${esc(s.n)})</span><span class="cap">${esc(s.artist)}</span>${SEEN.has(s.id) ? '<i class="been" title="you have been here"></i>' : ""}</span><span class="s">${note ? esc(note) : esc(s.sounds.toLowerCase())}</span></span></a>`;
const fmtDay = iso => new Date(iso).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" }).toUpperCase().replace(",", "");
const fmtTime = iso => endPretty(new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })); // "19:00" -> "7pm"
const upcoming = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return EVENTS.filter(e => new Date(e.start) >= d); };
const fmtDate = iso => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }).toLowerCase();
const members = () => POSTS.filter(p => !p.public);
const postRow = p => `<div class="lab ev"><span class="cap">${esc(p.kind)}${p.date ? " · " + esc(fmtDate(p.date)) : ""}</span><span class="v">${esc(p.title)}</span>${p.who && p.who.length ? `<span class="v m">with ${p.who.map(personLink).join(", ")}</span>` : ""}${p.excerpt ? `<span class="v m">${esc(p.excerpt)}</span>` : ""}<a class="v ${p.public ? "" : "lock"}" style="font-size:19px" href="${esc(p.url)}" target="_blank" rel="noopener">${p.public ? "(listen on patreon)" : "(for members — listen on patreon)"}</a></div>`;
const personLink = n => PEOPLE.has(n) ? `<a href="#person-${slug(n)}" data-card="person:${esc(n)}">${esc(ALSO[n] || n)}</a>` : esc(n);

const KEEPOPEN = () => `<div class="keepopen"><p class="kp-head">Keep the room open</p>
<ul class="kp">${[["Every song, by name", "See what's playing, as it plays."], ["Every tracklist", "With timestamps, so you can find that one moment again."], ["More music from Shai Space", "Listening sessions from our events, and mixes our guests have made for us."]].map(([a, b]) => `<li><span>${a}. <span class="mute">${b}</span></span></li>`).join("")}</ul>
<p>This is music we love, offered to anyone who wants to sit with it. Members are how we keep sharing it.</p><p class="kp-sign">Reuben and Sami</p>
<p class="kp-price">£6 a month, through Patreon</p>
<p class="acts"><button class="btn" data-join>become a member</button><button class="btn" data-signin>sign in with patreon</button></p></div>`;
/* one quiet line at the foot of the home page: the newest session and, for visitors in the UK, the next night at Shai */
const NEARBY = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone === "Europe/London"; } catch (_) { return false; } })();
function newsHTML() {
  const s = SETS.filter(x => x.date).sort((a, b) => String(b.date).localeCompare(String(a.date)))[0], out = [];
  if (s) out.push(`<span class="mute">${Date.now() - Date.parse(s.date) < 8 * 864e5 ? "New this week" : "The newest session"},</span> <a href="${setHref(SETS.indexOf(s))}"><i>${esc(s.artist)}</i></a>.`);
  const e = NEARBY && EVENTS.filter(x => +new Date(x.start) > Date.now()).sort((a, b) => String(a.start).localeCompare(String(b.start)))[0];
  if (e) { const d = new Date(e.start), soon = d - Date.now() < 6 * 864e5; out.push(`<span class="mute">In London ${soon ? "on " + d.toLocaleDateString("en-GB", { weekday: "long" }) : "on " + d.toLocaleDateString("en-GB", { day: "numeric", month: "long" })},</span> ${esc(isAlbum(e) ? nightName(e.title) : e.title)}${isAlbum(e) ? `<span class="mute">, album listening</span>` : ""}. <a class="btn" href="${esc(e.url)}">tickets</a>`); }
  return out.length ? `<p class="news">${out.join(" ")}</p>` : "";
}
/* if you liked this: the sessions that share the most of its genres */
function likeThis(s) {
  const of = x => (TAGS[x.id] && TAGS[x.id].genres) || [], g = new Set(of(s));
  return SETS.filter(x => x !== s && x.artist !== s.artist).map(x => ({ x, w: of(x).filter(v => g.has(v)) })).filter(o => o.w.length).sort((a, b) => b.w.length - a.w.length).slice(0, 3);
}

const FULLICON = `<svg viewBox="0 0 20 20" width="24" height="24" aria-hidden="true"><path d="M12.2 2.6C14 2.4 15.8 2.5 17.5 2.4C17.6 4.2 17.5 6 17.6 7.7M17.2 2.8C15.3 4.8 13.4 6.6 11.6 8.4M7.8 17.5C6 17.6 4.2 17.5 2.5 17.6C2.4 15.8 2.5 14 2.4 12.3M2.8 17.2C4.7 15.2 6.6 13.4 8.4 11.6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const BIGGER = (w, name) => `<button class="bigger" data-theatre="${w}" aria-label="Watch ${name} bigger" title="watch bigger">${FULLICON}</button>`;
/* when it's raining in Peckham, the clock says so, and the word opens a session someone chose for rain (netlify/functions/rain.mjs) */
let RAIN = null;
const rainHTML = () => { const i = RAIN && RAIN.raining ? SETS.findIndex(s => s.n === RAIN.set) : -1; return i < 0 ? "" : ` and <a href="${setHref(i)}" data-play="${i}" title="${esc(SETS[i].artist)}${RAIN.by ? ", chosen for rain by " + esc(RAIN.by) : ""}">raining</a>`; };
/* today's programme on home is only its title until it's pressed. It stays as you left it while you look around */
let PROG = false;
document.addEventListener("click", e => { const b = e.target.closest("#prog"); if (b) b.setAttribute("aria-expanded", PROG = !PROG); });
/* and the sky there now, as one small drawing under the clock (img/sky.svg) */
const SKIES = { sun: "sunny", partday: "some cloud", cloud: "cloudy", rain: "raining", storm: "stormy", snow: "snowing", fog: "foggy", moon: "a clear night", partnight: "a cloudy night" };
const skyHTML = () => { const w = RAIN && SKIES[RAIN.sky]; return w ? `<svg role="img" aria-label="${w}"><title>${w}</title><use href="img/sky.svg#${RAIN.sky}"/></svg>` : ""; };
async function lookOutside() { try { RAIN = await getJSON("/.netlify/functions/rain"); } catch (_) { RAIN = null; } const x = $("#rain"); if (x) x.innerHTML = rainHTML(); const y = $("#sky"); if (y) y.innerHTML = skyHTML(); }
/* names from the room: opens with the artists three or more sessions share; the rest wait behind their letters.
   Pressing a name shows only who brought it (see app.js); each of those opens their session, or their own page if they brought it twice */
const quietNames = (box, all) => {
  if (!all.querySelector("li")) { box.innerHTML = all.innerHTML; return; }
  const shared = [...all.querySelectorAll("li")].filter(li => li.querySelectorAll("a").length > 2);
  const letters = [...all.querySelectorAll("section")].map(x => ({ id: x.querySelector("h2").id, say: x.querySelector("h2").textContent, ul: x.querySelector("ul").outerHTML }));
  box.innerHTML = `<h1>Names from the room</h1><p class="say">Artists our guests keep bringing back. Press a name to see who brought it.</p>
<div class="cols shared"><ul>${shared.map(li => li.outerHTML).join("")}</ul></div>
<div class="by-letter"><p class="say">Or look by letter.</p><div class="letters">${letters.map(l => `<button data-letter="${l.id}" aria-pressed="false">${l.say}</button>`).join("")}</div><div class="cols" id="letterNames" aria-live="polite"></div></div>`;
  box.querySelector(".letters").addEventListener("click", e => { const b = e.target.closest("[data-letter]"); if (!b) return; const on = b.getAttribute("aria-pressed") !== "true";
    box.querySelectorAll("[data-letter]").forEach(x => x.setAttribute("aria-pressed", x === b && on)); box.querySelector("#letterNames").innerHTML = on ? letters.find(l => l.id === b.dataset.letter).ul : ""; });
};
/* shared by home, the members' room and a session's full page, which are one layout (.page.room.home in design.css) */
const PROGARROW = `<svg viewBox="0 0 14 11" aria-hidden="true"><path d="M1.9 2.7Q4.6 5.1 6.8 8.3Q9 4.9 12.3 2.3"/></svg>`;
const progBtn = () => `<button class="cap prog" id="prog" aria-expanded="${PROG}" aria-controls="progList">today's programme${AWAY() ? ", your time" : ""}${PROGARROW}</button>`;
const clockHTML = () => `<span class="ptime">it's <span id="ptime">${peckham()}</span> in Peckham<span id="rain">${rainHTML()}</span><span id="sky">${skyHTML()}</span></span>`;
const views = {
  room() {
    const r = roomAt(Date.now());
    return { where: "", html: `<section class="page room home">
<div class="mhead">${$("#brand").innerHTML}</div>
<div class="left">
<div class="lab"><span class="cap mute"><i class="dot onair"></i>on air</span><span class="v name">${personLink(r.set.artist)}</span><span class="num ep">grounded ${esc(r.set.n)}</span></div>
<div class="lab" style="margin-left:clamp(20px,4vw,60px)"><span class="cap" id="rSounds">${esc(r.set.sounds)}</span><span class="line"><span id="rPos">${hms(roomHeard(r).off ?? r.off)}</span><i></i><span id="rLen">${hms(r.len)}</span></span><span class="v mtrack" id="rTrack">${roomTrackHTML(r)}</span></div>
<figure class="room-film"><div class="filmbox"><button class="stillbtn" data-room aria-label="${r.set.sound ? "Listen" : "Play the film"}"><img class="still" data-slot="${r.set.id}" src="${thumb(r.set.id)}" alt="${esc(r.set.artist)} at the decks for Grounded"></button>${r.set.sound ? "" : BIGGER("room", "the film")}</div>
<div class="acts quiet"><a href="${setHref(r.i)}">the session</a>${tracksFor(r.set) ? `<button data-tracklist="${r.i}">tracklist</button>` : ""}</div></figure>
</div>
<div class="right">
<a class="ring" id="ring" href="${yt(r.set.id, r.off)}" target="_blank" rel="noopener" aria-label="Listen in to the room">${ringSVG()}<span class="say" id="say">${ringSay()}</span><span class="calm" id="calm"></span></a>
<div class="rug-wrap"><div class="rug" id="rug" role="button" tabindex="0" aria-label="Place your pebble on the rug">${rugSVG}<div id="rugStones">${stonesHTML()}</div></div></div>
<p class="pebble-say" id="pebbleSay" aria-live="polite">${pebbleSay()}</p>
</div>
<div class="lab later">${progBtn()}<div class="prog-list" id="progList">${upNext(r).map(u => `<a class="v" href="${setHref(u.i)}" data-card="set:${u.i}"><span class="t">${u.at}</span>${esc(u.set.artist)}</a>`).join("")}</div>${clockHTML()}</div>
<div class="room-below">
${glimpseHTML()}
<div class="words"><p>The room never closes. Whatever's playing now, everyone here is hearing it too.</p><p>Take your shoes off. Stay as long as you like.</p></div>
</div>
${newsHTML()}
</section>` };
  },
  sets() { // one list: every film and, for members, every mix
    const all = mixShown(), total = allItems().length;
    const kinds = ME.member && MIXES.length ? [...new Set(["all", "grounded session", "listening session", "guest mix", ...MIXES.map(m => m.kind)])] : [];
    const name = k => k === "all" ? "all" : k.replace(/mix$/, "mixe") + "s";
    return { where: "sessions (" + total + ")", html: `<section class="page sessions">
<label class="find big"><span class="cap">look for</span><span class="typing"><input id="mfind" type="search" placeholder="${esc(firstTry())}" autocomplete="off"><i class="caret" aria-hidden="true"></i></span></label>
<div class="filters${bySound || mixSound ? " by" : ""}">
${kinds.length ? `<div class="kinds">${kinds.map(k => `<button data-mixkind="${esc(k)}"${k === mixKind ? " aria-current=true" : ""}>${esc(name(k))}</button>`).join("")}<button class="by-open" data-bysound>by sound</button></div>` : ""}
<span class="cap by-head${kinds.length ? " tucks" : ""}">choose by sound</span>
<div class="sounds${kinds.length ? " tucks" : ""}">${SOUNDS.map(x => `<button data-mixsound="${x.slug}"${x.slug === mixSound ? " aria-current=true" : ""}>${esc(x.name)}</button>`).join("")}</div>
${soundSay()}</div>
<div class="views" role="group" aria-label="Show as">${["list", "pictures"].map(v => `<button data-mixview="${v}" aria-pressed="${mixView === v}">${v}</button>`).join("")}</div>
<p class="mute foot-note" id="mixSay" aria-live="polite"></p>
<div class="mixes${mixView === "pictures" ? " wall" : ""}" id="mixList">${all.slice(0, mixLimit).map(m => mixItem(m)).join("") || `<p class="empty">nothing here yet</p>`}</div>
<p class="mixmore" id="mixMore">${mixMoreHTML(all.length)}</p>
${!ME.member && restLine() ? `<p class="rest"><span id="mixRest">${restLine()}</span> <button class="btn" data-whatmixes>what's this</button></p>` : ""}
</section>` };
  },
  members() { // the members' room: the home page's twin, in a rose light: the circle and what's playing. The list lives under sessions
    const r = mixRoomAt(Date.now()), inRoom = inMroom();
    const now = MIXNOW && MIXNOW.room ? MIXNOW.mix : r && r.mix, full = now && (mixById(now.id) || now), off = mroomPos(r);
    const pic = now && (now.set ? thumb(now.set.id) : full.picture); // a set's own still, or the picture in the Patreon post; never Mixcloud's
    const about = now && (now.set ? now.set.sounds : (full.genres || []).slice(0, 3).join(", "));
    const ni = now && now.set ? SETS.indexOf(now.set) : -1, film = ni >= 0 && !now.set.sound; // the same two quiet words as home; a mix has no page of its own, so it gets share
    const tl = ni >= 0 ? (tracksFor(now.set) ? `<button data-tracklist="${ni}">tracklist</button>` : "") : now && full.count ? `<button data-mixtl="${esc(full.id)}">tracklist</button>` : "";
    const acts = `<div class="acts quiet">${ni >= 0 ? `<a href="${setHref(ni)}">the session</a>${tl}` : `${tl}<button data-share="mroom">share</button>`}</div>`;
    return { where: now ? "" : "members", html: `<section class="page room${now ? " home" : ""} members-room">
${now ? `<p class="first-line">${ME.member ? `${GIFT.fresh() ? "Come in" : "Welcome back"}.<br>Pull up a cushion, <em>${esc(roomName(now))}</em> ${/^(?!.*\b(with|set)\b).* (&|and) /i.test(roomName(now)) ? "are" : "is"} on.` : "The members' room.<br>Everything we've recorded, day and night."}</p>
<div class="left">
<div class="lab"><span class="cap mute"><i class="dot onair"></i>on air</span><span class="v name">${esc(roomName(now))}</span><span class="num${now.set ? " ep" : ""}">${esc(mixLine(now.set ? now : full))}</span></div>
<div class="lab"><span class="cap" id="mSounds">${esc(about || now.kind)}</span><span class="line"><span id="mPos">${hms(off)}</span><i></i><span>${hms(now.secs)}</span></span><span class="v mtrack" id="mTrack">${esc(nowLine(nowTrack(now, off)))}</span></div>
<figure class="room-film${pic ? "" : " nopic"}">${pic ? `<div class="filmbox"><button class="stillbtn" data-mixroom aria-label="Listen in to the members' room"><img class="still"${now.set ? ` data-slot="${now.set.id}"` : ""} src="${esc(pic)}" alt="${esc(now.title)}"></button>${film ? BIGGER("mroom", "the film") : ""}</div>` : ""}${acts}</figure>
</div>
<div class="right">
<a class="ring${inRoom ? "" : " resting"}" id="mring" href="#members" data-mixroom aria-label="Listen in to the members' room">${ringSVG().replace('id="arc"', 'id="marc"')}<span class="say" id="msay">${inRoom ? "listening" : BIGPLAY}</span></a>
<div class="rug-wrap"><div class="rug" role="img" aria-label="Whoever else is in the members' room">${rugSVG}<div id="rugStones"></div></div></div>
<p class="pebble-say" id="pebbleSay" aria-live="polite">${pebbleSay()}</p>
</div>
<div class="lab later${ME.member ? " withsv" : ""}">${savedFold()}${progBtn()}<div class="prog-list" id="progList">${mixSlotsAfter(r ? r.at : Date.now(), 4).map(x => `<span class="v"><span class="t">${clock(x.at)}</span>${esc(roomName(x.mix))}</span>`).join("")}</div>${clockHTML()}</div>
<div class="room-below under"><div class="words${ME.member ? " mine" : ""}">${ME.member ? `<p class="acts"><a class="btn" href="#sets">see all sessions</a>${ME.gift ? "" : `<button class="btn quiet" data-signout>sign out</button>`}</p>${GIFT.mine()}` : KEEPOPEN()}</div></div>` : `<div class="left"><p class="empty">${LIVE ? "(the members' room opens as soon as the first mixes are in)" : "(the members' room opens once the site is connected to Patreon)"}</p></div>`}
</section>` };
  },
  set(arg) { // liner notes on a laptop: the name across the top, then picture, details and what you can do; one column on a phone
    const i = +arg, s = SETS[i]; if (!s) return views.sets();
    seen(s.id);
    const more = thread(s.artist).sets.filter(x => x !== s);
    const resume = MINE.pos[s.id] > 60 && MINE.pos[s.id] < s.secs - 60 ? MINE.pos[s.id] : 0;
    const genres = (TAGS[s.id] && TAGS[s.id].genres) || [], tl = tracksFor(s);
    return { where: "grounded (" + s.n + ")", html: `<section class="page setp">
<header class="sp-top"><div class="lab"><span class="cap">grounded (${esc(s.n)}) · listening with</span><span class="v big">${personLink(s.artist)}</span></div></header>
<figure class="sp-pic"><div class="filmbox"><button class="stillbtn" data-play="${i}" aria-label="Play ${esc(s.artist)}'s session here"><img class="still" data-slot="${s.id}" src="${thumb(s.id)}" alt="${esc(s.artist)} at the decks for Grounded"><span class="playring">${PLAYICON()}</span></button>${s.sound ? "" : BIGGER(i, "the film")}</div><figcaption class="cap-note">(${esc(s.n)}) ${s.sound ? "recorded at Shai Space, sound only" : "filmed at Shai Space"}</figcaption></figure>
<dl class="sp-facts">
<dt class="cap">sounds</dt><dd>${esc(s.sounds.toLowerCase())}${s.mood ? `<span class="mute">, ${esc(s.mood.toLowerCase())}</span>` : ""}</dd>
${genres.length ? `<dt class="cap">tags</dt><dd class="tags">${genres.map(g => `<a href="#look-${encodeURIComponent(g)}">${esc(g)}</a>`).join("")}</dd>` : ""}
<dt class="cap">length</dt><dd>${length(s.secs)}</dd>
${tl && tl.count ? `<dt class="cap">tracks</dt><dd>${tl.count < 60 ? word(tl.count) : tl.count}</dd>` : ""}
<dt class="cap">${s.sound ? "recorded" : "filmed"}</dt><dd>Shai Space, Peckham</dd>
</dl>
<div class="sp-acts"><a href="${yt(s.id)}" target="_blank" rel="noopener" data-play="${i}">(start from the beginning)</a><button class="btn" id="joinLive" data-room data-i="${i}" hidden><i class="dot onair"></i><span></span></button>${resume ? `<a href="${yt(s.id, resume)}" data-play="${i}" data-at="${resume}">(pick up where you left off)</a>` : ""}${saveButtons(s.id)}<button data-share="${i}">(share)</button>${tracklistHTML(s, i)}<button data-full="${s.id}">(full screen)</button></div>
${more.length ? `<div class="sp-more"><span class="cap">also from ${esc(s.artist)}</span>${more.map(x => `<a href="${setHref(SETS.indexOf(x))}" data-card="set:${SETS.indexOf(x)}">(${esc(x.n)}) ${esc(x.sounds.toLowerCase())}</a>`).join("")}</div>` : ""}
${(l => l.length ? `<div class="sp-like"><span class="cap">if you liked this</span><div class="wall">${l.map(o => wallTile(setItem(o.x), "also " + o.w.slice(0, 2).join(" and "))).join("")}</div></div>` : "")(likeThis(s))}
</section>` };
  },
  on() { // for anyone curious about Shai: the photos, then every night that's booked. Name and date; the night itself opens its tickets
    const now = onNow(), first = now && now.e, rest = upcoming().filter(e => e !== first && +new Date(e.start) > Date.now()), n = nights().length;
    const row = (e, big) => `<a class="nt${big ? " nt-next" : ""}" href="${esc(e.url)}" data-event="${EVENTS.indexOf(e)}" data-card="event:${EVENTS.indexOf(e)}"><span class="nt-d">${big && now.live ? '<i class="dot onair"></i>on now' : shortDay(e.start)}</span><span class="nt-n">${esc(nightName(e.title))}${albumTag(e)}${away(e) ? `<span class="nt-w">at ${esc(away(e))}</span>` : ""}</span><span class="nt-t">tickets</span></a>`;
    return { where: "what's on", html: `<section class="page on-page">
<div class="on-row" id="onRow" role="group" aria-label="Photos from our nights" tabindex="0">${PHOTOS.map(p => `<img src="${esc(p.src)}" width="${+p.w}" height="${+p.h}" alt="${esc(p.alt || "")}" draggable="false">`).join("")}</div>
<p class="on-say">Come and listen with us at Shai Space, Peckham, London. Tea is on us.</p>
${first ? `<div class="nts">${row(first, true)}${rest.map(e => row(e)).join("")}</div>` : '<p class="empty">nothing booked just now</p>'}
${n ? `<p class="on-past"><a href="#nights">past nights you can listen back to</a></p>` : ""}
</section>` };
  },
  nights() { // past nights: only the ones that were recorded, newest first
    const all = nights(), years = [...new Set(all.map(x => x.at.getFullYear()))];
    return { where: "past nights", html: `<section class="page on-page nights">
<h1 class="nights-h">Past nights</h1>
<p class="on-say">Recorded live on the night.${ME.member ? "" : ` Members can listen back to every one. <button class="btn" data-offer>become a member</button>`}</p>
${years.map(y => `<div class="yr"><span class="cap">${y}</span>${all.filter(x => x.at.getFullYear() === y).map(({ m, at }) => { const on = !!(MIXNOW && MIXNOW.mix.id === m.id && !MIXNOW.paused);
      return `<div class="mix c night${on ? " on" : ""}"><button class="mplay pb" data-mix="${esc(m.id)}" aria-label="Listen back to ${esc(rowName(m))}">${on ? PAUSEICON : PLAYICON()}</button><button class="night-n" data-mix="${esc(m.id)}"><i>${esc(rowName(m))}</i></button><span class="nt-d">${at.toLocaleDateString("en-GB", { day: "numeric", month: "long" })}</span></div>`; }).join("")}</div>`).join("") || '<p class="empty">(opening the recordings)</p>'}
</section>` };
  },
  passed(arg) { // passed on: everyone's face, and pressing one opens that person with their words and their record
    const all = SHELF, only = all.length === 1 && !all.soon, say = `<p class="fc-say">Music that's meant something to each of us, shared with you.</p>`, i = only ? 0 : arg ? all.findIndex(r => slug(r.by) === arg) : -1, r = all[i];
    const face = r => `<img class="face" src="${esc(r.face)}" alt="">`, to = r => "#passed-" + slug(r.by);
    if (!r) return { where: "passed on", html: `<section class="page po">${say}<div class="fc">${all.map(r => `<a href="${to(r)}" data-face="${slug(r.by)}">${face(r)}${esc(r.by)}</a>`).join("")}${`<span class="soon" aria-hidden="true"><i></i></span>`.repeat(all.soon || 0)}</div></section>` };
    const set = SETS.findIndex(s => s.n === r.n && s.artist === r.by), next = all[(i + 1) % all.length], many = r.records.length > 1, see = set >= 0 ? `<div class="po-see"><a class="po-link" href="${setHref(set)}">hear their session</a></div>` : "";
    const rec = x => `<div class="po-rec${x.words ? " told" : ""}">${x.cover ? `<img class="cover" src="${esc(x.cover)}" alt="The cover of ${esc(x.title)}">` : `<span class="cover">${esc(x.title)}</span>`}<div class="t">${esc(x.title)}</div>${x.artist !== x.title ? `<div class="a">${esc(x.artist)}</div>` : ""}${x.words ? `<p class="own">${esc(x.words)}</p>` : x.line ? `<div class="l">${esc(x.line)}</div>` : ""}
<div class="po-acts">${x.album ? `<button class="po-link" data-hear="${esc(x.album)}">listen</button>` : ""}${x.url ? `<a class="po-link" href="${esc(x.url)}">${x.album ? "buy" : "listen"} on ${esc(x.where || "bandcamp")}</a>` : ""}</div></div>`;
    return { where: "passed on", html: `<section class="page po">${only ? say : ""}<div class="po-one${many ? " many" : ""}"><div>
<div class="po-who">${face(r)}<div>${personLink(r.by)}${set >= 0 ? `<small>played Grounded ${esc(r.n)}</small>` : ""}${many ? see : ""}</div></div>
${r.words ? `<p class="po-words">${esc(r.words)}</p>` : ""}${many ? "" : see}</div>
${many ? `<div class="po-recs">${r.records.map(rec).join("")}</div>` : r.records.map(rec).join("")}</div>
${only ? "" : `<div class="po-all"><a class="po-link" href="#passed" data-all="${slug(r.by)}">everyone</a>${all.length > 1 ? `<a class="po-link" href="${to(next)}">next, ${esc(next.by)}</a>` : ""}</div>`}</section>` };
  },
  people() {
    const names = [...PEOPLE.keys()].sort((a, b) => a.localeCompare(b));
    return { where: "people", html: `<section class="page"><p class="on-say">Everyone who has played. Open anyone to follow their thread through Shai.</p><div class="people">${names.map(personLink).join("")}</div><p class="names-door"><a href="/played">names from the room</a><span>the artists they brought with them</span></p></section>` };
  },
  played() { // the index: the same page search engines read at /played, opened here so the music carries on
    fetch("/played").then(r => r.ok ? r.text() : Promise.reject()).then(t => { const d = new DOMParser().parseFromString(t, "text/html"), box = $("#played"); if (!box) return;
      if (!$("#playedLook")) document.head.appendChild(d.getElementById("playedLook")); quietNames(box, d.getElementById("names")); }).catch(() => { const box = $("#played"); if (box) box.innerHTML = `<p class="empty">The names aren't loading just now.</p>`; });
    return { where: "names from the room", html: `<section class="page"><div class="played quiet" id="played"></div></section>` };
  },
  person(arg) { // their thread through Shai: every night, set, mix and record, in time order, then everything of theirs to play
    const name = [...PEOPLE.keys()].find(n => slug(n) === arg); if (!name) return views.people();
    const t = thread(name), now = Date.now(), latest = t.sets[0];
    const mixes = MIXES.filter(m => mentions(m.title, name) || mixWho(m.title).toLowerCase() === name.toLowerCase());
    const when = s => { if (s.date) return +new Date(s.date); const m = String(s.age || "").match(/(\d+|an?)\s+(min|hour|day|week|mo|yr|year)/i); if (!m) return now; const n = /^\d/.test(m[1]) ? +m[1] : 1; return now - n * { min: 6e4, hour: 36e5, day: 864e5, week: 6048e5, mo: 2592e6, yr: 31536e6, year: 31536e6 }[m[2].toLowerCase()]; };
    const rows = [
      ...t.events.map(e => ({ at: +new Date(e.start), mark: +new Date(e.start) > now ? "soon" : "night", cap: +new Date(e.start) > now ? "coming up" : "at shai", text: esc(isAlbum(e) ? nightName(e.title) + ", album listening" : e.title), href: +new Date(e.start) > now ? e.url : "" })),
      ...t.sets.map(s => ({ at: when(s), mark: "play", cap: "grounded (" + esc(s.n) + ")", text: esc(s.sounds.toLowerCase()), href: "#set-" + SETS.indexOf(s), full: s.id, say: name + ", Grounded " + s.n })),
      ...mixes.map(m => ({ at: +new Date(m.date), mark: m.here ? "play" : "night", cap: esc(m.kind), text: esc(m.title), mix: m.id, full: m.here ? m.id : "", say: m.title })),
      ...t.picks.flatMap(p => p.records.map(x => ({ ...x, by: p.by, at: p.at }))).map(r => ({ at: r.at ? +new Date(r.at) : now - 1, mark: "shelf", cap: "passed on", text: esc(r.artist) + ", " + esc(r.title), href: "#passed-" + slug(r.by) }))
    ].sort((a, b) => a.at - b.at);
    const day = at => new Date(at).toLocaleDateString("en-GB", { month: "short", year: "numeric" }).toLowerCase();
    const row = r => `<li class="th-row th-${r.mark}"><span class="th-when">${r.mark === "soon" ? "next" : day(r.at)}</span><i class="th-dot" aria-hidden="true"></i><span class="th-what"><span class="cap">${r.cap}</span><span class="th-line">${r.mix ? `<button class="th-text" data-mix="${esc(r.mix)}">${r.text}</button>` : r.href ? `<a class="th-text" href="${esc(r.href)}">${r.text}</a>` : `<span class="th-text">${r.text}</span>`}${r.full ? `<button class="th-full" data-full="${esc(r.full)}" aria-label="Open ${esc(r.say)} full screen" title="open full screen">${FULLICON}</button>` : ""}</span></span></li>`;
    const heard = heardIn(name, t);
    return { where: "people", html: `<section class="page person">
<div class="pp-top">
<figure class="pp-pic">${latest ? `<button class="stillbtn" data-play="${SETS.indexOf(latest)}" aria-label="Play ${esc(name)}'s latest session"><img class="still" data-slot="${latest.id}" src="${thumb(latest.id)}" alt="${esc(name)} at the decks for Grounded"><span class="playring">${PLAYICON()}</span></button><figcaption class="cap-note">(${esc(latest.n)}) their latest session</figcaption>` : ""}</figure>
<div class="lab"><span class="cap">people in the room</span><span class="v big">${esc(ALSO[name] || name)}</span><span class="v"><button class="btn" data-share="person:${esc(name)}">share</button></span><span class="v mute pp-count">${[t.sets.length && word(Math.min(t.sets.length, 19)) + (t.sets.length === 1 ? " grounded session" : " grounded sessions"), mixes.length && word(Math.min(mixes.length, 19)) + (mixes.length === 1 ? " mix" : " mixes"), t.events.length && word(Math.min(t.events.length, 19)) + (t.events.length === 1 ? " night at shai" : " nights at shai")].filter(Boolean).join(" · ")}</span></div>
</div>
${rows.length ? `<div class="pp-thread"><div class="lab"><span class="cap">their thread through shai</span></div><ol class="th">${rows.map(row).join("")}</ol></div>` : ""}
${t.sets.length || mixes.length ? `<div class="pp-play"><div class="lab"><span class="cap">everything of theirs to play</span></div>
${t.sets.length ? `<div class="sets tiles">${t.sets.map(s => setTile(s, SETS.indexOf(s))).join("")}</div>` : ""}
${mixes.length ? `<div class="mixes">${mixes.map(m => mixRow(m)).join("")}</div>` : ""}</div>` : ""}
${heard.length ? `<div class="pp-heard"><span class="cap">their music in other sessions</span>${heard.map(x => `<a href="${setHref(SETS.indexOf(x))}" data-card="set:${SETS.indexOf(x)}">(${esc(x.n)}) ${esc(x.artist)}</a>`).join("")}</div>` : ""}
</section>` };
  },
  kept() { return savedPage(); },
  crate(arg) { return cratePage(arg); },
  notes() {
    return { where: "the notebook", html: `<section class="page two">
<div class="list">
<div class="lab"><span class="cap">the notebook</span><span class="v big">notes left in the room</span></div>
<p style="margin:0;max-width:520px;font-size:22px">A record that found you at the right time. A night on the rugs. Something you heard here and can't shake. Leave a few lines; we read every one before it goes up.</p>
<form id="noteForm" class="note-form">
<textarea name="text" rows="6" maxlength="700" placeholder="write here…" required></textarea>
<div class="note-fields"><input name="about" maxlength="80" placeholder="about — a record, a session, a night"><input name="name" maxlength="40" placeholder="your name — optional"></div>
<div class="links"><button type="submit">(leave the note)</button><span class="mute" id="noteSay" style="font-size:18px"></span></div>
</form>
</div>
<div class="list notes" id="notesList"><p class="empty">(opening the notebook)</p></div>
</section>` };
  },
  about() {
    return { where: "about", html: `<section class="page about-page">
<div class="about-words" id="aboutWords">
<p>Take your time. Have a look around, or just sit and listen.</p>
<p>Grounded is an online listening room. Each session is lovingly put together by a real person, someone we know, for people who've come to listen.</p>
<p>It began at Shai Space, a small room in Peckham with rugs, good speakers and free tea. A lot of people come on their own. By the end of the night, you'd never guess who.</p>
<p>This is an extension of that room, for wherever you are.</p>
<p>Stay as long as you like.</p>
<p class="sign">Reuben and Sami</p>
</div>
<div class="end">
<button class="listen" data-room aria-label="Listen in to the room"><i>${PLAYICON()}</i>(listen in)</button>
<div class="small">
<p class="join">The room is free to sit in. If you find yourself coming back, <a href="#members">becoming a member</a> helps us keep filming, keep the tea free and keep the doors open.</p>
<p>To visit us in Peckham, see <a href="#on">what's on</a>.</p>
<p>Say hello at <a href="mailto:connect@shaispace.com">connect@shaispace.com</a>.</p>
<p class="met">Peckham's weather comes from <a href="https://api.met.no/" target="_blank" rel="noopener">MET Norway</a>.</p>
</div>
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
/* on phones the first screen ends on the name (design.css, --u). A long one takes two lines, so the circle and rug leave room for the second */
function nameFit() {
  const page = $(".page.room.home"), n = page && page.querySelector(".left .name"); if (!n) return;
  const line = parseFloat(getComputedStyle(n).lineHeight) || n.offsetHeight, more = Math.round(n.offsetHeight / line) - 1;
  page.style.setProperty("--wrap", Math.max(0, more) * line + "px");
}
addEventListener("resize", nameFit); if (document.fonts) document.fonts.ready.then(nameFit);
function go(stay) {
  const h = location.hash.slice(1) || "room", y = scrollY;
  if (!stay) { crateOpen = ""; openRow = ""; }
  const rowAt = h === "on" && $("#onRow") ? $("#onRow").scrollLeft : 0;
  if (/^shelf/.test(h)) { location.replace("#passed"); return; } // the shelf became "passed on"
  if (h === "notes") { location.replace("#room"); return; } // the notebook rests for now; its page comes back later
  if (h === "circle") { location.replace("#room"); return; } // the circle page rests too (28 Dec 2026). To bring it back: remove this line, and put its link back in the menus in base.js and index.html
  const lk = h.match(/^(sound|look)-(.+)$/); // a sound or a word to look for opens the sessions page with it already chosen
  if (lk) { let a = lk[2]; try { a = decodeURIComponent(a); } catch (_) {} mixKind = "all"; mixLimit = 20; mixSound = lk[1] === "sound" ? a : ""; mixQ = lk[1] === "look" ? a : ""; history.replaceState(null, "", "#sets"); go(stay); return; }
  const gk = h.replace(/^grounded-054-moses-day$/, "grounded-057").match(/^grounded-(.+)$/), gi = gk ? SETS.findIndex(s => setKey(s) === gk[1].toLowerCase()) : -1;
  if (gk && T0 && gi >= 0) { MINE.pos[SETS[gi].id] = T0; saveMine(); } // someone shared this moment: "pick up where you left off" starts there
  if (T0 && SETS.length) { T0 = 0; history.replaceState(null, "", location.pathname + location.hash); }
  const m = gk ? [h, "set", String(gi)] : h.match(/^(set|person|passed|crate|in)-(.+)$/) || (/^sets-/.test(h) ? [h, "sets", null] : null);
  const name = m ? m[1] : h, arg = m ? m[2] : null;
  const v = (views[name] || views.room)(arg);
  route = views[name] ? name : "room";
  $("#view").innerHTML = v.html;
  $("#where").textContent = v.where;
  document.querySelectorAll(".nav a:not(.home-mark)").forEach(a => a.toggleAttribute("aria-current", a.getAttribute("href") === "#" + (route === "nights" ? "on" : route === "set" || route === "in" ? "sets" : route === "person" || route === "played" ? "people" : route === "kept" ? "members" : route)));
  document.querySelectorAll(".nav a[aria-current]").forEach(a => a.setAttribute("aria-current", "page"));
  clearTimeout(cardTimer); card.classList.remove("on");
  $("#back").hidden = route === "room";
  if (route === "room") paintRug();
  nameFit();
  const mfind = $("#mfind"); if (mfind) { mfind.addEventListener("input", () => findMixes(mfind.value)); mfind.addEventListener("keydown", e => { if (e.key === "Enter" && !mfind.value) { mfind.value = mfind.placeholder; findMixes(mfind.value); } if (e.key === "Enter" && !fine.matches) mfind.blur(); }); if (mixQ) { mfind.value = mixQ; findMixes(mixQ); } } // a search survives the page redrawing
  scrollTo(0, stay ? y : 0);
  if (route === "passed" && !stay) { $(".po").classList.add("in"); faceGlide(); } else faceFrom = null;
  const row = $("#onRow"); if (row) { row.scrollLeft = rowAt; dragStrip(row); } // the photos stay where you slid them when the page redraws
  if (route === "notes") loadNotes();
  if (route === "notes-admin") adminNotes();
  if (route === "stats") openStats();
  if (!stay) note("view", { p: route === "notes-admin" ? "notes" : route });
  if ((route === "members") !== document.documentElement.classList.contains("in-members")) { // walking into or out of the members' room: the light changes over a second, not a minute
    const h = document.documentElement; h.classList.add("swap"); h.classList.toggle("in-members", route === "members"); setTimeout(() => h.classList.remove("swap"), 1600);
  }
  if (route !== "about" && document.documentElement.classList.contains("on-about")) turnLights(); // out of the dimmed page: the light comes straight back, not over a minute
  document.documentElement.classList.toggle("on-about", route === "about");
  document.documentElement.classList.toggle("at-home", !!$(".page.home"));
  moreOpen(innerWidth > 820 && ["on", "nights", "passed", "about", "circle"].includes(route)); // on phones the menu is a list, so it closes once you have chosen
  tvTurn(route === "tv");
  paintLight(); paintInk(); tick(); place(); silentFilm(); hereFollow();
}
let faceFrom = null; // where the pressed face was, so it can travel to its new place
document.addEventListener("click", e => {
  const a = e.target.closest("[data-face],[data-all]"), h = e.target.closest("[data-hear]");
  if (a) { const im = a.dataset.face ? a.querySelector("img") : $(".po-who .face"); faceFrom = im && { at: im.getBoundingClientRect(), who: a.dataset.all }; }
  if (h) { h.closest(".po-rec").insertAdjacentHTML("beforeend", `<iframe class="bc" title="This record on Bandcamp" src="https://bandcamp.com/EmbeddedPlayer/album=${encodeURIComponent(h.dataset.hear)}/size=small/bgcol=${document.documentElement.classList.contains("dark") ? "353231" : "f0ece3"}/linkcol=d9581f/transparent=true/" seamless></iframe>`); h.remove(); }
});
function faceGlide() {
  const f = faceFrom, el = f && (f.who ? $(`[data-face="${f.who}"] img`) : $(".po-who .face")); faceFrom = null;
  if (!el || matchMedia("(prefers-reduced-motion:reduce)").matches) return;
  const b = el.getBoundingClientRect(); if (!b.width) return;
  el.animate([{ transformOrigin: "0 0", transform: `translate(${f.at.left - b.left}px,${f.at.top - b.top}px) scale(${f.at.width / b.width})` }, { transformOrigin: "0 0", transform: "none" }], { duration: 650, easing: "cubic-bezier(.3,.1,.2,1)" });
}
function dragStrip(el) { // press and drag a row (the records, the photos) sideways
  let x0 = 0, s0 = 0, moved = false, down = false;
  el.addEventListener("pointerdown", e => { if (e.pointerType !== "mouse") return; down = true; moved = false; x0 = e.clientX; s0 = el.scrollLeft; });
  el.addEventListener("pointermove", e => { if (!down) return; const dx = e.clientX - x0; if (!moved && Math.abs(dx) > 4) { moved = true; el.classList.add("dragging"); el.setPointerCapture(e.pointerId); } if (moved) el.scrollLeft = s0 - dx; });
  const up = () => { down = false; setTimeout(() => el.classList.remove("dragging"), 0); };
  el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
  el.addEventListener("click", e => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
}
