/* Grounded, 7 of 8: saved sessions and crates. They belong to a member and live with their membership (netlify/functions/saved.mjs), so
   they're there on every device. A crate can be sent to anyone: its link opens #crate-<link>, films play in full, and
   members' mixes play a minute from the middle for anyone who isn't a member. */
let SAVED = { kept: [], crates: [] };
const CRATES = new Map(); // shared crates opened on this visit: link -> crate, or null when it has been put away
const TRIED = new Set(); // mixes whose minute has been heard
let openCrate = null, crateOpen = "", renaming = "", sending = "";
const crateById = id => SAVED.crates.find(c => c.id === id);
const TWENTY = n => n < 20 ? word(n) : String(n);
const hrs = s => { const m = Math.round(s / 60), h = Math.floor(m / 60); return h ? h + (h === 1 ? " hr " : " hrs ") + (m % 60 || "") : m + " min"; };
const sessionsIn = n => TWENTY(n) + (n === 1 ? " session" : " sessions");

let saving = Promise.resolve();
function saveOp(b) { // one change at a time, in the order they were made
  const run = saving.then(async () => {
    const r = await fetch("/.netlify/functions/saved", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b) });
    if (r.status === 401) { ME = { member: false }; openPop("for members", `<p>You've been signed out. Sign in again and everything you've saved will be here.</p>`, true); throw new Error("signed out"); }
    const d = await r.json(); if (!r.ok) throw new Error(d.error || "not saved");
    SAVED = d; return d;
  });
  saving = run.catch(() => {});
  return run;
}
const change = b => saveOp(b).then(() => { go(true); return true; }, e => { if (e.message !== "signed out") openPop("not saved", `<p>That didn't save. Try again in a moment.</p>`, false); return false; });
async function loadSaved() {
  if (!ME.member) { SAVED = { kept: [], crates: [] }; return; }
  try {
    SAVED = await getJSON("/.netlify/functions/saved");
    if (MINE.kept.length || MINE.crates.length) { // kept on this device before saving moved to the membership: bring it across, once
      await saveOp({ op: "import", kept: MINE.kept, crates: MINE.crates });
      MINE.kept = []; MINE.crates = []; saveMine();
    }
  } catch (_) {}
}

/* ---------- the buttons on a session's row and page ---------- */
function saveButtons(id) {
  if (!ME.member) return ""; // saving is for members, and only they see it
  const list = SAVED.crates.map(c => `<button data-into="${esc(c.id)}" data-item="${esc(id)}" aria-pressed="${c.ids.includes(id)}">${c.ids.includes(id) ? '<i class="dot"></i>' : ""}${esc(c.name)}</button>`).join("");
  return `<button class="btn" data-keep="${esc(id)}" aria-pressed="${SAVED.kept.includes(id)}">${SAVED.kept.includes(id) ? "saved" : "save"}</button>`
    + `<details class="crates"${crateOpen === id ? " open" : ""}><summary class="btn">add to a crate</summary><div class="crate-list">${list}<form data-newcrate="${esc(id)}"><input name="name" placeholder="a new crate" aria-label="A new crate" maxlength="40" autocomplete="off"><button class="btn">make</button></form></div></details>`;
}

/* ---------- "your saved", on the members page ---------- */
/* a title and an arrow, like today's programme. It opens to the last three they saved, and the way to the rest. One of the two is open at a time */
let SVOPEN = false;
function savedFold() {
  if (!ME.member) return "";
  const all = SAVED.kept.map(itemById).filter(Boolean), n = all.length, crates = SAVED.crates.length;
  const rest = n > 3 ? `see all ${TWENTY(n)}${crates ? ", and your crates" : ""}` : crates ? "see your crates" : n ? "see what you've saved" : "";
  return `<button class="cap prog sv" id="svBtn" aria-expanded="${SVOPEN}" aria-controls="svList">your saved${PROGARROW}</button><div class="prog-list sv-list" id="svList">`
    + (all.slice(0, 3).map(m => `<a class="v" href="${inHref(m)}">${esc(m.set ? m.set.artist : rowName(m))}</a>`).join("") || `<span class="sv-say">Press \u201csave\u201d on any session<br>and it waits for you here.</span>`)
    + (rest ? `<a class="sv-say" href="#kept">${rest}</a>` : "") + `</div>`;
}
document.addEventListener("click", e => {
  const b = e.target.closest("#svBtn, .members-room #prog"); if (!b) return;
  const mine = b.id === "svBtn"; if (mine) SVOPEN = !SVOPEN; else if (PROG) SVOPEN = false; // PROG was turned over just before this, in pages.js
  if (mine && SVOPEN) PROG = false;
  const s = $("#svBtn"), p = $("#prog"); if (s) s.setAttribute("aria-expanded", SVOPEN); if (p) p.setAttribute("aria-expanded", PROG);
});

