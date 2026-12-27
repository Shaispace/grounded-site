// Tracklists for every Grounded set and listening session, read from Shai Space's Patreon posts.
//
// GET /.netlify/functions/tracklists            -> for the site: how many tracks each set has, and which artists
//                                                  turn up in which sets (names only); the tracks stay private
// GET /.netlify/functions/tracklists?q=words     -> which sets' tracklists match, forgiving of spelling
//                                                  ("stevie wander" finds Stevie Wonder)
// GET /.netlify/functions/tracklists?set=054&who=ken -> one set's full tracklist, for signed-in members
// GET /.netlify/functions/tracklists?free&set=054&who=ken&at=1200 -> the one song playing at that second, for anyone, once a day
// GET /.netlify/functions/tracklists?export=csv  -> every tracklist in full as a spreadsheet; needs the
//                                                  UPLOADER_KEY (as ?key= or an x-key header)
// Uses the same Patreon settings on Netlify as the rest of the site. Read fresh at most once an hour.
import { getStore } from "@netlify/blobs";
import { everyPost, tracksIn, onSite } from "../../lib/patreon.mjs";
import { memberFrom, TRACKLIST_CENTS } from "../../lib/member.mjs";

const HOUR = 3600 * 1000;
const STOP = /^(grounded|deep|listening|set|sets|session|sessions|live|tracklist|full|the|with|at|shai|space|mix|guest|from|and|a|of|in|part)$/;
const slugWords = s => String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/[^a-z0-9]+/).filter(Boolean);
const who = title => slugWords(String(title).split("|")[0]).filter(w => !STOP.test(w) && !/^\d+$/.test(w))[0] || "";
const episode = title => (String(title).match(/grounded\s*(?:no\.?\s*|#\s*)?(\d{2,3})\b/i) || [])[1];
const isEpisode = title => !!episode(title) && !/\blive\b/i.test(title);

async function build(store) {
  const cached = await store.get("tracklists-v6", { type: "json" });
  if (cached) cached.sessions = cached.sessions.filter(onSite);
  if (cached && Date.now() - cached.at < HOUR) return cached;
  try {
    const posts = await everyPost(store);
    const sets = new Map(), sessions = [];
    for (const p of posts) {
      const tracks = tracksIn(p.content);
      if (!tracks.length) continue;
      if (isEpisode(p.title)) {
        const n = episode(p.title).padStart(3, "0"), key = n + "|" + who(p.title);
        const had = sets.get(key);
        if (!had || tracks.length > had.tracks.length) sets.set(key, { n, who: who(p.title), title: p.title, url: p.url, date: p.date, tracks });
      } else sessions.push({ id: p.id, title: p.title, url: p.url, date: p.date, tracks });
    }
    const data = { at: Date.now(), sets: [...sets.values()], sessions };
    turnRound([...data.sets, ...data.sessions]);
    await store.setJSON("tracklists-v6", data);
    return data;
  } catch (e) {
    if (cached) return cached;
    throw e;
  }
}

// Some tracklists were written "Song - Artist" rather than "Artist - Song". A list is turned round when its right-hand
// names turn up as artists in other lists more often than its left-hand names do.
// Checked by hand: lists to leave as written (a few song titles happen to match other artists' names),
// and lists written song first whose artists appear nowhere else, so the count can't tell.
const KEEP = new Set(["054|moses"]), TURN = new Set(["009|rare", "021|dr"]);
function turnRound(lists) {
  const key = x => String(x).toLowerCase().replace(/\s*\(?(feat\.?|ft\.?)\s.*$/i, "").trim();
  const seenIn = new Map(); // artist name -> the lists it is on the left of
  lists.forEach((l, i) => l.tracks.forEach(t => { const k = key(t.a); if (!seenIn.has(k)) seenIn.set(k, new Set()); seenIn.get(k).add(i); }));
  const elsewhere = (name, i) => { const s = seenIn.get(key(name)); return !!s && [...s].some(j => j !== i); };
  lists.forEach((l, i) => {
    const left = l.tracks.filter(t => elsewhere(t.a, i)).length, right = l.tracks.filter(t => elsewhere(t.s, i)).length;
    const id = l.n + "|" + l.who;
    if (TURN.has(id) || (right >= 2 && right > left && !KEEP.has(id))) { l.tracks = l.tracks.map(t => ({ ...t, a: t.s, s: t.a })); l.turned = true; }
  });
}

// ---- forgiving search (the same matching as the site's own, in app.js) ----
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
function near(w, vocab) {
  const out = new Map(), m = vocab.has(w) ? 0 : slack(w);
  for (const v of vocab) {
    if (v === w) out.set(v, 0);
    else if (w.length >= 3 && v.startsWith(w)) out.set(v, .5);
    else if (m) { const d = lev(w, v, m); if (d <= m) out.set(v, d); }
  }
  return out;
}
function search(q, docs) {
  const qs = norm(q).split(" ").filter(Boolean).slice(0, 6);
  if (!qs.length) return { hits: [], fixed: null };
  const vocab = new Set(); docs.forEach(d => d.words.forEach(w => vocab.add(w)));
  const nears = qs.map(w => near(w, vocab));
  const hits = docs.filter(d => nears.every(n => [...n.keys()].some(v => d.words.has(v))));
  const fixed = qs.map((w, k) => vocab.has(w) || !nears[k].size ? w : [...nears[k]].sort((a, b) => a[1] - b[1])[0][0]).join(" ");
  return { hits, fixed: fixed !== qs.join(" ") && hits.length ? fixed : null };
}

const csvCell = v => { const s = String(v ?? ""); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
const clock = t => t == null ? "" : [Math.floor(t / 3600), Math.floor(t % 3600 / 60), t % 60].map((n, i) => i ? String(n).padStart(2, "0") : n).join(":").replace(/^0:/, "");

export default async (req) => {
  const store = getStore("patreon"), q = new URL(req.url).searchParams;
  try {
    const data = await build(store);

    if (q.has("export")) {
      const key = req.headers.get("x-key") || q.get("key") || "";
      if (!process.env.UPLOADER_KEY || key !== process.env.UPLOADER_KEY) return Response.json({ error: "key" }, { status: 401 });
      const rows = [["kind", "episode", "post", "time", "artist", "track", "link"]];
      data.sets.slice().sort((a, b) => a.n.localeCompare(b.n)).forEach(s => s.tracks.forEach(t => rows.push(["grounded", s.n, s.title, clock(t.t), t.a, t.s, s.url])));
      data.sessions.forEach(s => s.tracks.forEach(t => rows.push(["session", "", s.title, clock(t.t), t.a, t.s, s.url])));
      return new Response(rows.map(r => r.map(csvCell).join(",")).join("\n"), { headers: {
        "content-type": "text/csv; charset=utf-8", "content-disposition": 'attachment; filename="grounded-tracklists.csv"' } });
    }

    if (q.has("free")) { // the first one's on us: one song's name a day. The day it was used is kept in a cookie, nothing else
      const say = (x, more = {}) => Response.json(x, { headers: { "cache-control": "private, no-store", ...more } });
      const day = new Date().toLocaleDateString("en-CA", { timeZone: "Europe/London" });
      if ((req.headers.get("cookie") || "").split(/;\s*/).includes("grounded_song=" + day)) return say({ used: true });
      const at = Number(q.get("at")), list = data.sets.filter(s => s.n === q.get("set"));
      const one = list.length < 2 ? list[0] : list.find(s => s.who === (q.get("who") || "")) || list[0];
      const timed = ((one && one.tracks) || []).filter(t => t.t != null).sort((a, b) => a.t - b.t);
      const k = q.get("at") && Number.isFinite(at) ? timed.findLastIndex(t => t.t <= at + 5) : -1;
      if (k < 0) return say({ none: true }); // no name for this moment, so it doesn't count as today's
      const next = timed[k + 1];
      return say({ song: { a: timed[k].a, s: timed[k].s, from: timed[k].t - 5, to: next ? next.t - 5 : null } },
        { "set-cookie": `grounded_song=${day}; Path=/.netlify/functions/tracklists; Max-Age=86400; HttpOnly; Secure; SameSite=Lax` });
    }

    if (q.get("set")) {
      const m = memberFrom(req);
      if (!m || !(m.creator || m.cents >= TRACKLIST_CENTS)) return Response.json({ error: "members" }, { status: 403 });
      const n = q.get("set"), w = q.get("who") || "";
      const list = data.sets.filter(s => s.n === n);
      const one = list.length < 2 ? list[0] : list.find(s => s.who === w) || list[0];
      return one ? Response.json({ n: one.n, title: one.title, tracks: one.tracks }, { headers: { "cache-control": "private, no-store" } })
        : Response.json({ error: "not found" }, { status: 404 });
    }

    if (q.get("q")) {
      const docs = [];
      data.sets.forEach(s => s.tracks.forEach(t => docs.push({ n: s.n, who: s.who, a: t.a, s: t.s, words: new Set(norm(t.a + " " + t.s).split(" ")) })));
      data.sessions.forEach(s => s.tracks.forEach(t => docs.push({ post: s.url, words: new Set(norm(t.a + " " + t.s).split(" ")) })));
      const { hits, fixed } = search(q.get("q"), docs);
      const seen = new Set(), tracks = [];
      for (const h of hits) if (h.n && !seen.has(h.n + h.who) && tracks.length < 60) { seen.add(h.n + h.who); tracks.push({ n: h.n, who: h.who }); }
      return Response.json({ tracks, posts: [...new Set(hits.filter(h => h.post).map(h => h.post))], fixed });
    }

    // the public view: a count for each set, and who turns up where
    const artists = {};
    data.sets.forEach(s => s.tracks.forEach(t => { (artists[t.a] = artists[t.a] || []).includes(s.n + "|" + s.who) || artists[t.a].push(s.n + "|" + s.who); }));
    const pub = s => ({ n: s.n, who: s.who, title: s.title, url: s.url, count: s.tracks.length });
    return new Response(JSON.stringify({
      sets: data.sets.map(pub),
      sessions: data.sessions.map(s => ({ title: s.title, url: s.url, count: s.tracks.length })),
      artists
    }), { headers: { "content-type": "application/json", "cache-control": "public, s-maxage=1800" } });
  } catch (e) {
    return Response.json({ error: String(e.message || e) }, { status: 502 });
  }
};
