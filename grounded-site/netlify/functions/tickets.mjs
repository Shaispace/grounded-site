// Every Shai Space event on Ticket Tailor, past and upcoming. Needs TICKETTAILOR_API_KEY on Netlify.
// The site uses the upcoming ones for "what's on" and the past ones for people's threads
// ("played at shai"). It falls back to data/events.json if this isn't set up.
const plain = html => String(html || "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
const startOf = e => e.start && (e.start.iso || (e.start.date && e.start.date + "T" + (e.start.time || "19:00")));

export default async () => {
  const key = process.env.TICKETTAILOR_API_KEY;
  if (!key) return Response.json([]);
  const headers = { Accept: "application/json", Authorization: "Basic " + Buffer.from(key + ":").toString("base64") };
  const out = [];
  let after = "";
  try {
    for (let i = 0; i < 20; i++) { // up to 2,000 events
      const r = await fetch("https://api.tickettailor.com/v1/events?limit=100" + (after ? "&starting_after=" + after : ""), { headers });
      if (!r.ok) break;
      const j = await r.json();
      const page = j.data || [];
      for (const e of page) {
        if (e.status === "draft") continue;
        out.push({
          id: e.id, title: e.name, kind: "at shai", start: startOf(e),
          end: (e.end && e.end.time) || "", endAt: (e.end && (e.end.iso || (e.end.date && e.end.date + "T" + (e.end.time || "23:00")))) || "",
          image: (e.images && (e.images.thumbnail || e.images.header)) || "", // Ticket Tailor's own small picture, for the hover card
          where: (e.venue && e.venue.name) || "Shai Space",
          with: [], about: plain(e.description).slice(0, 400),
          url: e.url || e.checkout_url || "https://www.tickettailor.com/events/shaispace"
        });
      }
      if (page.length < 100 || !(j.links && j.links.next)) break;
      after = page[page.length - 1].id;
    }
  } catch (_) { /* fall through with whatever we have */ }
  const events = out.filter(e => e.start).sort((a, b) => a.start.localeCompare(b.start));
  return new Response(JSON.stringify(events), { headers: { "content-type": "application/json", "cache-control": "public, s-maxage=1800" } });
};
