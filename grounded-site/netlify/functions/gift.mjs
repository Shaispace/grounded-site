// A month already paid for: months of membership left on the members page for whoever needs one.
// GET                      -> { left, all } for anyone: how many are waiting, and how many have ever been left
// GET ?mine                -> { months } for Reuben and Sami, signed in as the creator: every month, who paid (their own note) and its thank you
// POST { op: "take" }      -> one month's membership on this device: no card, no Patreon account, and it ends by itself
// POST { op: "thanks", note } -> one line back, once, from whoever took it. Only the creator can read it
// POST { op: "leave", many, by } and { op: "back", id } -> creator only: leave months, or take back one nobody has used
// Who paid is never sent to anyone but the creator. Kept in Netlify Blobs ("gifts"), all in one list.
import { getStore } from "@netlify/blobs";
import { memberFrom, makeCookie, JOIN_CENTS } from "../../lib/member.mjs";

const DAYS = 31, A_DAY = 5; // at most five are taken in a day, so one person can't clear the table
const HAD = "grounded_gift"; // remembers for a year that this device has had one
const store = () => getStore({ name: "gifts", consistency: "strong" });
const read = async () => (await store().get("months", { type: "json" })) || [];
const write = m => store().setJSON("months", m);
const rand = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => "abcdefghijkmnpqrstuvwxyz23456789"[b % 32]).join("");
const line = (v, n) => String(v ?? "").replace(/[\u0000-\u001F\u007F]+/g, " ").trim().slice(0, n);
const say = (x, status = 200, cookies = []) => { const r = Response.json(x, { status, headers: { "cache-control": "private, no-store" } }); cookies.forEach(c => r.headers.append("set-cookie", c)); return r; };
const had = req => (req.headers.get("cookie") || "").split(/;\s*/).includes(HAD + "=1");
const open = m => m.filter(x => !x.taken).length;

export default async (req) => {
  const url = new URL(req.url), me = memberFrom(req), owner = !!(me && me.creator);
  try {
    if (req.method !== "POST") {
      const months = await read();
      if (url.searchParams.has("mine")) return owner ? say({ months }) : say({ error: "not yours" }, 403);
      return say({ left: open(months), all: months.length, had: had(req) });
    }
    const from = req.headers.get("origin"); if (from && from !== url.origin) return say({ error: "from elsewhere" }, 403);
    let b; try { b = JSON.parse((await req.text()).slice(0, 4000)) || {}; } catch (_) { return say({ error: "unreadable" }, 400); }

    if (b.op === "take") {
      if (me) return say({ error: "already a member" }, 409);
      if (had(req)) return say({ error: "had one" }, 409);
      for (let go = 0; go < 4; go++) {
        const months = await read(), free = months.find(x => !x.taken), today = Date.now() - 864e5;
        if (!free) return say({ error: "none left" }, 410);
        if (months.filter(x => x.taken > today).length >= A_DAY) return say({ error: "tomorrow" }, 429);
        const claim = rand(12); free.taken = Date.now(); free.claim = claim;
        await write(months); await new Promise(r => setTimeout(r, 200 + Math.random() * 200));
        const now = (await read()).find(x => x.id === free.id); // two people reaching for the same one: the second takes the next
        if (now && now.claim === claim) return say({ yours: true, until: Date.now() + DAYS * 864e5 }, 200, [
          makeCookie({ id: "gift-" + free.id, name: "", cents: JOIN_CENTS, creator: false, gift: free.id }, DAYS),
          `${HAD}=1; Path=/; Max-Age=31536000; HttpOnly; Secure; SameSite=Lax`]);
      }
      return say({ error: "try again in a moment" }, 503);
    }
    if (b.op === "thanks") {
      const months = await read(), mine = me && me.gift && months.find(x => x.id === me.gift), note = line(b.note, 160);
      if (!mine) return say({ error: "not yours" }, 403);
      if (!note) return say({ error: "empty" }, 400);
      if (!mine.note) { mine.note = note; mine.noted = Date.now(); await write(months); }
      return say({ ok: true });
    }
    if (!owner) return say({ error: "not yours" }, 403);
    if (b.op === "leave") {
      const months = await read(), many = Math.min(12, Math.max(1, Math.floor(+b.many) || 1)), by = line(b.by, 80);
      if (open(months) + many > 60) return say({ error: "that's plenty for now" }, 400);
      for (let k = 0; k < many; k++) months.push({ id: rand(10), left: Date.now(), by });
      await write(months); return say({ months });
    }
    if (b.op === "back") { const months = (await read()).filter(x => x.id !== b.id || x.taken); await write(months); return say({ months }); }
    return say({ error: "nothing to do" }, 400);
  } catch (e) { return say({ error: "try again in a moment" }, 502); }
};
