// The members' mixes: listening sessions and guest mixes from Patreon, played on the site through Mixcloud.
//
// GET /.netlify/functions/mixes          -> every members' mix: title, date, kind, length, and whether it can be played here.
//                                           Signed-in members also get each mix's Mixcloud address and the artists in it.
// GET /.netlify/functions/mixes?q=words  -> which mixes match (title and tracklist), forgiving of spelling; ids only
// GET /.netlify/functions/mixes?sessions -> the sound of each Grounded session on Mixcloud, so phones can play the room
//                                           with the screen locked (YouTube stops when a phone is locked; Mixcloud doesn't)
//
// Where the Mixcloud address comes from, first match wins: data/mixcloud.json (typed by hand), the uploader's record
// ("mixcloud-links"), a Mixcloud link written in the Patreon post, or an upload on the connected Mixcloud account
// with the same title as the post. Lengths come from Mixcloud's API, using the same
// connection as the uploader (MIXCLOUD_TOKEN, or the token saved when Mixcloud was connected).
import { getStore } from "@netlify/blobs";
import { everyPost, tracksIn, lines, onSite, MIXES_KEY } from "../../lib/patreon.mjs";
import { memberFrom } from "../../lib/member.mjs";
import manual from "../../data/mixcloud.json";
import SETS from "../../data/sets.json";
import scanned from "../../data/mix-tracklists.json"; // tracklists made from the recordings (the tracklist builder), and genres