/* ---------- the saved page ---------- */
function carryOn() { // sessions you left partway, on this device
  const going = Object.keys(MINE.pos).map(id => SETS.find(s => s.id === id)).filter(s => s && MINE.pos[s.id] > 60 && MINE.pos[s.id] < s.secs - 60);
  return going.length ? `<section><span class="cap">carry on</span><div class="mixes">${going.slice(0, 6).map(s => `<div class="mix c"><button class="mplay pb" data-play="${SETS.indexOf(s)}" data-at="${MINE.pos[s.id]}" aria-label="Carry on with ${esc(s.artist)}">${PLAYICON()}</button><a class="mname" href="${setHref(SETS.indexOf(s))}"><span class="v">${esc(s.artist)}</span><span class="m"> \u00b7 grounded ${esc(s.n)}</span></a><span class="mlen">from ${hms(MINE.pos[s.id])}</span></div>`).join("")}</div></section>` : "";
}
function savedPage() {
  if (!ME.member) return { where: "saved", html: `<section class="page saved"><div class="lab"><span class="cap">saved</span><span class="v big">yours to come back to</span></div>
<div class="saved-in"><p>Members can save any session or mix, put them together in crates, and send a crate to someone with a note.${MINE.kept.length || MINE.crates.length ? " What you've already saved on this device is still here, and comes with you when you sign in." : ""}</p>
<p class="acts"><button class="btn" data-signin>sign in with patreon</button><a class="btn" href="#members" data-offer>become a member</a></p></div>${carryOn()}</section>` };
  if (openCrate === null && SAVED.crates.length) openCrate = SAVED.crates[0].id;
  const crates = SAVED.crates.map(c => {
    const items = c.ids.map(itemById).filter(Boolean), open = c.id === openCrate;
    return `<div class="crate${open ? " open" : ""}"><div class="crate-top"><button class="crate-name" data-opencrate="${esc(c.id)}" aria-expanded="${open}">${esc(c.name)}</button><span class="m">${items.length ? sessionsIn(items.length) + " \u00b7 " + hrs(items.reduce((a, m) => a + (m.secs || 0), 0)) : "empty for now"}</span></div>
${open ? `${renaming === c.id ? `<form class="rename" data-rename="${esc(c.id)}"><input name="name" value="${esc(c.name)}" maxlength="40" aria-label="The crate's name" autocomplete="off"><button class="btn">done</button></form>` : `<div class="acts">${items.length ? `<button class="btn" data-playcrate="${esc(c.id)}">play the crate</button><button class="btn" data-send="${esc(c.id)}">send it to someone</button>` : ""}<button class="btn" data-renaming="${esc(c.id)}">rename</button><button class="btn quiet" data-drop="${esc(c.id)}">remove</button></div>`}
<div class="mixes">${items.map(m => mixRow(m, c.id)).join("") || `<p class="empty">Open any session and press \u201cadd to a crate\u201d.</p>`}</div>` : ""}</div>`;
  }).join("");
  const kept = SAVED.kept.map(itemById).filter(Boolean);
  return { where: "saved", html: `<section class="page saved">
${carryOn()}
<section><span class="cap">your crates</span>${crates}
<form class="new-crate" data-newcrate=""><label class="cap" for="ncName">new crate</label><input id="ncName" name="name" placeholder="give it a name" maxlength="40" autocomplete="off"><button class="btn">make</button></form></section>
<section><span class="cap">saved</span><div class="mixes">${kept.map(m => mixRow(m)).join("") || `<p class="empty">Open any session and press \u201csave\u201d to find it here.</p>`}</div></section>
<p class="mute foot-note">Kept with your membership, so they're here on your phone too.</p>
</section>` };
}

