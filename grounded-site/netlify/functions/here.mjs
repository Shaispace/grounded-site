// Who's in the room right now. Each open page checks in with a random id it made up itself (no cookies,
// nothing about the person): every five minutes, or every twenty seconds when there are only a few of you.
// Each check-in is its own small entry filed under the five minutes it happened in, so many people checking
// in at once never overwrite each other; anyone not seen for about ten minutes drops out (leaving the page
// says goodbye straight away), and old entries are cleared as new ones come in.
// A nod: when two of you are in, pressing the other dot sends a nod, which their page shows once.
// POST {id, room: "room" | "members" | "mix-<id>", leave?, nod?: their dot} -> { dots: [short ids], nods: [short ids] }
// GET ?room=room -> the dots, read only
import { getStore } from "@netlify/blobs";

const MAX = 300, SPAN = 5 * 60000;
const slot = t => Math.floor(t / SPAN);

// the room, the members' room, or one session or mix that's open full screen ("mix-" and its id)
const roomOf = r => r === "members" ? "members" : /^mix-[\w-]{1,24}$/.test(String(r || "")) ? String(r) : "room";

export default async (req) => {
  const q = new URL(req.url).searchParams;
  let b = {};
  if (req.method === "POST") { try { b = await req.json(); } catch (_) {} }
  const room = roomOf(b.room || q.get("room"));
  const store = getStore({ name: "here", consistency: "strong" }), now = slot(Date.now());
  const id = String(b.id || "").replace(/[^a-z0-9]/gi, "").slice(0, 12), dot = id.slice(0, 6);
  const keys = async m => (await store.list({ prefix: `${room}/${m}/` })).blobs.map(x => x.key);
  let nods = [];
  if (req.method === "POST" && id) {
    if (b.leave) await Promise.all([0, 1].map(d => store.delete(`${room}/${now - d}/${id}`)));
    else {
      await store.set(`${room}/${now}/${id}`, "1");
      if (room.startsWith("mix-")) { for (const { key } of (await store.list({ prefix: room + "/" })).blobs) if (+key.split("/")[1] < now - 1) await store.delete(key); } // seldom visited, so tidy whatever was left
      else for (const k of await keys(now - 3)) await store.delete(k); // tidy a stretch nobody counts any more
      const to = String(b.nod || "").replace(/[^a-z0-9]/gi, "").slice(0, 6);
      if (to && to !== dot) await store.setJSON(`nod/${to}`, { from: dot, at: Date.now() });
      const got = await store.get(`nod/${dot}`, { type: "json" });
      if (got) { await store.delete(`nod/${dot}`); if (Date.now() - got.at < 90000) nods = [got.from]; }
    }
  }
  const seen = new Set();
  for (const d of [0, 1]) for (const k of await keys(now - d)) seen.add(k.split("/")[2]);
  if (b.leave) seen.delete(id);
  const dots = [...seen].slice(0, MAX).map(k => k.slice(0, 6));
  return Response.json({ dots, nods }, { headers: { "cache-control": "no-store" } });
};
