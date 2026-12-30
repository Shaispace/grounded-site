/* Grounded on the home screen or the Dock.
   A strip above the player, for one visit only, the first time someone comes back on another day.
   A line in the menu under "more", always, so it can be found later; it opens the TV view (tv.js) too.
   The strip never shows when the site was opened from its own icon. */
const FROMICON = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const KEEPON = fine.matches ? "computer" : "phone";
let ICONASK = null; // the browser's own (Chrome, Edge, Android) "add this" question, kept until someone asks for it
addEventListener("beforeinstallprompt", e => { e.preventDefault(); ICONASK = e; });
const keepDone = () => { try { localStorage.setItem("grounded-icon", "no"); } catch (_) {} const s = $(".keepstrip"); if (s) s.remove(); };
addEventListener("appinstalled", () => { keepDone(); });
function keepSteps(tv) { // tv: opened from the menu, so the TV is in there too
  const ua = navigator.userAgent, apple = /iPhone|iPad|iPod/.test(ua), inside = /Instagram|FBAN|FBAV|Patreon|Line\//.test(ua);
  const safari = /Macintosh/.test(ua) && /Safari/.test(ua) && !/Chrome|Chromium|Edg|Firefox/.test(ua);
  let steps, again = true; // again: an icon keeps its own sign-in, so members sign in once more
  if (inside) { steps = [`You're inside another app just now. Open this page in ${apple ? "Safari" : "your browser"} first.`, `Then press "more" at the top, and "on your ${KEEPON} or TV".`]; again = false; }
  else if (KEEPON === "computer" && safari) steps = ["Press File, at the top of your screen.", "Press Add to Dock, then Add."];
  else if (KEEPON === "computer") { steps = [`Press ${/Mac/.test(ua) ? "Command" : "Control"} and D together.`, "Save it to your bookmarks bar, so it stays in sight."]; again = false; }
  else if (apple) steps = ["Press share. On newer iPhones it's behind the three dots.", "Scroll down and press Add to Home Screen.", "Press Add."];
  else steps = ["Press the three dots at the top of your browser.", "Press Add to Home screen."];
  const keep = FROMICON ? "" : tv && ICONASK ? `<p><button class="btn" data-icon="ask">add it to this ${KEEPON}</button></p>` : `<ol class="iconsteps">${steps.map(s => `<li>${s}</li>`).join("")}</ol>${again ? `<p class="mute">Members, you'll sign in once more from there.</p>` : ""}`;
  openPop(FROMICON ? "On your TV" : "On your " + KEEPON, keep + (!tv ? "" : (FROMICON ? "" : `<span class="cap tvcap">On your TV</span>`)
    + `<p>Open <a href="#tv" data-tv>grounded.fm/tv</a> in your TV's browser, or share this screen to your TV.</p><p><button class="btn" data-tv>open it here</button></p>`), false);
}
document.addEventListener("click", e => {
  const b = e.target.closest("[data-icon]"); if (!b) return;
  if (b.dataset.icon === "menu") return keepSteps(true);
  keepDone(); if (b.dataset.icon === "no") return; if (b.dataset.icon === "ask") closePop();
  if (!ICONASK) return keepSteps();
  const ask = ICONASK; ICONASK = null; ask.prompt();
});
$('#navMore a[href="#about"]').insertAdjacentHTML("beforebegin", `<button class="keepmenu" data-icon="menu">on your ${FROMICON ? "" : KEEPON + " or "}TV</button>`);
if (!FROMICON) {
  try { // a day is remembered on the first visit; on a later day the strip shows, and then never again
    const k = "grounded-icon", v = localStorage.getItem(k);
    if (!v) localStorage.setItem(k, today());
    else if (v !== "no" && v !== today()) setTimeout(() => {
      localStorage.setItem(k, "no");
      document.body.insertAdjacentHTML("beforeend", `<div class="keepstrip" role="region" aria-label="Keep Grounded on your ${KEEPON}"><img src="img/icon-192.png" width="44" height="44" alt=""><span>Keep Grounded on your ${KEEPON}</span><button class="btn" data-icon="how">show me</button><button class="x" data-icon="no" aria-label="no thanks">\u00d7</button></div>`);
    }, 4000);
  } catch (_) {}
}