/* ---------- sending a crate ---------- */
const crateLink = c => location.origin + "/c/" + c.link;
function sendCrate(c) {
  const first = String(ME.name || "").trim().split(/\s+/)[0];
  sending = c.id;
  openPop("send a crate", `<form id="sendForm" class="send"><p class="send-name">${esc(c.name)}</p>
<label class="cap" for="sendNote">a note, if you like</label><textarea id="sendNote" name="note" rows="3" maxlength="280">${esc(c.note || "")}</textarea>
${first ? `<fieldset><legend class="cap">who it's from</legend><label><input type="radio" name="who" value="me"${!c.shared || c.from ? " checked" : ""}>from ${esc(first)}</label><label><input type="radio" name="who" value=""${c.shared && !c.from ? " checked" : ""}>from a member at Shai</label></fieldset>` : ""}
<div class="acts"><button type="button" class="btn" data-copylink>copy the link</button>${navigator.share ? `<button type="button" class="btn" data-sendnow>send</button>` : ""}${c.shared ? `<button type="button" class="btn quiet" data-unshare>stop sharing</button>` : ""}</div>
<p class="send-say mute" id="sendSay" aria-live="polite">Anyone with the link can play it. Members' mixes play for a minute, then ask them in. If you change the crate, the link changes with it.</p></form>`, false);
  $("#sendNote").focus();
}
async function sendIt(how) {
  const c = crateById(sending), f = $("#sendForm"); if (!c || !f) return;
  const url = crateLink(c), say = t => { const p = $("#sendSay"); if (p) p.textContent = t; };
  const kept = saveOp({ op: "share", crate: c.id, note: f.note.value, named: !!(f.who && f.who.value) }); // the link is known already, so it can be copied while this saves
  kept.catch(() => {});
  let done = "";
  if (how === "send") { try { await navigator.share({ title: c.name, url }); done = "Sent."; } catch (e) { if (!e || e.name !== "AbortError") done = "The link: " + url; } }
  else { try { await navigator.clipboard.writeText(url); done = "Link copied."; } catch (_) { done = "The link: " + url; } }
  try { await kept; CRATES.delete(c.link); if (done) say(done); } catch (_) { say("That didn't save, so the link won't open yet. Try again in a moment."); }
}

/* ---------- a shared crate, as anyone sees it ---------- */
async function fetchCrate(link) {
  try { const r = await fetch("/.netlify/functions/saved?crate=" + encodeURIComponent(link)); if (r.ok) CRATES.set(link, await r.json()); else if (r.status === 404) CRATES.set(link, null); else throw 0; }
  catch (_) { CRATES.set(link, undefined); }
  if (location.hash === "#crate-" + link) go(true);
}
function cratePage(link) {
  const back = `<p class="acts"><a class="btn" href="#sets">see all sessions</a><a class="btn" href="#room">step into the room</a></p>`;
  if (!CRATES.has(link)) { fetchCrate(link); return { where: "a crate", html: `<section class="page"><p class="empty">opening the crate\u2026</p></section>` }; }
  const c = CRATES.get(link);
  if (c === undefined) { CRATES.delete(link); return { where: "a crate", html: `<section class="page"><p class="empty">The crate couldn't open just now. Try again in a moment.</p>${back}</section>` }; }
  if (!c) return { where: "a crate", html: `<section class="page"><div class="lab"><span class="cap">a crate</span><span class="v big">this one has been put away</span></div><div class="saved-in">${back}</div></section>` };
  const items = c.ids.map(id => sharedItem(c, id)).filter(Boolean), film = items.find(m => m.set);
  const row = m => { const i = m.set ? SETS.indexOf(m.set) : -1, on = m.set ? ytOn(m.set) : !!(MIXNOW && MIXNOW.mix.id === m.id && !MIXNOW.paused), name = m.set ? m.set.artist : rowName(m), id = keyOf(m), line = `<span class="v">${esc(name)}</span><span class="m"> \u00b7 ${esc(mixLine(m))}</span>`;
    return `<div class="mix c${on ? " on" : ""}"><button class="mplay pb" ${m.set ? `data-play="${i}"` : `data-mix="${esc(m.id)}"`} data-crate="${esc(link)}" aria-label="${on ? "Pause" : "Play"} ${esc(name)}">${on ? PAUSEICON : PLAYICON()}</button>${m.set ? `<a class="mname" href="${setHref(i)}">${line}</a>` : `<span class="mname">${line}</span>`}<span class="mlen">${m.tryAt !== undefined ? "a minute to try" : Math.round(m.secs / 60) + " min"}</span>${m.tryAt !== undefined && TRIED.has(id) ? `<p class="tried">That was one minute of ${Math.round(m.secs / 60)}. The rest is for members. <button class="btn" data-comein>come in</button></p>` : ""}</div>`; };
  return { where: "a crate", html: `<section class="page crate-page"><div class="cp-top"><div class="cp-words"><div class="lab"><span class="cap">a crate from ${esc(c.from || "a member at Shai")}</span><span class="v big">${esc(c.name)}</span></div>
<div class="saved-in">${c.note ? `<p class="cp-note">${esc(c.note).replace(/\n+/g, "<br>")}</p>` : ""}${items.length ? `<p class="acts"><button class="btn" data-playcrate="${esc(link)}">play the crate</button></p>` : ""}</div></div>
${film ? `<img class="still cp-pic" data-slot="${film.set.id}" src="${thumb(film.set.id)}" alt="${esc(film.set.artist)} at the decks for Grounded">` : ""}</div>
<div class="mixes">${items.map(row).join("") || `<p class="empty">empty for now</p>`}</div>
<p class="rest">Music passed from hand to hand, in a small room in Peckham, London. <a class="btn" href="#room">step into the room</a></p></section>` };
}
function sharedItem(c, id) { // what this person can play of it: the whole thing, or a mix's one minute
  const m = itemById(id); if (m && (m.set || m.key)) return m;
  const t = c.tries.find(x => x.id === id); return t ? { ...t, here: true, tryAt: t.at } : null;
}

/* ---------- playing a crate through ---------- */
const crateItem = (ref, id) => { const c = CRATES.get(ref); return c ? sharedItem(c, id) : itemById(id); };
const crateIds = ref => ((CRATES.get(ref) || crateById(ref)) || { ids: [] }).ids;
function playFromCrate(ref, id, through) {
  const m = crateItem(ref, id); if (!m) return false;
  if (m.set) return start(m.set, 0, false, ref);
  if (!m.key) return false;
  playMix(m, m.tryAt || 0, false, (m.tryAt === undefined || through ? "crate:" : "try:") + ref); return true;
}
let ROLLED = null; // what a crate moved on to by itself, so the counting knows nobody pressed it
function nextInCrate(ref, id) { const ids = crateIds(ref); for (let k = ids.indexOf(id) + 1; k > 0 && k < ids.length; k++) if (playFromCrate(ref, ids[k], true)) { ROLLED = ids[k]; return true; } return false; }
function tryCheck(pos) { // a mix's minute is up, or someone has moved out of it
  if (!MIXNOW || MIXNOW.tryFrom === undefined || (pos < MIXNOW.tryFrom + 60 && pos > MIXNOW.tryFrom - 8)) return;
  const { mix, via } = MIXNOW; MIXNOW.tryFrom = undefined; TRIED.add(mix.id);
  if (!(via.startsWith("crate:") && nextInCrate(via.slice(6), mix.id))) stopMix();
  if (route === "crate") go(true);
}

/* ---------- presses ---------- */
function sureDrop(el) { if (el.dataset.sure) return true; el.dataset.sure = "1"; el.textContent = "sure? press again"; setTimeout(() => { if (el.isConnected) { delete el.dataset.sure; el.textContent = "remove"; } }, 4000); return false; }
document.addEventListener("click", e => {
  const at = s => e.target.closest(s), take = () => { e.preventDefault(); e.stopImmediatePropagation(); };
  let b;
  if ((b = at("[data-mix][data-crate]"))) { take(); if (MIXNOW && MIXNOW.mix.id === b.dataset.mix && mixWidget) { mixWidget.togglePlay(); return; }
    const m = crateItem(b.dataset.crate, b.dataset.mix); if (m && !m.key && m.url) { open(m.url, "_blank", "noopener"); return; } playFromCrate(b.dataset.crate, b.dataset.mix, false); return; }
  if ((b = at("[data-playcrate]"))) { take(); const ref = b.dataset.playcrate; if (!crateIds(ref).some(id => playFromCrate(ref, id, true))) { const s = crateIds(ref).map(itemById).find(m => m && m.set); if (s) open(yt(s.set.id), "_blank", "noopener"); } return; }
  if ((b = at("[data-comein]"))) { take(); GIFT.offer(() => openPop("for members", `<p>Members can play every listening session and guest mix all the way through. It's one of the ways we keep the doors open.</p>`, true), true); return; }
  if ((b = at("[data-keep]"))) { take(); const id = b.dataset.keep;
    if (!ME.member) { GIFT.offer(() => openPop("for members", `<p>Saving sessions and making crates is for members, so they're there on every device you use.</p>`, true), true); return; }
    change({ op: "keep", id, on: !SAVED.kept.includes(id) }); return; }
  if ((b = at("[data-into]"))) { take(); const c = crateById(b.dataset.into), id = b.dataset.item; if (c) { crateOpen = id; change({ op: c.ids.includes(id) ? "out" : "in", crate: c.id, id }); } return; }
  if ((b = at("[data-out]"))) { take(); const [crate, id] = b.dataset.out.split("|"); change({ op: "out", crate, id }); return; }
  if ((b = at("[data-opencrate]"))) { take(); openCrate = openCrate === b.dataset.opencrate ? "" : b.dataset.opencrate; renaming = ""; go(true); return; }
  if ((b = at("[data-renaming]"))) { take(); renaming = b.dataset.renaming; go(true); const f = $("[data-rename] input"); if (f) f.select(); return; }
  if ((b = at("[data-drop]"))) { take(); if (sureDrop(b)) { const id = b.dataset.drop; change({ op: "drop", crate: id }).then(ok => { if (ok) { openCrate = null; go(true); } }); } return; }
  if ((b = at("[data-send]"))) { take(); const c = crateById(b.dataset.send); if (c) sendCrate(c); return; }
  if (at("[data-copylink]")) { take(); sendIt("copy"); return; }
  if (at("[data-sendnow]")) { take(); sendIt("send"); return; }
  if (at("[data-unshare]")) { take(); saveOp({ op: "unshare", crate: sending }).then(() => { closePop(); go(true); }, () => { const p = $("#sendSay"); if (p) p.textContent = "That didn't work. Try again in a moment."; }); }
});
document.addEventListener("submit", e => {
  const f = e.target;
  if (f.id === "sendForm") { e.preventDefault(); return; }
  if (f.dataset.newcrate === undefined && f.dataset.rename === undefined) return;
  e.preventDefault();
  const name = f.elements.name.value.trim().slice(0, 40); if (!name) return;
  if (f.dataset.rename) { renaming = ""; change({ op: "rename", crate: f.dataset.rename, name }); return; }
  const id = f.dataset.newcrate; crateOpen = id;
  change({ op: "make", name, id }).then(ok => { if (ok && !id) { const c = SAVED.crates.find(x => x.name.toLowerCase() === name.toLowerCase()); if (c) { openCrate = c.id; go(true); } } });
});
