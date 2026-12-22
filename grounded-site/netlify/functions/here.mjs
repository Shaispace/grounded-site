// Who's in the room right now: each open page checks in once a minute with a random id it made up itself
// (no cookies, nothing about the person). Ids not seen for two minutes drop out.
// POST {id, room: "room" | "members"} -> { dots: [short ids, newest last] }   GET ?room=room -> the same, read only
import { getStore } from "@netlify/blobs";

const STALE = 130 * 1000, MAX = 300;

export default async (req) => {
  const q = new URL(req.url).searchParams;
  let b = {};
  if (req.method === "POST") { try { b = await req.json(); } catch (_) {} }
  const room = (b.room || q.get("room")) === "members" ? "members" : "room";
  const store = getStore("here"), key = "now-" + room, now = Date.now();
  const d = (await store.get(key, { type: "json" })) || {};
  for (const k of Object.keys(d)) if (now - d[k] > STALE) delete d[k];
  const id = String(b.id || "").replace(/[^a-z0-9]/gi, "").slice(0, 12);
  if (req.method === "POST" && id && (d[id] || Object.keys(d).length < MAX)) {
    d[id] = now;
    if (b.leave) delete d[id];
    await store.setJSON(key, d);
  }
  const dots = Object.entries(d).sort((x, y) => x[1] - y[1]).map(([k]) => k.slice(0, 6));
  return Response.json({ dots }, { headers: { "cache-control": "no-store" } });
};
