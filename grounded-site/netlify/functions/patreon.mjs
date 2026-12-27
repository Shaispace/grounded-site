// Lists Shai Space's Patreon posts for the site: titles, dates and links for all,
// a short excerpt only for public posts, so members-only content stays on Patreon.
// Needs four environment variables on Netlify: PATREON_CLIENT_ID, PATREON_CLIENT_SECRET,
// PATREON_ACCESS_TOKEN, PATREON_REFRESH_TOKEN. Refreshed tokens are kept in Netlify Blobs.
import { getStore } from "@netlify/blobs";
import { onSite } from "../../lib/patreon.mjs";

const API = "https://www.patreon.com/api/oauth2/v2";
const HOUR = 3600 * 1000;

async function tokens(store) {
  const saved = await store.get("tokens", { type: "json" });
  return saved || { access: process.env.PATREON_ACCESS_TOKEN, refresh: process.env.PATREON_REFRESH_TOKEN };
}

async function refresh(store, t) {
  const q = new URLSearchParams({ grant_type: "refresh_token", refresh_token: t.refresh,
    client_id: process.env.PATREON_CLIENT_ID, client_secret: process.env.PATREON_CLIENT_SECRET });
  const r = await fetch("https://www.patreon.com/api/oauth2/token?" + q, { method: "POST" });
  if (!r.ok) throw new Error("token refresh failed: " + r.status);
  const j = await r.json();
  const next = { access: j.access_token, refresh: j.refresh_token || t.refresh };
  await store.setJSON("tokens", next);
  return next;
}

async function call(store, url) {
  let t = await tokens(store);
  let r = await fetch(url, { headers: { Authorization: "Bearer " + t.access } });
  if (r.status === 401) { t = await refresh(store, t); r = await fetch(url, { headers: { Authorization: "Bearer " + t.access } }); }
  if (!r.ok) throw new Error("patreon " + r.status);
  return r.json();
}

// Sorts posts by their titles. Grounded episodes ("… | Grounded 052") are left out: the site already has them.
const kindOf = t => {
  if (/\bgrounded\s*\d{2,3}\b/i.test(t) && !/\blive\b/i.test(t)) return "grounded";
  if (/guest mix|\bmix\b/i.test(t)) return "guest mix";
  if (/grounded live|session|shai by day|live at|live from|recorded at|live vocal/i.test(t)) return "listening session";
  return "from patreon";
};
const plain = html => String(html || "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();

// Every post, with its full text kept on the server only (for search: tracklists, genres, notes).
async function allPosts(store) {
  const cached = await store.get("posts-full-v2", { type: "json" });
  if (cached && Date.now() - cached.at < HOUR) return cached.posts;
  try {
    const camps = await call(store, API + "/campaigns");
    const id = camps.data[0].id;
    let url = API + "/campaigns/" + id + "/posts?page%5Bcount%5D=100&fields%5Bpost%5D=title,content,url,published_at,is_public,embed_url";
    const out = [];
    while (url && out.length < 1000) {
      const page = await call(store, url);
      for (const p of page.data) {
        const a = p.attributes, text = plain(a.content);
        out.push({ title: a.title, url: a.url && a.url.startsWith("http") ? a.url : "https://www.patreon.com" + (a.url || ""),
          date: a.published_at, public: !!a.is_public, kind: kindOf(a.title || ""),
          excerpt: a.is_public ? text.slice(0, 220) : "", embed: a.embed_url || null,
          episode: ((a.title || "").match(/\b(\d{3})\b/) || [])[1] || null,
          text: ((a.title || "") + " " + text).toLowerCase() });
      }
      url = page.links && page.links.next;
    }
    out.sort((x, y) => String(y.date).localeCompare(String(x.date)));
    await store.setJSON("posts-full-v2", { at: Date.now(), posts: out });
    return out;
  } catch (e) {
    if (cached) return cached.posts;
    throw e;
  }
}

// GET /.netlify/functions/patreon         -> the list of posts for the site (no members' text)
// GET /.netlify/functions/patreon?q=words -> which Grounded episodes and posts mention those words,
//                                            searched on the server so tracklists stay private
export default async (req) => {
  const store = getStore("patreon");
  try {
    const posts = (await allPosts(store)).filter(p => onSite({ id: (String(p.url).match(/(\d+)\/?$/) || [])[1] })); // a post's address ends in its id
    const q = (new URL(req.url).searchParams.get("q") || "").toLowerCase().trim();
    if (q) {
      const words = q.split(/\s+/).filter(Boolean).slice(0, 6);
      const hits = posts.filter(p => words.every(w => p.text.includes(w)));
      return Response.json({
        episodes: [...new Set(hits.filter(p => p.kind === "grounded" && p.episode).map(p => p.episode))],
        posts: hits.filter(p => p.kind !== "grounded").map(p => p.url)
      });
    }
    return Response.json(posts.filter(p => p.kind !== "grounded").map(({ text, episode, ...p }) => p.public ? p : { ...p, embed: null }), { headers: { "cache-control": "public, s-maxage=1800" } }); // members' audio links stay private; kept for half an hour so each visit doesn't ask Patreon again
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e.message || e) }), { status: 502, headers: { "content-type": "application/json" } });
  }
};
