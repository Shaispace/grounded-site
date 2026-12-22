// Tracklists for every Grounded set and listening session, read from Shai Space's Patreon posts.
//
// GET /.netlify/functions/tracklists            -> for the site: each set's first five tracks, how many there are,
//                                                  and which artists turn up in which sets (names only)
// GET /.netlify/functions/tracklists?q=words     -> sets whose full tracklists match, forgiving of spelling
//                                                  ("stevie wander" finds Stevie Wonder)
// GET /.netlify/functions/tracklists?export=csv  -> every tracklist in full as a spreadsheet; needs the
//                                                  UPLOADER_KEY (as ?key= or an x-key header)
// Uses the same Patreon settings on Netlify as the rest of the site. Read fresh at most once an hour.
import { getStore } from "@netlify/blobs";
import { everyPost, tracksIn } from "../../lib/patreon.mjs";

const HOUR = 3600 * 1000;
const STOP = /^(grounded|deep|listening|set|sets|session|sessions|live|tracklist|full|the|with|at|shai|space|mix|guest|from|and|a|of|in|part)$/;
const slugWords = s => String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/[^a-z0-9]+/).filter(Boolean);
const who = title => slugWords(String(title).split("|")[0]).filter(w => !STOP.test(w) && !/^\d+$/.test(w))[0] || "";
const episode = title => (String(title).match(/grounded\s*(?:no\.?\s*|#\s*)?(\d{2,3})\b/i) || [])[1];
const isEpisode = title => !!episode(title) && !/\blive\b/i.test(title);

async function build(store) {
  const cached = await store.get("tracklists-v1", { type: "json" });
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
    await store.setJSON("tracklists-v1", data);
    return data;
  } catch (e) {
    if (cached) return cached;
    throw e;
  }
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
  const out = new Map(), m = slack(w);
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

    if (q.get("q")) {
      const docs = [];
      data.sets.forEach(s => s.tracks.forEach(t => docs.push({ n: s.n, who: s.who, a: t.a, s: t.s, words: new Set(norm(t.a + " " + t.s).split(" ")) })));
      data.sessions.forEach(s => s.tracks.forEach(t => docs.push({ post: s.url, words: new Set(norm(t.a + " " + t.s).split(" ")) })));
      const { hits, fixed } = search(q.get("q"), docs);
      const seen = new Set(), tracks = [];
      for (const h of hits) if (h.n && !seen.has(h.n + h.who) && tracks.length < 60) { seen.add(h.n + h.who); tracks.push({ n: h.n, who: h.who, a: h.a, s: h.s }); }
      return Response.json({ tracks, posts: [...new Set(hits.filter(h => h.post).map(h => h.post))], fixed });
    }

    // the public view: five tracks each, a count, and who turns up where
    const artists = {};
    data.sets.forEach(s => s.tracks.forEach(t => { (artists[t.a] = artists[t.a] || []).includes(s.n + "|" + s.who) || artists[t.a].push(s.n + "|" + s.who); }));
    const pub = s => ({ n: s.n, who: s.who, title: s.title, url: s.url, count: s.tracks.length, first: s.tracks.slice(0, 5) });
    return new Response(JSON.stringify({
      sets: data.sets.map(pub),
      sessions: data.sessions.map(s => ({ title: s.title, url: s.url, count: s.tracks.length })),
      artists
    }), { headers: { "content-type": "application/json", "cache-control": "public, s-maxage=1800" } });
  } catch (e) {
    return Response.json({ error: String(e.message || e) }, { status: 502 });
  }
};
