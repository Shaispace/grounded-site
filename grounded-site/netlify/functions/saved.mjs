// Saved sessions and crates.
// GET                 -> { kept, crates } for the member who's signed in (401 for anyone else)
// POST { op, … }      -> makes one change and gives the whole list back (see lib/saved.mjs)
// GET ?crate=<link>   -> a shared crate, for anyone with its link
import { memberFrom } from "../../lib/member.mjs";
import { read, change, shared } from "../../lib/saved.mjs";

const say = (x, status = 200) => Response.json(x, { status, headers: { "cache-control": "private, no-store" } });

export default async (req) => {
  const link = new URL(req.url).searchParams.get("crate");
  try {
    if (link !== null) { const c = await shared(link); return c ? say(c) : say({ error: "put away" }, 404); }
    const m = memberFrom(req); if (!m) return say({ error: "for members" }, 401);
    if (req.method === "POST") { let b; try { b = JSON.parse((await req.text()).slice(0, 60000)); } catch (_) { return say({ error: "unreadable" }, 400); }
      try { return say(await change(m, b || {})); } catch (e) { return say({ error: String(e.message || e) }, 400); } }
    return say(await read(m.id));
  } catch (e) { return say({ error: "try again in a moment" }, 502); }
};
