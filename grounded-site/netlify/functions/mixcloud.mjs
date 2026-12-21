// Mixcloud helper for the listening-session uploader on Reuben's Mac.
// It never touches the audio: it connects Mixcloud once, and gives the uploader each session's
// title, description, tags, tracklist and picture from Patreon.
// Needs on Netlify: UPLOADER_KEY (any long phrase you make up) and either MIXCLOUD_TOKEN (a personal access token,
// read and write) or MIXCLOUD_CLIENT_ID + MIXCLOUD_CLIENT_SECRET for the connect link,
// plus the four PATREON_ values the site already uses. Everything except "connect" needs the key.
import { getStore } from "@netlify/blobs";

const API = "https://www.patreon.com/api/oauth2/v2";
const SELF = "https://grounded-site.netlify.app/.netlify/functions/mixcloud";
const HOUR = 3600 * 1000;

// ---- Patreon (same tokens as patreon.mjs, kept in the same store) ----
async function ptokens(store) {
  const saved = await store.get("tokens", { type: "json" });
  return saved || { access: process.env.PATREON_ACCESS_TOKEN, refresh: process.env.PATREON_REFRESH_TOKEN };
}
async function prefresh(store, t) {
  const q = new URLSearchParams({ grant_type: "refresh_token", refresh_token: t.refresh,
    client_id: process.env.PATREON_CLIENT_ID, client_secret: process.env.PATREON_CLIENT_SECRET });
  const r = await fetch("https://www.patreon.com/api/oauth2/token?" + q, { method: "POST" });
  if (!r.ok) throw new Error("patreon token refresh failed: " + r.status);
  const j = await r.json();
  const next = { access: j.access_token, refresh: j.refresh_token || t.refresh };
  await store.setJSON("tokens", next);
  return next;
}
async function pcall(store, url) {
  let t = await ptokens(store);
  let r = await fetch(url, { headers: { Authorization: "Bearer " + t.access } });
  if (r.status === 401) { t = await prefresh(store, t); r = await fetch(url, { headers: { Authorization: "Bearer " + t.access } }); }
  if (!r.ok) throw new Error("patreon " + r.status);
  return r.json();
}

const isSession = t => !(/\bgrounded\s*\d{2,3}\b/i.test(t) && !/\blive\b/i.test(t));

const decode = s => s.replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&rsquo;|&#x27;/g, "’")
  .replace(/&lsquo;/g, "‘").replace(/&ldquo;|&rdquo;/g, '"').replace(/&ndash;/g, "–").replace(/&mdash;/g, "—").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
// Patreon's HTML to plain text that keeps its paragraphs and line breaks.
const lines = html => decode(String(html || "").replace(/<br\s*\/?>/gi, "\n").replace(/<\/(p|div|li|h\d)>/gi, "\n")
  .replace(/<[^>]+>/g, "")).replace(/\s+(?=\(?(?:\d{1,2}:)?\d{1,2}:\d{2}\)?\s*[-–—.)]\s)/g, "\n")
  .split("\n").map(l => l.replace(/[ \t]+/g, " ").trim());

async function posts(store) {
  const cached = await store.get("mixcloud-posts-v1", { type: "json" });
  if (cached && Date.now() - cached.at < HOUR) return cached.posts;
  const camps = await pcall(store, API + "/campaigns");
  let url = API + "/campaigns/" + camps.data[0].id + "/posts?page%5Bcount%5D=100&fields%5Bpost%5D=title,content,url,published_at";
  const out = [];
  while (url && out.length < 1000) {
    const page = await pcall(store, url);
    for (const p of page.data) {
      const a = p.attributes;
      if (!a.title || !isSession(a.title)) continue;
      out.push({ id: p.id, title: a.title.trim(), date: a.published_at, content: a.content || "",
        url: a.url && a.url.startsWith("http") ? a.url : "https://www.patreon.com" + (a.url || "") });
    }
    url = page.links && page.links.next;
  }
  out.sort((x, y) => String(y.date).localeCompare(String(x.date)));
  await store.setJSON("mixcloud-posts-v1", { at: Date.now(), posts: out });
  return out;
}

// ---- turning a post into a Mixcloud show ----
const TIME = /^\(?((?:\d{1,2}:)?\d{1,2}:\d{2})\)?\s*[-–—.)]?\s*(.+)$/;
const secs = t => t.split(":").map(Number).reduce((a, n) => a * 60 + n, 0);

