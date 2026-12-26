/* what a car, a watch or a locked phone says is playing. The sound comes from Mixcloud's own page inside ours, which only ever gives its
   name as "Mixcloud", by nobody ("Unknown" in a car), and that can't be changed from here. So while a mix plays, a silent recording plays
   beside it on our page. The phone takes the name, the picture and the buttons from that one, and the buttons are passed on to Mixcloud. */
const CARD = "mediaSession" in navigator && window.MediaMetadata ? { el: null, on: "", again: [] } : null;
function cardQuiet() { // made when the page opens, so it's there at the first press
  if (CARD.el) return CARD.el;
  const el = CARD.el = document.createElement("audio");
  el.src = "quiet.m4a"; el.preload = "auto"; el.setAttribute("aria-hidden", "true"); document.body.appendChild(el);
  el.addEventListener("ended", () => { if (cardOn()) cardPlay(); });
  return el;
}
const cardOn = () => !!MIXNOW && !MIXNOW.paused;
const cardPlay = () => { const p = cardQuiet().play(); if (p && p.catch) p.catch(() => {}); };
/* an iPhone shows whichever of the two was pressed, or started just after a press or an ending, last. So ours is asked again a few times
   while Mixcloud gets going, and it's short (10 seconds) and starts over instead of looping: each ending puts it back on top, within
   10 seconds of anything that put Mixcloud there, such as the next mix starting by itself */
function cardAgain() { CARD.again.forEach(clearTimeout); CARD.again = [500, 950, 2000, 4500].map(t => setTimeout(() => { if (cardOn()) cardPlay(); }, t)); }
function cardDo(what) { if (MIXNOW && mixWidget && !(BOX && BOX.cueing)) { mixWidget[what](); cardAgain(); } }
function paintCard() { // from paintBar: whenever something changes, and once a second
  if (!CARD) return;
  const ms = navigator.mediaSession;
  if (!MIXNOW) { // nothing, or a film: YouTube gives its own name
    if (!CARD.on) return;
    CARD.on = ""; CARD.el.pause(); ms.metadata = null; ms.playbackState = "none";
    for (const k of ["play", "pause", "seekto"]) try { ms.setActionHandler(k, null); } catch (_) {}
    return;
  }
  const m = MIXNOW.mix, s = m.set, own = !!seekOver(), key = [m.key, own, !!MIXNOW.room].join();
  if (CARD.on !== key) {
    CARD.on = key;
    const pic = s ? { src: thumb(s.id), sizes: "640x360", type: "image/jpeg" } : { src: "img/red-room.jpg", sizes: "1600x1067", type: "image/jpeg" };
    ms.metadata = new MediaMetadata({ artist: "Grounded", title: s ? s.artist : m.title, album: s ? "Grounded " + s.n : MIXNOW.room ? "the members' room" : "Shai Space, Peckham", artwork: [pic] });
    const does = { play: () => cardDo("play"), pause: () => cardDo("pause"), seekto: own ? d => { if (seekOver()) seekTo(d.seekTime); } : null }; // the rooms play the same for everyone
    for (const k in does) try { ms.setActionHandler(k, does[k]); } catch (_) {}
  }
  const el = cardQuiet();
  if (MIXNOW.paused) { if (!el.paused) el.pause(); } else if (el.paused && !el.ended) cardPlay();
  ms.playbackState = MIXNOW.paused ? "paused" : "playing";
  if (m.secs) try { ms.setPositionState({ duration: m.secs, playbackRate: 1, position: Math.max(0, Math.min(m.secs, MIXNOW.pos || 0)) }); } catch (_) {}
}
if (CARD) { cardQuiet(); document.addEventListener("click", cardAgain); }
