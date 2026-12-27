// Is it raining in Peckham? One word beside the clock on home, and a session chosen for rain behind it.
// GET -> { raining, set, by } : set is the session's number and by is who chose it, both from data/rain.json. No session chosen, no word.
// The weather is MET Norway's (api.met.no, CC BY 4.0, credited on the about page): their forecast for the hour we're in, looked at once every ten minutes
// for everyone, however many people are here. If they can't be reached, it simply isn't raining.
import { getStore } from "@netlify/blobs";
import RAIN from "../../data/rain.json" with { type: "json" };

const URL_ = "https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=51.48&lon=-0.06", TEN = 600e3, ENOUGH = 0.2; // mm in the hour: enough to hear on the window

export default async (req) => {
  const say = raining => Response.json({ raining, ...(raining ? RAIN : {}) }, { headers: { "cache-control": "public, max-age=300, s-maxage=600" } });
  if (!RAIN.set) return say(false);
  const store = getStore("weather"); let had = null;
  try {
    had = await store.get("rain", { type: "json" });
    if (had && Date.now() - had.at < TEN) return say(had.raining);
    const r = await fetch(URL_, { headers: { "User-Agent": "Grounded " + new URL(req.url).origin }, signal: AbortSignal.timeout(5000) });
    if (!r.ok) throw new Error("weather " + r.status);
    const steps = (await r.json()).properties.timeseries, now = [...steps].reverse().find(x => Date.parse(x.time) <= Date.now()) || steps[0];
    const raining = (now.data.next_1_hours?.details?.precipitation_amount || 0) >= ENOUGH;
    await store.setJSON("rain", { at: Date.now(), raining });
    return say(raining);
  } catch (_) { return say(!!(had && had.raining && Date.now() - had.at < 3600e3)); }
};
