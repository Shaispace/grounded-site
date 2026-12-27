// Counting, kindly: how people use Grounded, with no cookies, no ids and nothing about the person.
//
// POST /.netlify/functions/stats       the site sends a small batch of counts every so often (see app.js, "counting")
// GET  /.netlify/functions/stats?days=28   with the UPLOADER_KEY in an x-key header: a summary per day, for the #stats page
//
// Each batch is kept as it arrives (raw/<day>/<hour>/…). Once an hour has passed its batches are added up into one
// summary (hour/<day>/<hour>), and once a day has passed its hours become one summary (sum/<day>); the raw batches go.
// Days and hours are London time. The listener's own hour rides in each event, for "what time of day do people listen".
import { getStore } from "@netlify/blobs";

const LON = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" });
const lon = t => { const o = {}; for (const p of LON.formatToParts(new Date(t))) o[p.type] = p.value; return { day: `${o.year}-${o.month}-${o.day}`, hour: o.hour }; };
const clip = (s, n = 80) => String(s ?? "").replace(/[\u0000-\u001f]/g, "").slice(0, n);
const hr = h => Math.min(23, Math.max(0, Math.floor(+h || 0)));

const blank = () => ({ hello: { day: 0, week: 0, month: 0, fresh: 0, back: 0, member: 0, memberMonth: 0, phone: 0, desk: 0 },
  views: {}, actions: {}, finds: {}, countries: {}, cities: {}, refs: {}, srcs: {}, mins: 0, minsHour: Array(24).fill(0), minsKind: {}, minsWhat: {}, ears: {}, plays: {}, picks: {}, peopleHour: Array(24).fill(0) });
const bump = (o, k, n = 1) => { if (!k) return; if (!(k in o) && Object.keys(o).length >= 400) k = "other"; o[k] = (o[k] || 0) + n; };