function tracklist(ls) {
  const sections = [], rest = [];
  for (const l of ls) {
    const m = l.match(TIME);
    let artist = "", song = "";
    if (m) {
      const parts = m[2].split(/\s+[-–—]\s+/);
      const by = m[2].match(/^(.+)\s+by\s+(.+)$/i);
      if (parts.length >= 2) { artist = parts[0]; song = parts.slice(1).join(" - "); }
      else if (by) { song = by[1]; artist = by[2]; }
    }
    if (artist && song && sections.length < 100) {
      sections.push({ start: secs(m[1]), artist: artist.trim().slice(0, 200), song: song.trim().slice(0, 200) });
    } else rest.push(l);
  }
  return { sections, rest };
}

function describe(rest) {
  const text = rest.join("\n").replace(/\n{3,}/g, "\n\n").replace(/^\s*(tracklist|track list)\s*:?\s*$/gim, "").trim();
  if (text.length <= 1000) return text;
  const cut = text.slice(0, 1000);
  const end = Math.max(cut.lastIndexOf("\n"), cut.lastIndexOf(". "));
  return (end > 500 ? cut.slice(0, end + 1) : cut.slice(0, 997) + "…").trim();
}

// Genres to look for in the title and notes, in the order they should win.
const GENRES = ["spiritual jazz", "jazz", "soul", "dub", "reggae", "ambient", "drone", "experimental", "electronic", "house",
  "deep house", "techno", "broken beat", "hip hop", "r&b", "funk", "disco", "afrobeat", "highlife", "amapiano", "gqom",
  "jungle", "drum and bass", "garage", "grime", "dancehall", "folk", "gospel", "classical", "minimal", "downtempo",
  "brazilian", "latin", "balearic", "world", "field recordings", "improvisation", "neo soul", "leftfield"];

