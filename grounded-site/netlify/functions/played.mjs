// The index: everyone played at Grounded, A to Z, and the sessions they were played in.
//   /played        one plain page, written out in full by the server, so search engines and AI assistants can read it
//   /sitemap.xml   tells them it's there
//   /robots.txt    lets them in
// The names come from the tracklists (names only, never the songs) and are tidied by lib/names.mjs.
import { index } from "../../lib/names.mjs";
import SETS from "../../data/sets.json" with { type: "json" };

export const config = { path: ["/played", "/sitemap.xml", "/robots.txt"] };

const TITLE = "Names from the room";
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const slug = s => String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export default async (req) => {
  const url = new URL(req.url), get = async (f, ms) => { const r = await fetch(new URL("/.netlify/functions/" + f, url), { signal: AbortSignal.timeout(ms) }); if (!r.ok) throw new Error(f + " " + r.status); return r.json(); };
  if (url.pathname === "/robots.txt") return new Response(`User-agent: *\nAllow: /\n\nSitemap: ${url.origin}/sitemap.xml\n`, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600" } });
  if (url.pathname === "/sitemap.xml") return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${["/", "/played"].map(p => `<url><loc>${esc(url.origin + p)}</loc></url>`).join("\n")}\n</urlset>\n`, { headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=3600" } });

  let artists, sets = SETS;
  try { ({ artists } = await get("tracklists", 9000)); if (!artists || !Object.keys(artists).length) throw new Error("no names"); }
  catch (_) { return new Response(page(url, `<p class="say">The names aren't loading just now. Try again in a minute.</p>`), { status: 503, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "retry-after": "60" } }); }
  try { const extra = await get("latest", 3000), known = new Set(sets.map(s => s.id)); sets = [...extra.filter(s => !known.has(s.id)), ...sets]; } catch (_) {} // sessions newer than the saved list

  const setFor = key => { // "058|rian" -> the session on the site, the same way mixes.js finds it
    let [n, who] = key.split("|"); if (n === "054" && who === "moses") n = "057"; // Moses Day is 057; its tracklist was first titled 054
    const c = sets.filter(x => x.n === n);
    return c.length < 2 ? c[0] : c.find(x => who && slug(x.artist).startsWith(who));
  };
  const link = s => `<a href="/#grounded-${sets.filter(x => x.n === s.n).length > 1 ? s.n + "-" + slug(s.artist) : s.n}" title="${esc(s.artist)}" aria-label="Session ${esc(s.n)}, ${esc(s.artist)}">${esc(s.n)}</a>`;
  const letters = new Map(); let count = 0;
  for (const x of index(artists)) {
    const at = [...new Set(x.in.map(setFor).filter(Boolean))].sort((a, b) => a.n.localeCompare(b.n)); if (!at.length) continue;
    if (!letters.has(x.letter)) letters.set(x.letter, []);
    letters.get(x.letter).push(`<li><button>${esc(x.name)}</button> <span>${at.map(link).join(" ")}</span></li>`); count++;
  }
  const body = `<p class="say">Every artist our guests have brought to Grounded, an online listening room, with sessions filmed at Shai Space in Peckham, London. Press a name to see who brought it.</p>
<div class="cols">${[...letters].map(([l, rows]) => `<section><h2 id="${l === "#" ? "other" : l}">${l === "#" ? "0 to 9" : l}</h2><ul>\n${rows.join("\n")}\n</ul></section>`).join("\n")}</div>`;
  return new Response(page(url, body, count), { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=300, s-maxage=3600" } });
};

const page = (url, body, count) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${TITLE} · Grounded</title>
<meta name="description" content="${count ? count.toLocaleString("en-GB") + " artists, A to Z, and the Grounded sessions they were played in. " : ""}An online listening room, from a small room in Peckham, London.">
<link rel="canonical" href="${esc(url.origin)}/played">
<meta property="og:site_name" content="Grounded"><meta property="og:type" content="website"><meta property="og:title" content="${TITLE}">
<meta property="og:image" content="${esc(url.origin)}/img/red-room.jpg"><meta property="og:url" content="${esc(url.origin)}/played"><meta name="twitter:card" content="summary_large_image">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=EB+Garamond&family=Archivo:wdth,wght@87,500;87,700&display=swap" rel="stylesheet">
<style>
:root{color-scheme:light}*{box-sizing:border-box}
body{margin:0;background:#F0ECE3;color:#141210;font:20px/1.35 "EB Garamond",Georgia,serif}
a{color:inherit;text-decoration:none}a:hover,a:focus-visible{text-decoration:underline;text-underline-offset:3px}:focus-visible{outline:1.5px solid #141210;outline-offset:3px}
.wrap{max-width:1240px;margin:0 auto;padding:40px clamp(20px,5vw,72px) 80px}
.home{display:inline-flex;align-items:center;min-height:44px;font:700 15px/1.2 Archivo,Arial,sans-serif;font-stretch:87%;letter-spacing:-.02em;text-transform:uppercase}
</style>
<style id="playedLook">
.played h1{font-weight:400;font-size:clamp(36px,4.4vw,54px);line-height:1.05;margin:clamp(20px,4vh,44px) 0 10px}
.played .say{font-style:normal;color:#524D46;max-width:34em;margin:0 0 44px}
.played .cols{columns:4 230px;column-gap:40px;font-style:normal}
.played section{margin:0 0 30px}.played h2{font:700 15px/1.2 Archivo,Arial,sans-serif;font-stretch:87%;margin:0 0 8px;break-after:avoid}
.played ul{list-style:none;margin:0;padding:0}.played li{padding:3px 0 3px 14px;text-indent:-14px;break-inside:avoid;overflow-wrap:anywhere}
.played li button{font:inherit;color:inherit;background:none;border:0;padding:0;text-align:left;cursor:pointer;text-indent:0;display:inline}.played li em{display:block;font-style:normal;color:#524D46;font-size:18px;text-indent:0}
.played li span{color:#524D46;font:500 12.5px/1 Archivo,Arial,sans-serif;font-stretch:87%;margin-left:5px}.played li a{display:inline-block;text-indent:0;padding:6px 3px;margin:-6px 0}
@media (max-width:560px){.played .cols{columns:1}.played li{padding-top:5px;padding-bottom:5px}.played li a{padding:9px 6px;margin:-9px 0}}
</style></head><body><div class="wrap"><a class="home" href="/">grounded</a>
<main class="played"><h1>${TITLE}</h1>
<div id="names">${body}</div></main></div>
<script>document.addEventListener("click",function(e){var b=e.target.closest("li button");if(!b)return;var li=b.parentNode,o=li.querySelector("em");document.querySelectorAll("li em").forEach(function(x){x.remove()});if(o)return;var by=[...new Set([...li.querySelectorAll("a")].map(function(a){return a.title}))],m=document.createElement("em");m.textContent="brought by "+by.join(", ").replace(/, ([^,]*)$/," and $1");li.append(m)})</script></body></html>`;