function fold(sum, batch) { // add one batch from one browser into a summary
  const g = batch.geo || {};
  for (const e of Array.isArray(batch.ev) ? batch.ev.slice(0, 300) : []) {
    if (e.e === "hello") {
      const h = sum.hello;
      if (e.day) { h.day++; sum.peopleHour[hr(e.h)]++; bump(sum.countries, g.country); bump(sum.cities, g.city); e.phone ? h.phone++ : h.desk++; bump(sum.refs, clip(e.ref, 60)); bump(sum.srcs, clip(e.src, 40)); if (e.member) h.member++; }
      if (e.week) { h.week++; if (e.back) h.back++; }
      if (e.month) { h.month++; if (e.member) h.memberMonth++; }
      if (e.fresh) h.fresh++;
    } else if (e.e === "ear") { // someone listening that day, under the days since they last listened: "new", or a number. Whoever was last here before a stretch began is one person in it
      const n = Math.floor(+e.gap || 0); bump(sum.ears, n > 0 ? String(Math.min(n, 999)) : "new");
    } else if (e.e === "play") { // a listen, once a day for each person and session; "picks" are the ones they chose
      const id = clip(e.id, 90); if (e.all) bump(sum.plays, id); if (e.own) bump(sum.picks, id);
    } else if (e.e === "view") bump(sum.views, clip(e.p, 30));
    else if (e.e === "act") bump(sum.actions, clip(e.a, 30));
    else if (e.e === "find") bump(sum.finds, clip(String(e.q || "").toLowerCase().trim(), 40));
    else if (e.e === "listen") {
      const m = Math.min(60, Math.max(0, +e.m || 0)); if (!m) continue;
      sum.mins += m; sum.minsHour[hr(e.h)] += m; bump(sum.minsKind, clip(e.k, 20), m); bump(sum.minsWhat, clip(e.id, 90), m);
    }
  }
  return sum;
}
function merge(a, b) { // add summary b into summary a
  for (const k of Object.keys(a.hello)) a.hello[k] += (b.hello && b.hello[k]) || 0;
  for (const k of ["views", "actions", "finds", "countries", "cities", "refs", "srcs", "minsKind", "minsWhat", "ears", "plays", "picks"]) for (const [x, n] of Object.entries(b[k] || {})) bump(a[k], x, n);
  a.mins += b.mins || 0;
  for (let i = 0; i < 24; i++) { a.minsHour[i] += (b.minsHour || [])[i] || 0; a.peopleHour[i] += (b.peopleHour || [])[i] || 0; }
  return a;
}
const getAll = async (store, blobs) => { const out = []; for (let i = 0; i < blobs.length; i += 50) out.push(...await Promise.all(blobs.slice(i, i + 50).map(b => store.get(b.key, { type: "json" }).catch(() => null)))); return out; };
const dropAll = async (store, blobs) => { for (let i = 0; i < blobs.length; i += 50) await Promise.all(blobs.slice(i, i + 50).map(b => store.delete(b.key).catch(() => {}))); };
async function daySum(store, day, now) {
  const past = day < now.day;
  if (past) { const had = await store.get(`sum/${day}`, { type: "json" }); if (had) return had; }
  // batches from hours that are over are added into that hour's summary, then removed
  const raw = (await store.list({ prefix: `raw/${day}/` })).blobs, hourOf = b => b.key.split("/")[2];
  const done = raw.filter(b => past || hourOf(b) !== now.hour), live = raw.filter(b => !past && hourOf(b) === now.hour);
  const byHour = {}; done.forEach(b => (byHour[hourOf(b)] = byHour[hourOf(b)] || []).push(b));
  for (const [h, blobs] of Object.entries(byHour)) {
    const sum = merge(blank(), (await store.get(`hour/${day}/${h}`, { type: "json" })) || blank()); // one kept before a new count was added gets a place for it
    (await getAll(store, blobs)).forEach(b => b && fold(sum, b));
    await store.setJSON(`hour/${day}/${h}`, sum); await dropAll(store, blobs);
  }
  const hours = (await store.list({ prefix: `hour/${day}/` })).blobs, sum = blank();
  (await getAll(store, hours)).forEach(h => h && merge(sum, h));
  (await getAll(store, live)).forEach(b => b && fold(sum, b));
  if (past) { await store.setJSON(`sum/${day}`, sum); await dropAll(store, hours); } // a finished day becomes one summary
  return sum;
}

export default async (req, context) => {
  const store = getStore({ name: "stats", consistency: "strong" });
  if (req.method === "POST") {
    let body; try { body = JSON.parse((await req.text()).slice(0, 40000)); } catch (_) { return new Response(null, { status: 400 }); }
    if (!body || !Array.isArray(body.ev) || !body.ev.length) return new Response(null, { status: 204 });
    if (/bot|crawl|spider|preview|headless/i.test(req.headers.get("user-agent") || "")) return new Response(null, { status: 204 });
    const g = context.geo || {}, now = lon(Date.now());
    const batch = { geo: { country: clip(g.country && g.country.name, 40), city: clip(g.city, 40) }, ev: body.ev.slice(0, 300) };
    await store.setJSON(`raw/${now.day}/${now.hour}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, batch);
    return new Response(null, { status: 204 });
  }
  const admin = !!process.env.UPLOADER_KEY && req.headers.get("x-key") === process.env.UPLOADER_KEY;
  if (!admin) return Response.json({ error: "this page needs the key" }, { status: 401 });
  const n = Math.min(800, Math.max(1, +new URL(req.url).searchParams.get("days") || 28)), now = lon(Date.now()), out = [];
  const days = Array.from({ length: n }, (_, i) => lon(Date.now() - (n - 1 - i) * 864e5).day);
  for (let i = 0; i < n; i += 25) out.push(...await Promise.all(days.slice(i, i + 25).map(async day => ({ day, ...(await daySum(store, day, now)) }))));
  return Response.json({ today: now.day, hour: now.hour, days: out }, { headers: { "cache-control": "no-store" } });
};
