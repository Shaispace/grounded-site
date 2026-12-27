/* Grounded: a month already paid for. Months left for whoever needs one, offered when someone reaches for something members have (netlify/functions/gift.mjs). */
const GIFT = (() => {
  const CUP = `<svg viewBox="6 0 48 70" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M9 32Q30 29 51 32Q51 58 40 66Q30 68 20 66Q9 58 9 32Z"/><path d="M10 38Q30 42 50 38Q50 56 39 65Q30 67 21 65Q10 56 10 38Z" fill="currentColor" opacity=".8" stroke="none"/><path d="M23 23Q19 17 24 12Q28 7 24 2M37 23Q33 17 38 12Q42 7 38 2" opacity=".55"/></svg>`;
  const day = t => new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "long" });
  let MINE = null, said = false;
  const post = async b => { const r = await fetch("/.netlify/functions/gift", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b) }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || "try again"); return j; };
  const paint = (id, html) => { const x = document.getElementById(id); if (x) x.innerHTML = html; };

  /* offered when someone reaches for another song after today's free one, or for anything else members have (more).
     "instead" is what they see if nothing is waiting, or if the answer takes too long */
  let NEW = false; const passed = () => { try { return localStorage.getItem("grounded-passed") === today(); } catch (_) { return false; } };
  async function offer(instead, more) {
    if (ME.member || passed()) return instead();
    let n = null; try { n = await Promise.race([getJSON("/.netlify/functions/gift"), new Promise(r => setTimeout(r, 2500))]); } catch (_) {}
    if (!n || !n.left || n.had) return instead();
    openPop("someone left you a month", `<div class="gift-pic">${CUP}</div><p class="gift-say">Someone left you a free month.</p><p class="gift-from">It's been paid forward, for whoever came next. That's you.</p><p class="mute">${more ? "With this you'd have every tracklist, every session and everything else in the members' room." : "That was today's free song. With this you'd have the name of every one, and everything in the members' room."} It ends by itself.</p><p><button class="btn" data-gift="take">come in</button></p><p><button class="btn quiet" data-gift="pass">pass it on to someone else</button></p><p class="mute" id="giftSay" aria-live="polite"></p>`, false);
    $("#pop").classList.add("gifted"); $("#pop [data-gift=take]").focus({ focusVisible: false });
  }
  const fresh = () => NEW && ME.gift;

  /* for whoever took one: a week later, a chance to say something back. And for the two of you, the months */
  const DAY = 864e5, WHOLE = 31 * DAY;
  const thanked = () => { try { return !!localStorage.getItem("grounded-thanked"); } catch (_) { return false; } };
  const thanksHTML = () => said ? `<p>Thank you. We'll pass it on.</p>` : `<form id="giftThanks"><label for="giftNote">Want to say anything to whoever left this?</label><input id="giftNote" name="note" maxlength="160" autocomplete="off"><button class="btn">send</button></form><p class="mute" id="giftSay" aria-live="polite"></p>`;
  const tableHTML = () => { if (!MINE) return ""; const left = MINE.filter(m => !m.taken).length, notes = MINE.filter(m => m.note).sort((a, b) => b.noted - a.noted), cap = w => w[0].toUpperCase() + w.slice(1);
    return `<p class="gift-say">Months left for others</p><p>${left ? `${cap(word(left))} waiting` : "None waiting"}${MINE.length > left ? `, ${word(MINE.length - left)} taken` : ""}.</p>
<form id="giftLeave"><label>How many <input name="many" type="number" min="1" max="12" value="1" inputmode="numeric"></label><label>Who paid <input name="by" maxlength="80" autocomplete="off" placeholder="only you two see this"></label><button class="btn">leave</button></form><p class="mute" id="giftSay" aria-live="polite"></p>
${notes.map(m => `<p class="gift-note">${esc(m.note)}<span class="mute">${day(m.noted)}${m.by ? ", for " + esc(m.by) : ""}</span></p>`).join("")}`; };
  function mine() {
    if (ME.creator) { getJSON("/.netlify/functions/gift?mine").then(j => { MINE = j.months; paint("gift", tableHTML()); }).catch(() => {}); return `<div class="gift" id="gift">${tableHTML()}</div>`; }
    if (!ME.gift) return "";
    const left = ME.until - Date.now(), ends = left < 3 * DAY ? `<p class="mute">Your month ends on ${day(ME.until)}.</p>` : "";
    return `<div class="gift" id="gift">${ends}${left < WHOLE - 7 * DAY && !thanked() ? `<p><button class="btn quiet" data-gift="say">leave a thank you</button></p>` : ""}</div>`;
  }
  const WHY = { "none left": "Someone just took the last one. Come back soon.", tomorrow: "A few were taken today. The next one is here tomorrow.", "had one": "You've had one on this device already.", "already a member": "You're a member already." };
  document.addEventListener("click", async e => { const b = e.target.closest("[data-gift]"); if (!b) return; e.preventDefault();
    if (b.dataset.gift === "pass") { try { localStorage.setItem("grounded-passed", today()); } catch (_) {} note("act", { a: "pass a month on" });
      $("#popBody").innerHTML = `<div class="gift-pic">${CUP}</div><p class="gift-say">Thank you. It's still here for whoever comes next.</p><p><button class="btn" data-gift="close">back to the music</button></p>`; $("#pop [data-gift=close]").focus({ focusVisible: false }); return; }
    if (b.dataset.gift === "close") return closePop();
    if (b.dataset.gift === "say") { paint("gift", thanksHTML()); return $("#giftNote").focus(); }
    b.disabled = true;
    try { await post({ op: "take" }); await refreshMember(); await loadMixes(); NEW = true; closePop(); note("act", { a: "take a month" }); if (route === "members") go(); else location.hash = "#members"; }
    catch (x) { b.disabled = false; paint("giftSay", WHY[x.message] || "That didn't work. Try again in a moment."); } });
  document.addEventListener("submit", async e => { const f = e.target; if (f.id !== "giftThanks" && f.id !== "giftLeave") return; e.preventDefault();
    try { if (f.id === "giftThanks") { if (!f.note.value.trim()) return; await post({ op: "thanks", note: f.note.value }); said = true; try { localStorage.setItem("grounded-thanked", "1"); } catch (_) {} paint("gift", thanksHTML()); }
      else { MINE = (await post({ op: "leave", many: f.many.value, by: f.by.value })).months; paint("gift", tableHTML()); } }
    catch (_) { paint("giftSay", "That didn't work. Try again in a moment."); } });
  return { offer, fresh, mine };
})();
