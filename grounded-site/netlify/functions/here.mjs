// Who's in the room right now: each open page checks in once a minute with a random id it made up itself
// (no cookies, nothing about the person). Each check-in is its own small entry filed under the minute it
// happened, so many people checking in at once never overwrite each other; anyone not seen for about
// two minutes drops out, and old minutes are cleared away as new ones come in.
// POST {id, room: "room" | "members", leave?} -> { dots: [short ids] }   GET ?room=room -> the same, read only
import { getStore } from "@netlify/blobs";

const MAX = 300;
const minute = t => Math.floor(t / 60000);

export default async (req) => {
  const q = new URL(req.url).searchParams;
  let b = {};
  if (req.method === "POST") { try { b = await req.json(); } catch (_) {} }
  const room = (b.room || q.get("room")) === "members" ? "members" : "room";
  const store = getStore({ name: "here", consistency: "strong" }), now = minute(Date.now());
  const id = String(b.id || "").replace(/[^a-z0-9]/gi, "").slice(0, 12);
  const keys = async m => (await store.list({ prefix: `${room}/${m}/` })).blobs.map(x => x.key);
  if (req.method === "POST" && id) {
    if (b.leave) await Promise.all([0, 1, 2].map(d => store.delete(`${room}/${now - d}/${id}`)));
    else {
      await store.set(`${room}/${now}/${id}`, "1");
      for (const k of await keys(now - 4)) await store.delete(k); // tidy a minute nobody counts any more
    }
  }
  const seen = new Set();
  for (const d of [0, 1, 2]) for (const k of await keys(now - d)) seen.add(k.split("/")[2]);
  if (b.leave) seen.delete(id);
  const dots = [...seen].slice(0, MAX).map(k => k.slice(0, 6));
  return Response.json({ dots }, { headers: { "cache-control": "no-store" } });
};