function tagsFor(post, text) {
  const hay = (post.title + "\n" + text).toLowerCase();
  const tags = [];
  for (const m of hay.matchAll(/#([a-z][a-z0-9&]+)/g)) if (!tags.includes(m[1])) tags.push(m[1]);
  for (const g of GENRES) if (new RegExp("\\b" + g.replace(/[&]/g, "\\&") + "\\b").test(hay) && !tags.some(t => t.includes(g) || g.includes(t))) tags.push(g);
  const out = tags.slice(0, 3);
  for (const t of ["listening session", "Shai Space", "Peckham"]) if (out.length < 5) out.push(t);
  return out.slice(0, 5);
}

async function picture(post) {
  const inBody = (post.content.match(/<img[^>]+src="([^"]+)"/i) || [])[1];
  if (inBody) return { url: decode(inBody), from: "patreon post" };
  try {
    const r = await fetch(post.url, { headers: { "user-agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15", "accept-language": "en-GB" }, signal: AbortSignal.timeout(5000) });
    const html = await r.text();
    const og = (html.match(/<meta[^>]+property="og:image"[^>]+content="([^"]+)"/i) || html.match(/<meta[^>]+content="([^"]+)"[^>]+property="og:image"/i) || [])[1];
    if (og) return { url: decode(og), from: "patreon post" };
  } catch {}
  return null;
}

async function show(post) {
  const ls = lines(post.content);
  const { sections, rest } = tracklist(ls);
  const description = describe(rest);
  return { id: post.id, name: post.title.slice(0, 100), patreon: post.url, date: post.date,
    description, tags: tagsFor(post, rest.join("\n")), sections, picture: await picture(post) };
}
function counted(s) {
  return { ...s, tagCount: s.tags.length, sectionCount: s.sections.length, pictureUrl: s.picture ? s.picture.url : "" };
}

// Which session an audio file is: the post whose title shares the artist's name with the file name.
// Generic words (grounded, live, listening session…) and dates don't count, except to choose between
// two sessions by the same artist.
const MONTHS = "jan|january|feb|february|mar|march|apr|april|may|jun|june|jul|july|aug|august|sep|sept|september|oct|october|nov|november|dec|december";
const isDate = w => /^\d{1,2}(st|nd|rd|th)?$/.test(w) || /^(19|20)\d\d$/.test(w) || new RegExp("^(" + MONTHS + ")$").test(w);
const STOP = /^(wav|mp3|m4a|aif|aiff|flac|final|master|mix|set|the|and|at|with|live|shai|space|grounded|listening|session|sessions|tracklist|recording|recorded|guest|full|v\d|edit)$/;
const tokens = s => String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
  .replace(/\.[a-z0-9]{2,4}$/, "").split(/[^a-z0-9]+/).filter(w => w.length > 1);
const nameWords = s => tokens(s).filter(w => !STOP.test(w) && !isDate(w));
const dateWords = s => tokens(s).filter(isDate);
function best(all, file) {
  const fn = nameWords(file), fd = dateWords(file);
  if (!fn.length) return null;
  let top = null, score = 0;
  for (const p of all) {
    const tn = nameWords(p.title);
    if (!tn.length) continue;
    const name = fn.filter(w => tn.includes(w)).length / Math.min(fn.length, tn.length);
    if (name < 0.5) continue;
    const td = dateWords(p.title);
    const s = name + 0.1 * fd.filter(w => td.includes(w)).length;
    if (s > score) { top = p; score = s; }
  }
  return top;
}

// ---- Mixcloud connection ----
const page = (title, body) => new Response(`<!doctype html><meta charset="utf-8"><title>${title}</title>
<body style="background:#f0ece3;color:#141210;font:italic 22px/1.4 'EB Garamond',Georgia,serif;padding:12vh 10vw">
<p style="font:700 14px Arial,sans-serif;text-transform:uppercase">grounded · mixcloud</p><p>${body}</p>`, { headers: { "content-type": "text/html; charset=utf-8" } });

export default async (req) => {
  const u = new URL(req.url), q = u.searchParams;
  const store = getStore("patreon");
  const key = req.headers.get("x-key") || q.get("key") || "";
  const okKey = process.env.UPLOADER_KEY && key === process.env.UPLOADER_KEY;
  try {
    // 1. Connect: /mixcloud?connect=1&key=… sends you to Mixcloud to say yes.
    if (q.has("connect")) {
      if (!okKey) return page("No", "That key doesn’t match UPLOADER_KEY on Netlify.");
      const state = crypto.randomUUID();
      await store.setJSON("mixcloud-state", { state, at: Date.now() });
      return Response.redirect("https://www.mixcloud.com/oauth/authorize/?" + new URLSearchParams({
        response_type: "code", client_id: process.env.MIXCLOUD_CLIENT_ID, redirect_uri: SELF, state }), 302);
    }
    // 2. Mixcloud comes back here with a code.
    if (q.has("code")) {
      const saved = await store.get("mixcloud-state", { type: "json" });
      if (!saved || saved.state !== q.get("state") || Date.now() - saved.at > 15 * 60 * 1000) return page("No", "That link has expired. Start again from the connect link.");
      const r = await fetch("https://www.mixcloud.com/oauth/access_token/", { method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ grant_type: "authorization_code", code: q.get("code"), redirect_uri: SELF,
          client_id: process.env.MIXCLOUD_CLIENT_ID, client_secret: process.env.MIXCLOUD_CLIENT_SECRET }) });
      const j = await r.json().catch(() => ({}));
      if (!j.access_token) return page("No", "Mixcloud didn’t give a token (" + r.status + "). Check the client id, secret and redirect address.");
      await store.setJSON("mixcloud-token", { token: j.access_token, at: Date.now() });
      await store.delete("mixcloud-state");
      return page("Connected", "Mixcloud is connected. You can close this and run the uploader.");
    }
    if (!okKey) return Response.json({ error: "key" }, { status: 401 });

    // The uploader's calls, all with the key.
    if (q.has("token")) {
      const t = await store.get("mixcloud-token", { type: "json" });
      const token = (t && t.token) || process.env.MIXCLOUD_TOKEN;
      return token ? Response.json({ token }) : Response.json({ error: "not connected" }, { status: 404 });
    }
    if (q.has("done") && req.method === "POST") {
      const b = await req.json();
      const links = (await store.get("mixcloud-links", { type: "json" })) || {};
      links[String(b.patreon)] = { mixcloud: String(b.mixcloud), at: Date.now() };
      await store.setJSON("mixcloud-links", links);
      return Response.json({ ok: true });
    }
    if (q.has("links")) return Response.json((await store.get("mixcloud-links", { type: "json" })) || {});

    const all = await posts(store);
    const done = (await store.get("mixcloud-links", { type: "json" })) || {};
    if (q.has("match")) {
      const p = q.get("id") ? all.find(x => x.id === q.get("id")) : best(all, q.get("match"));
      if (!p) return Response.json({ found: false });
      return Response.json({ found: true, uploaded: done[p.url] ? done[p.url].mixcloud : "", ...counted(await show(p)) });
    }
    // A numbered menu as plain text, for picking a session by hand.
    if (q.has("menu")) {
      return new Response(all.slice(0, 60).map(x => x.id + "\t" + x.title + (done[x.url] ? "  (on mixcloud)" : "")).join("\n") + "\n",
        { headers: { "content-type": "text/plain; charset=utf-8" } });
    }
    return Response.json(all.map(x => ({ id: x.id, name: x.title, date: x.date, uploaded: done[x.url] ? done[x.url].mixcloud : "" })));
  } catch (e) {
    return Response.json({ error: String(e.message || e) }, { status: 502 });
  }
};
