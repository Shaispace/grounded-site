// Links that look right when they're shared. The site lives on one page (#grounded-058, #person-…), and
// WhatsApp, Instagram and the rest never read past the "#", so every shared link goes through here first:
//   /s/058            a session (numbers shared by two sessions carry the artist: /s/054-moses-day)
//   /s/058?t=3720     the same, from 1:02:00
//   /p/manami         a person
//   /c/k3x9…          a member's crate (its note stays inside, out of the preview)
// It answers with the session's or person's own title, line and picture, then sends people on to the page.
import { shared } from "../../lib/saved.mjs";
import SETS from "../../data/sets.json" with { type: "json" };

export const config = { path: ["/s/*", "/p/*", "/c/*"] };

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const slug = s => String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const ALSO = { "Brian D'Souza": "Auntie Flo" };

export default async (req) => {
  const url = new URL(req.url), [, kind, raw = ""] = url.pathname.split("/");
  const key = decodeURIComponent(raw).toLowerCase();
  let sets = SETS;
  try { // sessions newer than the saved list
    const r = await fetch(new URL("/.netlify/functions/latest", url), { signal: AbortSignal.timeout(3000) });
    if (r.ok) { const extra = await r.json(); const known = new Set(sets.map(s => s.id)); sets = [...extra.filter(s => !known.has(s.id)), ...sets]; }
  } catch (_) {}
  const keyOf = s => sets.filter(x => x.n === s.n).length > 1 ? s.n + "-" + slug(s.artist) : s.n;
  let title = "Grounded", line = "An online listening room. Sessions filmed in a small room in Peckham, played all the way through.", pic = url.origin + "/img/red-room.jpg", to = "/";
  if (kind === "s") {
    const s = sets.find(x => keyOf(x) === key) || sets.find(x => x.n === key);
    if (s) {
      const t = Math.max(0, Math.floor(+url.searchParams.get("t") || 0));
      title = `${ALSO[s.artist] || s.artist} · Grounded ${s.n}`;
      line = `Filmed at Shai Space, Peckham. ${s.sounds ? s.sounds + ", played" : "Played"} all the way through.`;
      pic = `https://i.ytimg.com/vi/${s.id}/maxresdefault.jpg`;
      to = "/" + (t ? "?t=" + t : "") + "#grounded-" + keyOf(s);
    }
  } else if (kind === "p") {
    const mine = sets.filter(x => slug(x.artist) === key || slug(ALSO[x.artist] || "") === key);
    const name = mine.length ? (ALSO[mine[0].artist] || mine[0].artist) : key.replace(/-/g, " ").replace(/\b\w/g, c => c.toUpperCase());
    title = `${name} · Grounded`;
    line = mine.length ? `Their sessions and nights at Shai Space, Peckham.` : `Their nights at Shai Space, Peckham.`;
    if (mine.length) pic = `https://i.ytimg.com/vi/${mine[0].id}/maxresdefault.jpg`;
    to = "/#person-" + slug(key);
  } else if (kind === "c") {
    let c = null; try { c = await shared(key); } catch (_) {}
    const first = c && c.ids.map(i => sets.find(s => s.id === i)).find(Boolean), n = c ? c.ids.length : 0;
    title = c ? `${c.name} · a crate from ${c.from || "a member at Shai"}` : "Grounded";
    if (c) line = `${n} ${n === 1 ? "session" : "sessions"} to play all the way through, put together on Grounded.`;
    if (first) pic = `https://i.ytimg.com/vi/${first.id}/maxresdefault.jpg`;
    to = "/#crate-" + encodeURIComponent(key);
  }
  const from = (url.searchParams.get("from") || "").replace(/[^a-z0-9-]/gi, "").slice(0, 24); // /s/058?from=youtube: the name shows up in the numbers
  if (from) to = to.replace(/^\/(\?[^#]*)?/, (m, q) => "/" + (q ? q + "&" : "?") + "from=" + from);
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(title)}</title>
<meta name="description" content="${esc(line)}">
<meta property="og:site_name" content="Grounded"><meta property="og:type" content="website">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(line)}">
<meta property="og:image" content="${esc(pic)}"><meta property="og:url" content="${esc(url.href)}">
<meta name="twitter:card" content="summary_large_image">
<meta http-equiv="refresh" content="0;url=${esc(to)}">
<style>body{background:#F0ECE3;color:#141210;font:italic 20px Georgia,serif;display:grid;place-items:center;height:100vh;margin:0}a{color:inherit}</style>
</head><body><a href="${esc(to)}">${esc(title)}</a><script>location.replace(${JSON.stringify(to).replace(/</g, "\\u003c")})</script></body></html>`;
  return new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": kind === "c" ? "no-store" : "public, max-age=300, s-maxage=3600" } });
};
