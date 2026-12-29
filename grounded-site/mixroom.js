/* Grounded: a session or a mix with the page to itself, laid out like home and the members' room: the circle, the rug with whoever else
   has it open, its film or picture, and the same quiet words under it as everywhere else; the tracklist opens over the page with the song that's on now marked. Reached with the arrows in the playbar or on
   the sessions list, at #in-058 or #in-<mix>. The rooms play the same moment for everyone; this one is yours, so the circle plays and pauses it.
   Loaded after pages.js. */
const inKey = m => m.set ? setKey(m.set) : m.id;
const inHref = m => "#in-" + inKey(m);
const inItem = arg => { const s = SETS.find(x => setKey(x) === arg); return s ? setItem(s) : mixById(arg) || null; };
let IN = null, inOwn = false, inHeld = false, rowsWere = ""; // IN: what this page is about; inOwn: it was playing a moment ago; inHeld: a finger is on the line
/* what someone chose for themselves, wherever it's playing from; nothing while one of the rooms is on */
function ownNow() {
  if (MIXNOW) return MIXNOW.room || MIXNOW.via === "room" || MIXNOW.mix.tryAt !== undefined ? null : { key: MIXNOW.mix.set ? inKey(MIXNOW.mix) : MIXNOW.mix.id, crate: /^crate:/.test(MIXNOW.via || "") };
  return playing && current && !current.room && !current.mroom ? { key: setKey(current.set), crate: !!current.crate } : null;
}
const inOn = m => { const o = ownNow(); return !!o && o.key === inKey(m); };
const inGoing = m => inOn(m) && (MIXNOW ? !MIXNOW.paused : !(player && player.getPlayerState) || [1, 3].includes(player.getPlayerState()));
const inLeft = m => { const p = m.set ? MINE.pos[m.set.id] : 0; return p > 60 && p < m.secs - 60 ? p : 0; }; // where you left it, on this device
const inPos = m => !inOn(m) ? inLeft(m) : MIXNOW ? MIXNOW.pos || 0 : player && player.getCurrentTime ? player.getCurrentTime() || 0 : 0;
function inPlay(m, at, crate) { // play it, or pause it if it's already on. at: from this second
  if (inOn(m)) {
    if (at !== undefined) { if (MIXNOW) { MIXNOW.pos = at; HEARD = []; if (mixWidget) mixWidget.seek(at); } else if (player && player.seekTo) player.seekTo(at, true); }
    else if (MIXNOW) { if (mixWidget) mixWidget.togglePlay(); } else togglePause();
    return;
  }
  const from = at === undefined ? inLeft(m) : at;
  if (m.set) { if (!start(m.set, from, false, crate || null, false)) open(yt(m.set.id, from), "_blank", "noopener"); }
  else if (m.key) playMix(m, from, false, crate ? "crate:" + crate : "");
  else if (!m.here) open(m.url, "_blank", "noopener");
  else GIFT.offer(() => openPop("for members", `<p>${esc(m.title)} is for members. Sign in with Patreon if you're one already.</p>`, true), true);
}
/* its songs, for members: a mix brings its own, a session's are fetched once (nowTrack does that) */
const inTracks = m => (m.set ? ME.member && ME.tracklists && SETTL.get(m.set.id) : m.tracks) || null;
const inListBtn = m => !(m.set ? tracksFor(m.set) : m.count) ? "" : `<button ${m.set ? `data-tracklist="${SETS.indexOf(m.set)}"` : `data-mixtl="${esc(m.id)}"`}>tracklist</button>`;
const inSay = m => inGoing(m) ? `<span class="bigpause">${PAUSEICON}</span>` : BIGPLAY;
views.in = arg => {
  const m = IN = inItem(arg), i = m && m.set ? SETS.indexOf(m.set) : -1;
  if (!m) return { where: "sessions", html: `<section class="page"><p class="empty">${MIXES.length ? "This one isn't here any more." : "(opening it)"}</p><p><a class="btn" href="#sets">see all sessions</a></p></section>` };
  const name = m.set ? m.set.artist : rowName(m), pic = m.set ? thumb(m.set.id) : m.picture, pos = inPos(m), film = m.set && !m.set.sound;
  const about = m.set ? m.set.sounds : (m.genres || []).slice(0, 3).join(", ") || m.kind; day = !m.set && titleDay(m.title) || m.date; // the night itself, where its title says; otherwise the day it was shared
  inOwn = inOn(m); nowTrack(m, 0);
  return { where: "", html: `<section class="page room home mix-room">
<div class="mhead">${$("#brand").innerHTML}</div>
<div class="left">
<div class="lab"><span class="cap mute">${esc(m.set || !m.kind ? "session" : m.kind)}</span><span class="v name">${m.set ? personLink(name) : esc(name)}</span><span class="num">${esc([mixLine(m) === m.kind ? "" : mixLine(m), day ? fmtDate(day) : ""].filter(Boolean).join(" \u00b7 "))}</span></div>
<div class="lab"><span class="cap" id="inSounds">${esc(about)}</span><span class="line"><span id="inPos">${hms(pos)}</span><i></i><span>${hms(m.secs)}</span></span><input class="in-seek" id="inSeek" type="range" min="0" max="${Math.floor(m.secs || 1)}" step="1" value="${Math.floor(pos)}" aria-label="Where you are in it" hidden><span class="v mtrack" id="inTrack"></span></div>
<figure class="room-film${pic ? "" : " nopic"}">${pic ? `<div class="filmbox"><button class="stillbtn" data-inplay aria-label="Play or pause ${esc(name)}"><img class="still"${m.set ? ` data-slot="${m.set.id}"` : ""} src="${esc(pic)}" alt="${esc(name)}"></button>${film ? BIGGER(i, "the film") : ""}</div>` : ""}
<div class="acts quiet">${m.set ? `<a href="${setHref(i)}">the session</a>${inListBtn(m)}<button data-share="${i}">share</button>` : inListBtn(m)}</div></figure>
</div>
<div class="right">
<button class="ring" id="inRing" data-inplay>${ringSVG().replace('id="arc"', 'id="inArc"')}<span class="say" id="inSay"></span></button>
<div class="rug-wrap"><div class="rug" role="img" aria-label="Whoever else has this open">${rugSVG}<div id="rugStones"></div></div></div>
<p class="pebble-say" id="pebbleSay" aria-live="polite">${pebbleSay()}</p>
</div>
<div class="lab later">${clockHTML()}<div class="in-keep">${saveButtons(keyOf(m))}</div></div>
</section>` };
};
/* on a session's own page: while that session is playing, chosen or in one of the rooms, the song that's on now leads its details */
function paintSong() {
  const facts = $(".setp .sp-facts"); if (!facts) return;
  const set = MIXNOW ? MIXNOW.mix.set : playing && current ? current.set : null, here = !!set && set.id === $(".setp .still").dataset.slot;
  const pos = !here ? 0 : MIXNOW ? MIXNOW.pos || 0 : player && player.getCurrentTime ? player.getCurrentTime() || 0 : 0;
  const song = here ? nowTrack({ set }, pos) : ""; let dd = $("#spTrack");
  if (!song) { if (dd) { dd.previousElementSibling.remove(); dd.remove(); } return; }
  if (!dd) { facts.insertAdjacentHTML("afterbegin", '<dt class="cap">now playing</dt><dd id="spTrack"></dd>'); dd = $("#spTrack"); }
  if (dd.textContent !== song) dd.textContent = song;
}
/* away from what you chose, a small arrow takes you back to its full page: beside the small player on a computer, at the start of the playbar on a phone, where nothing floats over the page */
const BACKICON = `<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="M8 4.2C6.2 5.7 4.6 7.2 3 9C4.7 10.4 6.4 12 7.9 13.8M3.3 9C7.5 8.8 11.4 8.6 14 9.4C16.8 10.3 17.5 12.8 16.6 15.8" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
function paintBack(o, full) {
  const a = $("#backTo"), set = o && SETS.find(x => setKey(x) === o.key), say = "Back to the " + (set || !o ? "session" : "mix");
  const show = !!o && !full.hidden && !(set && location.hash === setHref(SETS.indexOf(set))), bar = show && phone.matches; // its own page is the session already
  if (full.classList.contains("back") !== bar) { full.classList.toggle("back", bar); full.innerHTML = bar ? BACKICON : FULLICON; }
  const word = bar ? say : "Open full screen"; if (full.title !== word) { full.title = word; full.setAttribute("aria-label", word); }
  a.hidden = !show || bar; if (a.hidden) return;
  if (a.title !== say) { a.title = say; a.setAttribute("aria-label", say); }
  if (a.getAttribute("href") !== "#in-" + o.key) a.setAttribute("href", "#in-" + o.key);
  const dock = $("#mixdock"), home = MIXNOW && route !== "in" ? dock : document.body; // on another full-screen page the small player is put away, so the arrow stands alone in the corner
  if (a.parentNode !== home) home.appendChild(a);
  a.classList.toggle("by-film", !MIXNOW && screen.classList.contains("away"));
  if (home === dock) a.classList.toggle("after", dock.getBoundingClientRect().left < 60); // dragged to the left edge, the arrow goes on its other side
}
function paintIn() { // once a second, and straight after a press
  const is = MIXNOW ? MIXNOW.mix.id + MIXNOW.paused : playing && current ? current.set.id + (player && player.getPlayerState ? player.getPlayerState() === 1 : "") : "";
  if (is !== rowsWere) { rowsWere = is; markMix(); } // the row that's playing says so, and shows its arrows, films included
  const o = ownNow(), full = $("#barFull"), show = !!o || !!MIXNOW && (MIXNOW.room || MIXNOW.via === "room") || playing;
  const to = o ? "#in-" + o.key : (MIXNOW && MIXNOW.room) || (current && current.mroom) ? "#members" : "#room";
  if (full.getAttribute("href") !== to) full.setAttribute("href", to);
  full.hidden = !show || (MIXNOW && MIXNOW.mix.tryAt !== undefined) || (location.hash || "#room") === to;
  paintBack(o, full);
  paintSong();
  if (route !== "in" || !IN) return;
  if (inOwn && o && o.crate && o.key !== inKey(IN)) { inOwn = false; history.replaceState(null, "", "#in-" + o.key); go(); return; } // a crate moved on to the next one, and the page goes with it
  const pt = $("#ptime"), pn = peckham(); if (pt && pt.textContent !== pn) pt.textContent = pn;
  const m = IN, on = inOwn = inOn(m), pos = inPos(m), going = inGoing(m), say = $("#inSay"), v = going ? "on" : "off"; if (!say) return;
  if (say.dataset.v !== v) { say.dataset.v = v; say.innerHTML = inSay(m); $("#inRing").setAttribute("aria-label", (going ? "Pause " : "Play ") + (m.set ? m.set.artist : rowName(m))); $("#inRing").classList.toggle("resting", !going); }
  $("#inArc").setAttribute("stroke-dasharray", (1376 * Math.min(1, pos / (m.secs || 1))).toFixed(1) + " 1376");
  const line = $("#inSeek"); line.hidden = !on;
  if (!inHeld) { $("#inPos").textContent = hms(pos); line.value = Math.floor(pos); line.style.setProperty("--at", (pos / (m.secs || 1) * 100).toFixed(2) + "%"); }
  const song = !on ? "" : m.set ? trackHTML({ set: m.set, off: pos }) : esc(nowLine(nowTrack(m, pos))), tr = $("#inTrack"); if ((tr.said || "") !== song) tr.innerHTML = tr.said = song;
  markSong();
}
function markSong() { // in the opened tracklist, the song that's on now; it only scrolls when the song changes
  const ol = route === "in" && IN && !$("#pop").hidden && $("#popBody .tl"), l = ol && inTracks(IN); if (!l || ol.children.length !== l.length) return;
  let k = -1; if (inOn(IN)) l.forEach((x, j) => { if (x.t != null && x.t <= inPos(IN) + 5) k = j; });
  const first = ol.dataset.k === undefined; if (!first && +ol.dataset.k === k) return;
  ol.dataset.k = k; ol.querySelectorAll("[aria-current]").forEach(x => x.removeAttribute("aria-current"));
  const li = ol.children[k]; if (!li) return;
  li.setAttribute("aria-current", "true");
  ol.scrollTo({ top: ol.scrollTop + li.getBoundingClientRect().top - ol.getBoundingClientRect().top - ol.clientHeight / 3, behavior: first ? "auto" : "smooth" });
}
new MutationObserver(markSong).observe($("#popBody"), { childList: true });
$("#barBtn").insertAdjacentHTML("beforebegin", `<a class="bar-full" id="barFull" href="#room" aria-label="Open full screen" title="open full screen" hidden>${FULLICON}</a>`);
document.body.insertAdjacentHTML("beforeend", `<a class="backto" id="backTo" href="#sets" hidden>${BACKICON}</a>`);
document.addEventListener("click", e => {
  const full = e.target.closest("[data-full]");
  if (full) { e.preventDefault(); const m = itemById(full.dataset.full); if (!m) return; if (!inOn(m)) inPlay(m, undefined, full.dataset.crate); location.hash = inHref(m); return; }
  if (!IN || route !== "in") return;
  if (e.target.closest("[data-inplay]")) { e.preventDefault(); inPlay(IN); setTimeout(paintIn, 60); }
});
document.addEventListener("click", e => { // a time in the opened tracklist moves what's on here, so a crate keeps its place. Ahead of the page's own listener, which would start it afresh
  const at = route === "in" && IN && e.target.closest("#popBody .tl button.ts"); if (!at) return;
  e.preventDefault(); e.stopPropagation(); closePop(); inPlay(IN, +(at.dataset.at || at.dataset.mixat || 0)); paintIn();
}, true);
document.addEventListener("input", e => { if (e.target.id !== "inSeek") return; inHeld = true; $("#inPos").textContent = hms(+e.target.value); e.target.style.setProperty("--at", (e.target.value / e.target.max * 100).toFixed(2) + "%"); });
document.addEventListener("change", e => { if (e.target.id !== "inSeek") return; inHeld = false; seekTo(+e.target.value); });
