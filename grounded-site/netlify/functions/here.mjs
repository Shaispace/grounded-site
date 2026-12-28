// Who's in the room right now. Each open page checks in with a random id it made up itself (no cookies,
// nothing about the person except the town
// their connection comes from, as Netlify reads it, gone when they are): every five minutes, or every twenty seconds when there are only a few of you.
// Each check-in is its own small entry filed under the five minutes it happened in, so many people checking
// in at once never overwrite each other; anyone not seen for about ten minutes drops out (leaving the page
// says goodbye straight away), and old entries are cleared as new ones come in.
// A nod: when two of you are in, pressing the other dot sends a nod, which their page shows once.
// POST {id, room: "room" | "members" | "mix-<id>", leave?, nod?: their dot} -> { dots: [short ids], from: { short id: town }, nods: [short ids] }
// GET ?room=room -> the dots, read only
import { getStore } from "@netlify/blobs";

const MAX = 300, SPAN = 5 * 60000;
const slot = t => Math.floor(t / SPAN);

// the room, the members' room, or one session or mix that's open full screen ("mix-" and its id)
const roomOf = r => r === "members" ? "members" : /^mix-[\w-]{1,24}$/.test(String(r || "")) ? String(r) : "room";

// a check-in's name ends in its town, so reading who's here never means opening each entry
const pack = t => Buffer.from(t).toString("base64url"), unpack = t => Buffer.from(t, "base64url").toString();

export default async (req, context) => {
  const q = new URL(req.url).searchParams;
  let b = {};
  if (req.method === "POST") { try { b = await req.json(); } catch (_) {} }
  const room = roomOf(b.room || q.get("room"));
  const store = getStore({ name: "here", consistency: "strong" }), now = slot(Date.now());
  const id = String(b.id || "").replace(/[^a-z0-9]/gi, "").slice(0, 12), dot = id.slice(0, 6);
  const keys = async m => (await store.list({ prefix: `${room}/${m}/` })).blobs.map(x => x.key);
  let nods = [];
  if (req.method === "POST" && id) {
    if (b.leave) for (const d of [0, 1]) for (const k of await keys(now - d)) { if (k.split("/")[2].split("~")[0] === id) await store.delete(k); }
    else {
      const g = context.geo || {}, town = String(g.city || (g.country && g.country.name) || "").slice(0, 40);
      await store.set(`${room}/${now}/${id}${town ? "~" + pack(town) : ""}`, "1");
      if (room.startsWith("mix-")) { for (const { key } of (await store.list({ prefix: room + "/" })).blobs) if (+key.split("/")[1] < now - 1) await store.delete(key); } // seldom visited, so tidy whatever was left
      else for (const k of await keys(now - 3)) await store.delete(k); // tidy a stretch nobody counts any more
      const to = String(b.nod || "").replace(/[^a-z0-9]/gi, "").slice(0, 6);
      if (to && to !== dot) await store.setJSON(`nod/${to}`, { from: dot, at: Date.now() });
      const got = await store.get(`nod/${dot}`, { type: "json" });
      if (got) { await store.delete(`nod/${dot}`); if (Date.now() - got.at < 90000) nods = [got.from]; }
    }
  }
  const seen = new Map();
  for (const d of [0, 1]) for (const k of await keys(now - d)) { const [who, town] = k.split("/")[2].split("~"); if (!seen.has(who)) seen.set(who, town ? unpack(town) : ""); }
  if (b.leave) seen.delete(id);
  const here = [...seen].slice(0, MAX), dots = here.map(([k]) => k.slice(0, 6)), from = Object.fromEntries(here.filter(([, t]) => t).map(([k, t]) => [k.slice(0, 6), t]));
  return Response.json({ dots, from, nods }, { headers: { "cache-control": "no-store" } });
};
