// Shared by the site's functions: Patreon's API with the creator's tokens (refreshed tokens kept in Netlify Blobs),
// Patreon's HTML turned into lines, and tracklist lines read into tracks.
const API = "https://www.patreon.com/api/oauth2/v2";
export const MIXES_KEY = "mixes-v8"; // where the finished list of members' mixes is kept, for the mixes and shared crates

async function tokens(store) {
  const saved = await store.get("tokens", { type: "json" });
  return saved || { access: process.env.PATREON_ACCESS_TOKEN, refresh: process.env.PATREON_REFRESH_TOKEN };
}
async function refresh(store, t) {
  const q = new URLSearchParams({ grant_type: "refresh_token", refresh_token: t.refresh,
    client_id: process.env.PATREON_CLIENT_ID, client_secret: process.env.PATREON_CLIENT_SECRET });
  const r = await fetch("https://www.patreon.com/api/oauth2/token?" + q, { method: "POST" });
  if (!r.ok) throw new Error("patreon token refresh failed: " + r.status);
  const j = await r.json();
  const next = { access: j.access_token, refresh: j.refresh_token || t.refresh };
  await store.setJSON("tokens", next);
  return next;
}
export async function call(store, url) {
  let t = await tokens(store);
  let r = await fetch(url, { headers: { Authorization: "Bearer " + t.access } });
  if (r.status === 401) { t = await refresh(store, t); r = await fetch(url, { headers: { Authorization: "Bearer " + t.access } }); }
  if (!r.ok) throw new Error("patreon " + r.status);
  return r.json();
}
// Posts Reuben has taken off the site. They stay on Patreon and Mixcloud; take an id out of this list to bring one back.
const OFF = new Set(["147267601", "148759930", "125379136", "158244877"]); // Worldwide FM Takeover: Neue Grafik; Reuben (Shai-lo) & Sami Hayes. K15 Listening Session Preview. Worldwide FM with Reuben & Sami, 8th May 2026
export const onSite = p => !OFF.has(String(p.id));
// Every post on the campaign, with its HTML. store = getStore("patreon").
export async function everyPost(store) {
  const camps = await call(store, API + "/campaigns");
  let url = API + "/campaigns/" + camps.data[0].id + "/posts?page%5Bcount%5D=100&fields%5Bpost%5D=title,content,url,published_at,is_public";
  const out = [];
  while (url && out.length < 2000) {
    const page = await call(store, url);
    for (const p of page.data) {
      const a = p.attributes;
      out.push({ id: p.id, title: (a.title || "").trim(), content: a.content || "", date: a.published_at, public: !!a.is_public,
        url: a.url && a.url.startsWith("http") ? a.url : "https://www.patreon.com" + (a.url || "") });
    }
    url = page.links && page.links.next;
  }
  return out.filter(onSite);
}

export const decode = s => s.replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&rsquo;|&#x27;/g, "’")
  .replace(/&lsquo;/g, "‘").replace(/&ldquo;|&rdquo;/g, '"').replace(/&ndash;/g, "–").replace(/&mdash;/g, "—").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
// Patreon's HTML to plain lines, keeping its paragraphs and line breaks; a run of "00:00 - …" in one paragraph is split up.
export const lines = html => decode(String(html || "").replace(/<br\s*\/?>/gi, "\n").replace(/<\/(p|div|li|h\d)>/gi, "\n")
  .replace(/<[^>]+>/g, "")).replace(/\s+(?=\(?(?:\d{1,2}:)?\d{1,2}:\d{2}\)?\s*[-–—.)]\s)/g, "\n")
  .split("\n").map(l => l.replace(/[ \t]+/g, " ").trim());

const TIME = /^\(?((?:\d{1,2}:)?\d{1,2}:\d{2})\)?\s*[-–—.:)]?\s*(.+)$/;
const NUM = /^(?:\d{1,2}[.)]|[-•*·])\s*(.+)$/;
const secs = t => t.split(":").map(Number).reduce((a, n) => a * 60 + n, 0);
function split(text) { // "Artist - Song", "Artist – Song (Label)" or "Song by Artist"
  const parts = text.split(/\s+[-–—]\s+/);
  if (parts.length >= 2) return { a: parts[0].trim(), s: parts.slice(1).join(" - ").trim() };
  const by = text.match(/^(.+?)\s+by\s+(.+)$/i);
  if (by) return { a: by[2].trim(), s: by[1].trim() };
  return null;
}
// Reads the tracks out of a post: lines with a timestamp anywhere, and plain "Artist - Song" lines under a "tracklist" heading.
export function tracksIn(html) {
  const out = []; let inList = false;
  for (const l of lines(html)) {
    if (!l) continue;
    if (/^(full\s+)?track\s?list(ing)?\b/i.test(l)) { inList = true; continue; }
    const m = l.match(TIME);
    let t = null, body = null;
    if (m) { t = secs(m[1]); body = m[2]; }
    else if (inList) { const n = l.match(NUM); body = n ? n[1] : l; }
    if (!body) continue;
    const st = split(body.replace(/^["“]|["”]$/g, ""));
    if (st && st.a.length < 150 && st.s.length < 200) out.push({ t, a: st.a, s: st.s });
    else if (inList && !m && out.length) inList = false; // the list has ended
  }
  return out.slice(0, 120);
}
