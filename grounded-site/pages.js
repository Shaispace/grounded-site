/* Grounded, 5 of 8: every page, and moving between them. */
/* ---------- pages ---------- */
const clock = t => new Date(t).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }); // the listener's own time
function upNext(r, n = 4) { // the next few sets and when they start, in the listener's own time
  return slotsAfter(r.at, n).map(x => ({ i: SETS.indexOf(x.set), set: x.set, at: clock(x.at) })); // (in the quiet, r is the set about to start)
}
const todayCaps = () => new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }).toUpperCase().replace(/^(\d+) (\w+) (\d+)$/, "$2 $1, $3");
const ringSVG = () => `<svg viewBox="0 0 440 440" aria-hidden="true"><g class="turn"><circle cx="220" cy="220" r="219" fill="none" stroke="#141210" stroke-width="1.2"/></g><circle id="sunDot" cx="220" cy="1" r="5" fill="#D9581F"/><circle id="calmArc" cx="220" cy="220" r="206" fill="none" stroke="#141210" stroke-width=".8" stroke-dasharray="0 1295" transform="rotate(-90 220 220)" opacity=".55"/><circle id="arc" cx="220" cy="220" r="219" fill="none" stroke="#141210" stroke-width="3" stroke-dasharray="0 1376" transform="rotate(-90 220 220)"/></svg>`;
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
  sets() { // one list: every film and, for members, every mix
    const all = mixShown(), total = allItems().length;
    const kinds = ME.member && MIXES.length ? [...new Set(["all", "grounded session", "listening session", "guest mix", ...MIXES.map(m => m.kind)])] : [];
    const name = k => k === "all" ? "all" : k.replace(/mix$/, "mixe") + "s";
    return { where: "sessions (" + total + ")", html: `<section class="page sessions">
<label class="find big"><span class="cap">look for</span><input id="mfind" type="search" placeholder="${phone.matches ? "an artist, a track\u2026" : "an artist, a track, a genre, a sound\u2026"}" autocomplete="off"></label>
<div class="filters${bySound || mixSound ? " by" : ""}">
${kinds.length ? `<div class="kinds">${kinds.map(k => `<button data-mixkind="${esc(k)}"${k === mixKind ? " aria-current=true" : ""}>${esc(name(k))}</button>`).join("")}<button class="by-open" data-bysound>by sound</button></div>` : ""}
<div class="sounds${kinds.length ? " tucks" : ""}"><span class="mute">by sound</span>${SOUNDS.map(x => `<button data-mixsound="${x.slug}"${x.slug === mixSound ? " aria-current=true" : ""}>${esc(x.name)}</button>`).join("")}</div>
</div>
<p class="mute foot-note" id="mixSay" aria-live="polite"></p>
<div class="mixes" id="mixList">${all.slice(0, mixLimit).map(m => mixRow(m)).join("") || `<p class="empty">nothing here yet</p>`}</div>
<p class="mixmore" id="mixMore">${mixMoreHTML(all.length)}</p>
${!ME.member && restLine() ? `<p class="rest"><span id="mixRest">${restLine()}</span> <button class="btn" data-whatmixes>what's this</button></p>` : ""}
</section>` };
  },
  members() { // the members' room: the home page's twin, in a rose light: the circle and what's playing. The list lives under sessions
    const r = mixRoomAt(Date.now()), inRoom = inMroom();
    const now = MIXNOW && MIXNOW.room ? MIXNOW.mix : r && r.mix, full = now && (mixById(now.id) || now), off = mroomPos(r);
    const pic = now && (now.set ? thumb(now.set.id) : full.picture); // a set's own still, or the picture in the Patreon post; never Mixcloud's
    const first = ME.member && ME.name ? esc(String(ME.name).trim().split(/\s+/)[0]) : "";
    const about = now && (now.set ? now.set.sounds : (full.genres || []).slice(0, 3).join(", "));
    const total = SETS.length + MIXES.length;
    return { where: "members", html: `<section class="page room members-room">
${now ? `<div class="left">
<div class="lab"><span class="cap">${ME.member ? "welcome back" + (first ? ", " + first : "") : "the members' room"} \u00b7 listening with</span><span class="v name">${esc(roomName(now))}</span></div>
<div class="lab in"><span class="cap">${esc(about || now.kind)}</span><span class="line"><span id="mPos">${hms(off)}</span><i></i><span>${hms(now.secs)}</span></span><span class="v mtrack" id="mTrack">${esc(nowLine(nowTrack(now, off)))}</span></div>
${pic ? `<figure class="room-film"><button class="stillbtn" data-mixroom aria-label="Listen in to the members' room"><img class="still"${now.set ? ` data-slot="${now.set.id}"` : ""} src="${esc(pic)}" alt="${esc(now.title)}"></button><figcaption class="cap-note">(now) ${esc(now.title)}</figcaption></figure>` : `<p class="cap-note in">(now) ${esc(now.title)}</p>`}
<div class="lab later in"><span class="cap">later in the members' room</span>${mixSlotsAfter(r ? r.at : Date.now(), 3).map(x => `<span class="v"><span class="t">${clock(x.at)}</span>${esc(roomName(x.mix))}</span>`).join("")}</div>
</div>
<div class="right">
<a class="ring${inRoom ? "" : " resting"}" id="mring" href="#members" data-mixroom aria-label="Listen in to the members' room">${ringSVG().replace('id="arc"', 'id="marc"')}<span class="say" id="msay">${inRoom ? "listening" : BIGPLAY}</span></a>
<div class="words"><p>Every session and mix we've recorded, playing day and night${ME.member ? ". Every member here hears the same thing." : ", for the people who keep Shai going."}</p>
<p class="acts">${ME.member ? `<a class="btn" href="#sets">look through all ${total}</a><button class="btn quiet" data-signout>sign out</button>` : `<button class="btn" data-signin>sign in with patreon</button><a class="btn" href="https://www.patreon.com/cw/ShaiSpace1" data-window>become a member</a>`}</p></div>
</div>` : `<div class="left"><p class="empty">${LIVE ? "(the members' room opens as soon as the first mixes are in)" : "(the members' room opens once the site is connected to Patreon)"}</p></div>`}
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
<figure class="sp-pic"><button class="stillbtn" data-play="${i}" aria-label="Play ${esc(s.artist)}'s session here"><img class="still" data-slot="${s.id}" src="${thumb(s.id)}" alt="${esc(s.artist)} at the decks for Grounded"><span class="playring">${PLAYICON()}</span></button><figcaption class="cap-note">(${esc(s.n)}) filmed at Shai Space <button class="wide-only" data-theatre="${i}">(watch the film)</button></figcaption></figure>
<dl class="sp-facts">
<dt class="cap">sounds</dt><dd>${esc(s.sounds.toLowerCase())}${s.mood ? `<span class="mute">, ${esc(s.mood.toLowerCase())}</span>` : ""}</dd>
${genres.length ? `<dt class="cap">tags</dt><dd class="tags">${genres.map(g => `<a href="#look-${encodeURIComponent(g)}">${esc(g)}</a>`).join("")}</dd>` : ""}
<dt class="cap">length</dt><dd>${length(s.secs)}</dd>
${tl && tl.count ? `<dt class="cap">tracks</dt><dd>${tl.count < 60 ? word(tl.count) : tl.count}</dd>` : ""}
<dt class="cap">filmed</dt><dd>Shai Space, Peckham</dd>
</dl>
<div class="sp-acts"><a href="${yt(s.id)}" target="_blank" rel="noopener" data-play="${i}">(listen in)</a>${resume ? `<a href="${yt(s.id, resume)}" data-play="${i}" data-at="${resume}">(carry on from ${hms(resume)})</a>` : ""}${saveButtons(s.id)}<button data-share="${i}">(share)</button>${tracklistHTML(s, i)}</div>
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
${mixes.length ? `<div class="mixes">${mixes.map(m => mixRow(m)).join("")}</div>` : ""}</div>` : ""}
${heard.length ? `<div class="pp-heard"><span class="cap">their music in other sets</span>${heard.map(x => `<a href="${setHref(SETS.indexOf(x))}" data-card="set:${SETS.indexOf(x)}">(${esc(x.n)}) ${esc(x.artist)}</a>`).join("")}</div>` : ""}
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
  if (!stay) { crateOpen = ""; openRow = ""; }
  const keep = /^shelf/.test(h) && route === "shelf" && $("#strip") ? $("#strip").scrollLeft : null;
  if (h === "notes") { location.replace("#room"); return; } // the notebook rests for now; its page comes back later
  const lk = h.match(/^(sound|look)-(.+)$/); // a sound or a word to look for opens the sessions page with it already chosen
  if (lk) { let a = lk[2]; try { a = decodeURIComponent(a); } catch (_) {} mixKind = "all"; mixLimit = 20; mixSound = lk[1] === "sound" ? a : ""; mixQ = lk[1] === "look" ? a : ""; history.replaceState(null, "", "#sets"); go(stay); return; }
  const gk = h.match(/^grounded-(.+)$/), gi = gk ? SETS.findIndex(s => setKey(s) === gk[1].toLowerCase()) : -1;
  if (gk && T0 && gi >= 0) { MINE.pos[SETS[gi].id] = T0; saveMine(); } // someone shared this moment: "carry on from" starts there
  if (T0 && SETS.length) { T0 = 0; history.replaceState(null, "", location.pathname + location.hash); }
  const m = gk ? [h, "set", String(gi)] : h.match(/^(set|person|shelf|crate)-(.+)$/) || (/^sets-/.test(h) ? [h, "sets", null] : null);
  const name = m ? m[1] : h, arg = m ? m[2] : null;
  const v = (views[name] || views.room)(arg);
  route = views[name] ? name : "room";
  $("#view").innerHTML = v.html;
  $("#where").textContent = v.where;
  document.querySelectorAll(".nav a").forEach(a => a.toggleAttribute("aria-current", a.getAttribute("href") === "#" + (route === "set" ? "sets" : route === "shelf" ? "shelf" : route === "person" ? "people" : route)));
  document.querySelectorAll(".nav a[aria-current]").forEach(a => a.setAttribute("aria-current", "page"));
  clearTimeout(cardTimer); card.classList.remove("on");
  $("#back").hidden = route === "room";
  if (route === "room") paintRug();
  const mfind = $("#mfind"); if (mfind) { mfind.addEventListener("input", () => findMixes(mfind.value)); if (mixQ) { mfind.value = mixQ; findMixes(mixQ); } } // a search survives the page redrawing
  if (keep !== null) { $("#strip").scrollLeft = keep; } else scrollTo(0, stay ? y : 0);
  const strip = $("#strip"); if (strip) dragStrip(strip);
  if (route === "notes") loadNotes();
  if (route === "notes-admin") adminNotes();
  if (route === "stats") openStats();
  if (!stay) note("view", { p: route === "notes-admin" ? "notes" : route });
  if ((route === "members") !== document.documentElement.classList.contains("in-members")) { // walking into or out of the members' room: the light changes over a second, not a minute
    const h = document.documentElement; h.classList.add("swap"); h.classList.toggle("in-members", route === "members"); setTimeout(() => h.classList.remove("swap"), 1600);
  }
  document.documentElement.classList.toggle("on-about", route === "about");
  moreOpen(["on", "shelf", "kept", "about", "circle"].includes(route));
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
