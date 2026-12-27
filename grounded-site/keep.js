/* Grounded on the home screen or the Dock.
   A strip above the player, for one visit only, the first time someone comes back on another day.
   A line in the menu under "more", always, so it can be found later.
   Neither shows when the site was opened from its own icon. */
const FROMICON = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const KEEPON = fine.matches ? "computer" : "phone";
let ICONASK = null; // the browser's own (Chrome, Edge, Android) "add this" question, kept until someone asks for it
addEventListener("beforeinstallprompt", e => { e.preventDefault(); ICONASK = e; });
const keepDone = () => { try { localStorage.setItem("grounded-icon", "no"); } catch (_) {} const s = $(".keepstrip"); if (s) s.remove(); };
addEventListener("appinstalled", () => { keepDone(); const m = $(".keepmenu"); if (m) m.remove(); });
function keepSteps() {
  const ua = navigator.userAgent, apple = /iPhone|iPad|iPod/.test(ua), inside = /Instagram|FBAN|FBAV|Patreon|Line\//.test(ua);
  const safari = /Macintosh/.test(ua) && /Safari/.test(ua) && !/Chrome|Chromium|Edg|Firefox/.test(ua);
  let steps, again = true; // again: an icon keeps its own sign-in, so members sign in once more
  if (inside) { steps = [`You're inside another app just now. Open this page in ${apple ? "Safari" : "your browser"} first.`, `Then press "more" at the top, and "on your ${KEEPON}".`]; again = false; }
  else if (KEEPON === "computer" && safari) steps = ["Press File, at the top of your screen.", "Press Add to Dock, then Add."];
  else if (KEEPON === "computer") { steps = [`Press ${/Mac/.test(ua) ? "Command" : "Control"} and D together.`, "Save it to your bookmarks bar, so it stays in sight."]; again = false; }
  else if (apple) steps = ["Press share. On newer iPhones it's behind the three dots.", "Scroll down and press Add to Home Screen.", "Press Add."];
  else steps = ["Press the three dots at the top of your browser.", "Press Add to Home screen."];
  openPop("On your " + KEEPON, `<ol class="iconsteps">${steps.map(s => `<li>${s}</li>`).join("")}</ol>${again ? `<p class="mute">Members, you'll sign in once more from there.</p>` : ""}`, false);
}
document.addEventListener("click", e => {
  const b = e.target.closest("[data-icon]"); if (!b) return;
  keepDone(); if (b.dataset.icon === "no") return;
  if (!ICONASK) return keepSteps();
  const ask = ICONASK; ICONASK = null; ask.prompt();
});
if (!FROMICON) {
  $("#navMore").insertAdjacentHTML("beforeend", `<button class="keepmenu" data-icon="how"><svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M12.1 2.6C17.5 2.5 21.6 6.8 21.5 12.1C21.4 17.5 17.2 21.6 11.9 21.5C6.6 21.4 2.5 17.2 2.6 11.9C2.7 6.6 6.9 2.7 12.1 2.6ZM11.7 3.8C7.3 3.9 3.8 7.4 3.7 11.9C3.7 16.5 7.3 20.2 11.8 20.2C15.9 20.2 18.9 16.7 19 12.2C19.1 7.6 16.1 3.7 11.7 3.8Z"/></svg>on your ${KEEPON}</button>`);
  try { // a day is remembered on the first visit; on a later day the strip shows, and then never again
    const k = "grounded-icon", v = localStorage.getItem(k);
    if (!v) localStorage.setItem(k, today());
    else if (v !== "no" && v !== today()) setTimeout(() => {
      localStorage.setItem(k, "no");
      document.body.insertAdjacentHTML("beforeend", `<div class="keepstrip" role="region" aria-label="Keep Grounded on your ${KEEPON}"><img src="img/icon-192.png" width="44" height="44" alt=""><span>Keep Grounded on your ${KEEPON}</span><button class="btn" data-icon="how">show me</button><button class="x" data-icon="no" aria-label="no thanks">\u00d7</button></div>`);
    }, 4000);
  } catch (_) {}
}
