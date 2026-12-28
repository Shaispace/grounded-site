// The rug: one stone per visitor per day, kept in Netlify Blobs and cleared each new (London) day.
// GET  -> { count, stones: [{x, y, s}] }      POST {x, y, s} -> adds a stone, once per day per visitor,
// or moves theirs: the same visitor and the same s
import { getStore } from "@netlify/blobs";
import { createHash } from "node:crypto";

const day = () => new Date().toLocaleDateString("en-CA", { timeZone: "Europe/London" });
const MAX = 800;

export default async (req, context) => {
  const store = getStore("stones"), key = "day-" + day();
  const d = (await store.get(key, { type: "json" })) || { stones: [], who: [] };
  if (req.method === "POST") {
    let b = {};
    try { b = await req.json(); } catch (_) {}
    const x = Number(b.x), y = Number(b.y), s = Math.abs(Math.floor(Number(b.s) || 0)) % 1000;
    if (!(x >= 0 && x <= 1 && y >= 0 && y <= 1)) return Response.json({ error: "a stone needs a place on the rug" }, { status: 400 });
    // who: a one-way fingerprint of the visitor's address for today only, so nobody can fill the rug alone
    const who = createHash("sha256").update((context.ip || "") + key + (process.env.STONES_SALT || "shai-space")).digest("hex").slice(0, 16);
    const i = d.who.indexOf(who), own = i >= 0 && d.stones[i];
    if (own && own.s === s) { own.x = +x.toFixed(3); own.y = +y.toFixed(3); await store.setJSON(key, d); } // someone else at the same address keeps theirs where it is
    else if (i < 0 && d.stones.length < MAX) {
      // where it was left from: the visitor's city as Netlify reads it from their connection; nothing finer is kept
      const g = context.geo || {}, from = String(g.city || (g.country && g.country.name) || "").slice(0, 40);
      d.stones.push({ x: +x.toFixed(3), y: +y.toFixed(3), s, ...(from ? { from } : {}) });
      d.who.push(who);
      await store.setJSON(key, d);
    }
  }
  return Response.json({ count: d.stones.length, stones: d.stones }, { headers: { "cache-control": "no-store" } });
};
