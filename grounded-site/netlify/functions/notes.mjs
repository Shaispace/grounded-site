// The notebook: short notes from listeners, read by Reuben or Sami before they appear.
// GET                       -> { notes } the approved notes, newest first
// POST {text, about, name}  -> keeps a note to be read (three a day from any one connection)
// With the UPLOADER_KEY in an x-key header:
// GET ?pending=1            -> { pending, notes }
// POST ?approve=<id>        -> moves a note into the notebook
// POST ?remove=<id>         -> deletes a note, waiting or approved
// Kept in Netlify Blobs ("notes"). Only the city Netlify reads from the connection is kept, nothing finer.
import { getStore } from "@netlify/blobs";
import { createHash, randomUUID } from "node:crypto";

const clean = (v, n) => String(v ?? "").replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, "").replace(/\n{3,}/g, "\n\n").trim().slice(0, n);
const today = () => new Date().toISOString().slice(0, 10);

export default async (req, context) => {
  const store = getStore("notes"), q = new URL(req.url).searchParams;
  const admin = !!process.env.UPLOADER_KEY && req.headers.get("x-key") === process.env.UPLOADER_KEY;
  const get = async k => (await store.get(k, { type: "json" })) || [];
  try {
    if (admin && req.method === "POST" && (q.get("approve") || q.get("remove"))) {
      const pending = await get("pending"), notes = await get("approved");
      const id = q.get("approve") || q.get("remove");
      const note = pending.find(n => n.id === id);
      if (q.get("approve") && note) {
        await store.setJSON("approved", [{ ...note, at: new Date().toISOString() }, ...notes].slice(0, 1000));
      }
      if (q.get("remove")) await store.setJSON("approved", notes.filter(n => n.id !== id));
      await store.setJSON("pending", pending.filter(n => n.id !== id));
      return Response.json({ ok: true });
    }
    if (admin && q.has("pending")) return Response.json({ pending: await get("pending"), notes: await get("approved") });

    if (req.method === "POST") {
      let b = {};
      try { b = await req.json(); } catch (_) {}
      const text = clean(b.text, 700);
      if (text.length < 10) return Response.json({ error: "a few more words, please" }, { status: 400 });
      if (/https?:\/\/|www\./i.test(text)) return Response.json({ error: "no links in the notebook, please" }, { status: 400 });
      // three notes a day from any one connection, counted with a one-way fingerprint that changes daily
      const who = createHash("sha256").update((context.ip || "") + today() + (process.env.STONES_SALT || "shai-space")).digest("hex").slice(0, 16);
      const count = (await store.get("count-" + today(), { type: "json" })) || {};
      if ((count[who] || 0) >= 3) return Response.json({ error: "that's three today — come back tomorrow" }, { status: 429 });
      count[who] = (count[who] || 0) + 1;
      await store.setJSON("count-" + today(), count);
      const g = context.geo || {};
      const pending = await get("pending");
      if (pending.length >= 500) return Response.json({ error: "the notebook is full for now — try again soon" }, { status: 503 });
      pending.push({ id: randomUUID(), text, about: clean(b.about, 80), name: clean(b.name, 40),
        place: clean(g.city || (g.country && g.country.name) || "", 40), sent: new Date().toISOString() });
      await store.setJSON("pending", pending);
      return Response.json({ ok: true });
    }
    const notes = (await get("approved")).map(({ id, text, about, name, place, at }) => ({ id, text, about, name, place, at }));
    return Response.json({ notes }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    return Response.json({ error: "the notebook couldn't open just now" }, { status: 502 });
  }
};
