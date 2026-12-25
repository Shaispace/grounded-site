// What a member has saved, kept with their membership: saved sessions and mixes, and their crates.
// Kept in Netlify Blobs ("members"): m/<their Patreon id> holds the lot, and crate/<link> says whose crate a shared link opens.
// Nothing else about the person is kept. To delete someone's data, delete their m/ entry and any crate/ entries naming it.
import { getStore } from "@netlify/blobs";
import { MIXES_KEY, onSite } from "./patreon.mjs";

const store = () => getStore({ name: "members", consistency: "strong" });
const own = id => "m/" + String(id).replace(/[^\w-]/g, "");
const rand = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => "abcdefghijkmnpqrstuvwxyz23456789"[b % 32]).join("");
const text = (v, n) => String(v ?? "").replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, "").trim().slice(0, n);
const okId = v => /^[\w-]{5,24}$/.test(String(v || ""));
const MAX = { kept: 500, crates: 60, items: 200 };

export async function read(id) { return (await store().get(own(id), { type: "json" })) || { kept: [], crates: [] }; }

// one small change at a time, so two devices never overwrite each other's whole list
export async function change(member, b) {
  const s = store(), d = await read(member.id), c = d.crates.find(x => x.id === b.crate), id = String(b.id || "");
  const make = (name, ids) => {
    let x = d.crates.find(y => y.name.toLowerCase() === name.toLowerCase());
    if (!x) { if (d.crates.length >= MAX.crates) throw new Error("that's as many crates as we can hold"); x = { id: rand(10), link: rand(14), name, ids: [], note: "", from: "", shared: false }; d.crates.push(x); }
    for (const i of ids) if (okId(i) && !x.ids.includes(i) && x.ids.length < MAX.items) x.ids.push(i);
    return x;
  };
  let gone = "";
  if (b.op === "keep" && okId(id)) { d.kept = d.kept.filter(x => x !== id); if (b.on) d.kept = [id, ...d.kept].slice(0, MAX.kept); }
  else if (b.op === "make" && text(b.name, 40)) make(text(b.name, 40), id ? [id] : []);
  else if (b.op === "import") { // what was saved on this device before saving moved to the membership
    d.kept = [...new Set([...d.kept, ...(Array.isArray(b.kept) ? b.kept : []).filter(okId)])].slice(0, MAX.kept);
    for (const x of (Array.isArray(b.crates) ? b.crates : []).slice(0, MAX.crates)) if (x && text(x.name, 40)) make(text(x.name, 40), Array.isArray(x.ids) ? x.ids : []);
  }
  else if (!c) throw new Error("no such crate");
  else if (b.op === "in" && okId(id)) { if (!c.ids.includes(id) && c.ids.length < MAX.items) c.ids.push(id); }
  else if (b.op === "out") c.ids = c.ids.filter(x => x !== id);
  else if (b.op === "rename" && text(b.name, 40)) c.name = text(b.name, 40);
  else if (b.op === "drop") { gone = c.link; d.crates = d.crates.filter(x => x !== c); }
  else if (b.op === "share") { c.note = text(b.note, 280); c.from = b.named ? text(member.name, 40).split(/\s+/)[0] : ""; c.shared = true; }
  else if (b.op === "unshare") { gone = c.link; c.link = rand(14); c.shared = false; } // the old link never opens again
  else throw new Error("nothing to do");
  await s.setJSON(own(member.id), d);
  if (b.op === "share") await s.setJSON("crate/" + c.link, { owner: String(member.id) });
  if (gone) await s.delete("crate/" + gone);
  return d;
}

// a shared crate, as anyone with the link sees it: never who the owner is beyond the name they chose to show
export async function shared(link) {
  if (!/^[a-z0-9]{14}$/.test(link)) return null;
  const w = await store().get("crate/" + link, { type: "json" }); if (!w) return null;
  const c = (await read(w.owner)).crates.find(x => x.link === link && x.shared); if (!c) return null;
  // members' mixes in it: the minute from the middle that anyone may hear. (Mixcloud can't hold anyone to a minute; the page does.)
  const list = (((await getStore("patreon").get(MIXES_KEY, { type: "json" })) || {}).mixes || []).filter(onSite);
  const tries = c.ids.map(i => list.find(m => m.id === i)).filter(m => m && m.key && m.secs > 0)
    .map(m => ({ id: m.id, title: m.title, kind: m.kind, date: m.date, secs: m.secs, key: m.key, at: Math.max(0, Math.floor(m.secs / 2)) }));
  return { link, name: c.name, note: c.note, from: c.from, ids: c.ids, tries };
}
