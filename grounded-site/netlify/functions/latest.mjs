// New Grounded sets from the YouTube channel's public feed (newest 15), so a Monday upload
// appears on the site without anyone touching it. Needs YOUTUBE_CHANNEL_ID on Netlify.
// Lengths aren't in the feed, so new sets play for 90 minutes in the room until data/sets.json is updated.
export default async () => {
  const id = process.env.YOUTUBE_CHANNEL_ID;
  if (!id) return Response.json([]);
  const r = await fetch("https://www.youtube.com/feeds/videos.xml?channel_id=" + id);
  if (!r.ok) return Response.json([]);
  const xml = await r.text();
  const sets = [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map(m => {
    const e = m[1], get = t => (e.match(new RegExp("<" + t + ">([\\s\\S]*?)</" + t + ">")) || [])[1] || "";
    const title = get("title").replace(/&amp;/g, "&");
    const num = (title.match(/Grounded (\d+)/) || [])[1];
    if (!num) return null;
    const parts = title.split("|").map(s => s.trim());
    const d = (parts[1] || "").replace(/^Deep Listening( Set)?:\s*/, "");
    const mood = d.includes(":") ? d.split(":")[0].trim() : "";
    const sounds = d.split(":").pop().trim();
    return { id: get("yt:videoId"), n: num, artist: parts[0], mood, sounds, tags: [], secs: 5400, age: "new", date: get("published").slice(0, 10) };
  }).filter(Boolean);
  return new Response(JSON.stringify(sets), { headers: { "content-type": "application/json", "cache-control": "public, s-maxage=3600" } });
};