const HOUR = 3600 * 1000;
const isEpisode = t => /\bgrounded\s*\d{2,3}\b/i.test(t) && !/\blive\b/i.test(t);
const kindOf = t => /guest mix|\bmix\b/i.test(t) ? "guest mix" : /grounded live|session|shai by day|live at|live from|recorded at|live vocal|worldwide fm/i.test(t) ? "listening session" : "";
const keyOf = url => { const m = String(url || "").match(/mixcloud\.com(\/[^?#\s"'<]+)/i); if (!m) return ""; let k = m[1].replace(/^\/widget\/iframe/i, ""); if (!k.endsWith("/")) k += "/"; return k.split("/").length >= 4 ? k : ""; };

async function mcToken(store) {
  const t = await store.get("mixcloud-token", { type: "json" });
  return (t && t.token) || process.env.MIXCLOUD_TOKEN || "";
}
async function lengthOf(store, key, known) {
  if (known[key]) return known[key];
  try {
    const token = await mcToken(store);
    const r = await fetch("https://api.mixcloud.com" + key, { headers: token ? { Authorization: "Bearer " + token } : {}, signal: AbortSignal.timeout(6000) });
    if (!r.ok) return 0;
    const j = await r.json();
    if (j.audio_length) known[key] = { secs: j.audio_length, picture: (j.pictures && (j.pictures.large || j.pictures.medium)) || "" };
    return known[key] || 0;
  } catch (_) { return 0; }
}

// Every upload on the connected Mixcloud account, private ones included, so mixes match by title without any links typed in.
let SC = null; const SCANNED = () => SC || (SC = new Map(Object.entries((scanned && scanned.mixes) || {}).map(([k, v]) => [same(k), v])));
const same = t => String(t || "").toLowerCase().replace(/\s*\|\s*tracklist\s*$/i, "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
let LAST = { token: false, status: 0, user: "" }; // what the last look at Mixcloud found, for ?status
async function uploads(store) {
  const token = await mcToken(store);
  LAST = { token: !!token, status: 0, user: "" };
  if (!token) return new Map();
  const out = new Map(), auth = { headers: { Authorization: "Bearer " + token }, signal: AbortSignal.timeout(8000) }; // Mixcloud wants the token in a header
  try {
    const me = await fetch("https://api.mixcloud.com/me/", auth);
    const who = await me.json().catch(() => ({}));
    LAST.status = me.status; LAST.user = who.username || "";
    if (!me.ok || !who.username) { LAST.error = (who.error && (who.error.message || who.error.type)) || "no username"; return out; }
    let url = "https://api.mixcloud.com/" + encodeURIComponent(who.username) + "/cloudcasts/?limit=100";
    for (let n = 0; url && n < 10; n++) {
      const r = await fetch(url, { headers: auth.headers, signal: AbortSignal.timeout(8000) });
      LAST.status = r.status;
      if (!r.ok) { LAST.error = ((await r.json().catch(() => ({}))).error || {}).message || "list failed"; break; }
      const j = await r.json();
      for (const c of j.data || []) out.set(same(c.name), { key: c.key, secs: c.audio_length || 0, picture: (c.pictures && (c.pictures.large || c.pictures.medium)) || "" });
      url = (j.paging && j.paging.next) || null;
    }
  } catch (_) {}
  return out;
}

// Mixcloud hides private uploads from its lists, but each upload's address is its title made into a slug, so a
// Patreon post with no link is tried at the address its title would have. Found ones are kept; misses are retried every few hours.
const slugOf = (t, keep) => { let x = String(t).toLowerCase(); if (!keep) x = x.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  return x.replace(/[^\p{L}\p{N}\s-]/gu, "").trim().replace(/\s+/g, "-").replace(/-+/g, "-"); }; // as Mixcloud does: punctuation dropped, spaces to dashes
async function probe(store, title, probes, known) {
  const p = probes[title], now = Date.now();
  if (p && (p.key || now - p.at < 6 * HOUR)) return p.key || "";
  const token = await mcToken(store), user = LAST.user || "shaispace";
  const bases = [...new Set([slugOf(title), slugOf(title, true)])];
  const tries = bases.flatMap(b => [b, b + "-1"]).map(async sl => {
    sl = encodeURIComponent(sl);
    try {
      const key = "/" + user + "/" + sl + "/";
      const r = await fetch("https://api.mixcloud.com" + key, { headers: token ? { Authorization: "Bearer " + token } : {}, signal: AbortSignal.timeout(6000) });
      if (!r.ok) return "";
      const j = await r.json(); if (!j.audio_length) return "";
      known[key] = { secs: j.audio_length, picture: "" }; return key;
    } catch (_) { return ""; }
  });
  const found = (await Promise.all(tries)).find(Boolean) || "";
  probes[title] = { key: found, at: now };
  return found;
}

/* each Grounded session's sound on Mixcloud: typed in data/mixcloud.json ("sessions"), or found at the address an upload
   called "Moses Day | Grounded 054" would have. A few are looked for on each visit, so no single visit waits long. */
async function sessions(store) {
  const cached = await store.get("sessions-v1", { type: "json" });
  if (cached && !cached.partial && Date.now() - cached.at < HOUR) return cached;
  const known = (await store.get("mixcloud-lengths", { type: "json" })) || {};
  const probes = (await store.get("mixcloud-probes", { type: "json" })) || {};
  const typed = (manual && manual.sessions) || {}, out = {}, todo = [];
  for (const s of SETS) {
    const title = s.artist + " | Grounded " + s.n;
    const k = keyOf(typed[s.id] || typed[title]);
    if (k) { const info = await lengthOf(store, k, known); out[s.id] = { key: k, secs: info ? info.secs : s.secs }; continue; }
    const p = probes[title];
    if (p && p.key) { out[s.id] = { key: p.key, secs: (known[p.key] || {}).secs || s.secs }; continue; }
    if (!p || Date.now() - p.at >= 6 * HOUR) todo.push([s, title]);
  }
  const now = todo.slice(0, 14);
  const found = await Promise.all(now.map(([, t]) => probe(store, t, probes, known)));
  now.forEach(([s], i) => { if (found[i]) out[s.id] = { key: found[i], secs: (known[found[i]] || {}).secs || s.secs }; });
  await store.setJSON("mixcloud-probes", probes); await store.setJSON("mixcloud-lengths", known);
  const data = { at: Date.now(), partial: todo.length > now.length, sessions: out };
  await store.setJSON("sessions-v1", data);
  return data;
}

async function build(store) {
  const cached = await store.get(MIXES_KEY, { type: "json" });
  if (cached) cached.mixes = cached.mixes.filter(onSite);
  if (cached && Date.now() - cached.at < HOUR) return cached;
  try {
    const posts = await everyPost(store);
    const links = (await store.get("mixcloud-links", { type: "json" })) || {};
    const known = (await store.get("mixcloud-lengths", { type: "json" })) || {};
    const mine = await uploads(store), typed = new Map(Object.entries((manual && manual.links) || {}).map(([k, v]) => [/^https?:/.test(k) ? k : same(k), v]));
    for (const c of mine.values()) if (c.secs) known[c.key] = { secs: c.secs, picture: c.picture };
    const mixes = [], probes = (await store.get("mixcloud-probes", { type: "json" })) || {}, misses = [];
    for (const p of posts) {
      if (!p.title || isEpisode(p.title)) continue; // free and members' posts both: the members' room plays them all
      const kind = kindOf(p.title);
      const linked = links[p.url] && links[p.url].mixcloud;
      const key = keyOf(typed.get(same(p.title)) || typed.get(p.url)) || keyOf(linked) || keyOf((p.content.match(/https?:\/\/(?:www\.|player-widget\.)?mixcloud\.com\/[^\s"'<]+/i) || [])[0])
        || ((mine.get(same(p.title)) || {}).key || "");
      if (!kind && !key) continue; // a members' post that isn't a mix
      if (!key && !/\|\s*tracklist\s*$/i.test(p.title)) misses.push(p.title);
      const sc = SCANNED().get(same(p.title));
      let tracks = tracksIn(p.content);
      if (sc && sc.tracks && sc.tracks.length && !tracks.some(t => t.t != null)) tracks = sc.tracks; // the scan has times; a list typed without them gives way
      const info = key ? await lengthOf(store, key, known) : 0;
      const img = (p.content.match(/<img[^>]+src="([^"]+)"/i) || [])[1] || ""; // the post's own picture; never Mixcloud's
      mixes.push({ id: p.id, title: p.title, date: p.date, kind: kind || "members' mix", url: p.url, key, free: !!p.public, genres: (sc && sc.genres) || [],
        secs: info ? info.secs : 0, picture: img.replace(/&amp;/g, "&"), count: tracks.length,
        artists: [...new Set(tracks.map(t => t.a))].slice(0, 80), tracks,
        about: lines(p.content).filter(l => l && !/^\(?\d{1,2}:\d{2}/.test(l)).slice(0, 3).join(" ").slice(0, 240) });
    }
    const found = await Promise.all(misses.map(t => probe(store, t, probes, known)));
    misses.forEach((t, i) => { const k = found[i]; if (!k) return; const m = mixes.find(x => x.title === t); if (m && !m.key) { m.key = k; m.secs = known[k].secs; } });
    await store.setJSON("mixcloud-probes", probes);
    // a session and its separate "| Tracklist" post become one: the tracks join the session
    const base = t => t.replace(/\s*\|\s*tracklist\s*$/i, "").replace(/\s+/g, " ").trim().toLowerCase();
    for (const tl of mixes.filter(x => /\|\s*tracklist\s*$/i.test(x.title))) {
      const main = mixes.find(x => x !== tl && base(x.title) === base(tl.title));
      if (!main) { tl.title = tl.title.replace(/\s*\|\s*tracklist\s*$/i, ""); continue; }
      if (!main.tracks.length || (!main.tracks.some(t => t.t != null) && tl.tracks.some(t => t.t != null))) { main.tracks = tl.tracks; main.artists = tl.artists; main.count = tl.count; }
      if (!main.genres.length) main.genres = tl.genres;
      if (!main.key && tl.key) { main.key = tl.key; main.secs = tl.secs; }
      if (!main.picture && tl.picture) main.picture = tl.picture;
      tl.merged = true;
    }
    for (let i = mixes.length - 1; i >= 0; i--) if (mixes[i].merged) mixes.splice(i, 1);
    mixes.sort((x, y) => String(y.date).localeCompare(String(x.date)));
    await store.setJSON("mixcloud-lengths", known);
    const data = { at: Date.now(), mixes };
    await store.setJSON(MIXES_KEY, data);
    return data;
  } catch (e) {
    if (cached) return cached;
    throw e;
  }
}

// ---- forgiving search, the same as the tracklists function ----
const norm = s => String(s ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim();
function lev(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]; let low = i;
    for (let j = 1; j <= b.length; j++) { cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); low = Math.min(low, cur[j]); }
    if (low > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}
const slack = w => w.length <= 3 ? 0 : w.length <= 6 ? 1 : 2;
function search(q, docs) {
  const qs = norm(q).split(" ").filter(Boolean).slice(0, 6);
  if (!qs.length) return { hits: [], fixed: null };
  const vocab = new Set(); docs.forEach(d => d.words.forEach(w => vocab.add(w)));
  const nears = qs.map(w => { const out = new Map(), m = vocab.has(w) ? 0 : slack(w); for (const v of vocab) { if (v === w) out.set(v, 0); else if (w.length >= 3 && v.startsWith(w)) out.set(v, .5); else if (m) { const d = lev(w, v, m); if (d <= m) out.set(v, d); } } return out; });
  const hits = docs.filter(d => nears.every(n => [...n.keys()].some(v => d.words.has(v))));
  const fixed = qs.map((w, k) => vocab.has(w) || !nears[k].size ? w : [...nears[k]].sort((a, b) => a[1] - b[1])[0][0]).join(" ");
  return { hits, fixed: fixed !== qs.join(" ") && hits.length ? fixed : null };
}

export default async (req) => {
  const store = getStore("patreon"), q = new URL(req.url).searchParams;
  try {
    if (q.has("sessions")) { const { sessions: list, partial } = await sessions(store); return Response.json({ sessions: list, partial }, { headers: { "cache-control": "public, max-age=300" } }); }
    if (q.has("status")) { // which Mixcloud uploads the site can see, and which Patreon posts they matched (titles only)
      const mine = await uploads(store), { mixes } = await build(store), seen = new Set(mixes.map(m => same(m.title)));
      return Response.json({ ...LAST, uploads: [...mine.keys()].length, matched: [...mine.keys()].filter(k => seen.has(k)), unmatched: [...mine.keys()].filter(k => !seen.has(k)) }, { headers: { "cache-control": "no-store" } });
    }
    if (q.has("fresh")) { const c = await store.get(MIXES_KEY, { type: "json" }); if (c && Date.now() - c.at > 120e3) await store.delete(MIXES_KEY); } // at most every two minutes
    const { mixes } = await build(store);
    if (q.get("q")) {
      const docs = mixes.map(m => ({ id: m.id, words: new Set(norm([m.title, m.kind, ...(m.genres || []), ...m.tracks.map(t => t.a + " " + t.s)].join(" ")).split(" ")) }));
      const { hits, fixed } = search(q.get("q"), docs);
      return Response.json({ ids: hits.map(h => h.id), fixed });
    }
    const m = memberFrom(req), member = !!m;
    return Response.json({
      v: 3, member,
      mixes: mixes.map(x => ({ id: x.id, title: x.title, date: x.date, kind: x.kind, url: x.url, secs: x.secs, count: x.count, free: x.free, genres: x.genres || [],
        here: !!x.key, ...(member || x.free ? { key: x.key, picture: x.picture, artists: x.artists, about: x.about, tracks: x.tracks.map(t => ({ t: t.t, a: t.a, s: t.s })) } : {}) }))
    }, { headers: { "cache-control": "private, no-store" } });
  } catch (e) {
    return Response.json({ error: String(e.message || e) }, { status: 502 });
  }
};
