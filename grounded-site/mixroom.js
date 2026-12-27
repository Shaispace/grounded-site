/* Grounded: a session or a mix with the page to itself, laid out like home and the members' room: the circle, the rug with whoever else
   has it open, its film or picture, and the whole tracklist with the song that's on now marked. Reached with the arrows in the playbar or on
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
const inSongs = (m, l) => `<ol class="in-tl">${l.map((x, k) => `<li data-k="${k}">${x.t != null && (m.set || m.key) ? `<button data-inat="${x.t}"><span class="ts">${hms(x.t)}</span>` : `<span class="in-row"><span class="ts">${x.t != null ? hms(x.t) : ""}</span>`}<span>${esc(x.a)}, <span class="song">${esc(x.s)}</span></span>${x.t != null && (m.set || m.key) ? "</button>" : "</span>"}</li>`).join("")}</ol>`;
function inListHTML(m) {
  const l = inTracks(m); if (l && l.length) return `<span class="cap">tracklist</span>${inSongs(m, l)}`;
  const has = m.set ? tracksFor(m.set) : m.count;
  return has ? `<button class="btn" ${m.set ? `data-tracklist="${SETS.indexOf(m.set)}"` : `data-mixtl="${esc(m.id)}"`}>tracklist</button>` : "";
}
const inSay = m => inGoing(m) ? `<span class="bigpause">${PAUSEICON}</span>` : BIGPLAY;
views.in = arg => {
  const m = IN = inItem(arg), i = m && m.set ? SETS.indexOf(m.set) : -1;
  if (!m) return { where: "sessions", html: `<section class="page"><p class="empty">${MIXES.length ? "This one isn't here any more." : "(opening it)"}</p><p><a class="btn" href="#sets">see all sessions</a></p></section>` };
  const name = m.set ? m.set.artist : rowName(m), pic = m.set ? thumb(m.set.id) : m.picture, pos = inPos(m), film = m.set && !m.set.sound;
  const about = m.set ? m.set.sounds : (m.genres || []).slice(0, 3).join(", ") || m.kind; day = !m.set && titleDay(m.title) || m.date; // the night itself, where its title says; otherwise the day it was shared
  inOwn = inOn(m); nowTrack(m, 0);
  return { where: name, html: `<section class="page room mix-room">
<div class="left">
<div class="lab"><span class="cap mute">${esc(mixLine(m))}${day ? " \u00b7 " + esc(fmtDate(day)) : ""}</span><span class="v name">${m.set ? personLink(name) : esc(name)}</span></div>
<div class="lab"><span class="cap">${esc(about)}</span><span class="line"><span id="inPos">${hms(pos)}</span><i></i><span>${hms(m.secs)}</span></span><input class="in-seek" id="inSeek" type="range" min="0" max="${Math.floor(m.secs || 1)}" step="1" value="${Math.floor(pos)}" aria-label="Where you are in it" hidden><span class="v mtrack" id="inTrack"></span></div>
${pic || m.set ? `<figure class="room-film${pic ? "" : " nopic"}">${pic ? `<div class="filmbox"><button class="stillbtn" data-inplay aria-label="Play or pause ${esc(name)}"><img class="still"${m.set ? ` data-slot="${m.set.id}"` : ""} src="${esc(pic)}" alt="${esc(name)}"></button>${film ? BIGGER(i, "the film") : ""}</div>` : ""}
<div class="acts quiet">${m.set ? `<a href="${setHref(i)}">the session</a><button data-share="${i}">share</button>` : ""}</div></figure>` : ""}
</div>
<div class="right">
<button class="ring" id="inRing" data-inplay>${ringSVG().replace('id="arc"', 'id="inArc"')}<span class="say" id="inSay"></span></button>
<div class="rug-wrap"><div class="rug" role="img" aria-label="Whoever else has this open">${rugSVG}<div id="rugStones">${stonesHTML()}</div></div></div>
</div>
<div class="in-list"><div id="inList">${inListHTML(m)}</div><div class="macts">${saveButtons(keyOf(m))}</div></div>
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
function paintIn() { // once a second, and straight after a press
  const is = MIXNOW ? MIXNOW.mix.id + MIXNOW.paused : playing && current ? current.set.id + (player && player.getPlayerState ? player.getPlayerState() === 1 : "") : "";
  if (is !== rowsWere) { rowsWere = is; markMix(); } // the row that's playing says so, and shows its arrows, films included
  const o = ownNow(), full = $("#barFull"), show = !!o || !!MIXNOW && (MIXNOW.room || MIXNOW.via === "room") || playing;
  const to = o ? "#in-" + o.key : (MIXNOW && MIXNOW.room) || (current && current.mroom) ? "#members" : "#room";
  if (full.getAttribute("href") !== to) full.setAttribute("href", to);
  full.hidden = !show || (MIXNOW && MIXNOW.mix.tryAt !== undefined) || (location.hash || "#room") === to;
  paintSong();
  if (route !== "in" || !IN) return;
  if (inOwn && o && o.crate && o.key !== inKey(IN)) { inOwn = false; history.replaceState(null, "", "#in-" + o.key); go(); return; } // a crate moved on to the next one, and the page goes with it
  const m = IN, on = inOwn = inOn(m), pos = inPos(m), going = inGoing(m), say = $("#inSay"), v = going ? "on" : "off"; if (!say) return;
  if (say.dataset.v !== v) { say.dataset.v = v; say.innerHTML = inSay(m); $("#inRing").setAttribute("aria-label", (going ? "Pause " : "Play ") + (m.set ? m.set.artist : rowName(m))); $("#inRing").classList.toggle("resting", !going); }
  $("#inArc").setAttribute("stroke-dasharray", (1376 * Math.min(1, pos / (m.secs || 1))).toFixed(1) + " 1376");
  const line = $("#inSeek"); line.hidden = !on;
  if (!inHeld) { $("#inPos").textContent = hms(pos); line.value = Math.floor(pos); line.style.setProperty("--at", (pos / (m.secs || 1) * 100).toFixed(2) + "%"); }
  const l = inTracks(m), box = $("#inList"); if (l && l.length && !box.querySelector(".in-tl")) box.innerHTML = inListHTML(m);
  const song = on ? nowTrack(m, pos) : "", tr = $("#inTrack"); if (tr.textContent !== nowLine(song)) tr.textContent = nowLine(song);
  let k = -1; if (on && l) l.forEach((x, j) => { if (x.t != null && x.t <= pos + 5) k = j; });
  const ol = box.querySelector(".in-tl"); if (!ol || +(ol.dataset.k || -1) === k) return;
  ol.dataset.k = k; ol.querySelectorAll("[aria-current]").forEach(x => x.removeAttribute("aria-current"));
  const li = ol.children[k]; if (li) { li.setAttribute("aria-current", "true"); if (ol.scrollHeight > ol.clientHeight + 4) ol.scrollTo({ top: li.offsetTop - ol.clientHeight / 3, behavior: "smooth" }); } // only the list moves, never the page
}
$("#barBtn").insertAdjacentHTML("beforebegin", `<a class="bar-full" id="barFull" href="#room" aria-label="Open full screen" title="open full screen" hidden>${FULLICON}</a>`);
document.addEventListener("click", e => {
  const full = e.target.closest("[data-full]");
  if (full) { e.preventDefault(); const m = itemById(full.dataset.full); if (!m) return; if (!inOn(m)) inPlay(m, undefined, full.dataset.crate); location.hash = inHref(m); return; }
  if (!IN || route !== "in") return;
  const at = e.target.closest("[data-inat]");
  if (at) { e.preventDefault(); inPlay(IN, +at.dataset.inat); paintIn(); return; }
  if (e.target.closest("[data-inplay]")) { e.preventDefault(); inPlay(IN); setTimeout(paintIn, 60); }
});
document.addEventListener("input", e => { if (e.target.id !== "inSeek") return; inHeld = true; $("#inPos").textContent = hms(+e.target.value); e.target.style.setProperty("--at", (e.target.value / e.target.max * 100).toFixed(2) + "%"); });
document.addEventListener("change", e => { if (e.target.id !== "inSeek") return; inHeld = false; seekTo(+e.target.value); });
