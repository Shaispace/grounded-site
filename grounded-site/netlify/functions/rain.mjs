// The weather in Peckham: a small drawing under the clock on home, and, when it's raining, a word that opens a session chosen for rain.
// GET -> { sky, raining, set, by } : sky names a drawing in img/sky.svg (null if nobody knows); set is the session's number and by is who chose it,
// both from data/rain.json. No session chosen, no word.
// The weather is MET Norway's (api.met.no, CC BY 4.0, credited on the about page): their forecast for the hour we're in, looked at once every ten minutes
// for everyone, however many people are here. If they can't be reached, the last look counts for an hour, and after that there is no drawing and no rain.
import { getStore } from "@netlify/blobs";
import RAIN from "../../data/rain.json" with { type: "json" };

const URL_ = "https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=51.48&lon=-0.06", TEN = 600e3, ENOUGH = 0.2; // mm in the hour: enough to hear on the window

// MET Norway's word for the weather ("lightrainshowers_day") to one of our nine drawings
export function skyOf(code) {
  const c = String(code || ""), night = /_(night|polartwilight)$/.test(c);
  if (/thunder/.test(c)) return "storm";
  if (/snow|sleet/.test(c)) return "snow";
  if (/rain/.test(c)) return "rain";
  if (/^fog/.test(c)) return "fog";
  if (/^partlycloudy/.test(c)) return night ? "partnight" : "partday";
  if (/^cloudy/.test(c)) return "cloud";
  return /^(clearsky|fair)/.test(c) ? night ? "moon" : "sun" : null;
}

export default async (req) => {
  const say = (sky, wet) => { const raining = !!(wet && RAIN.set); return Response.json({ sky: sky || null, raining, ...(raining ? RAIN : {}) }, { headers: { "cache-control": "public, max-age=300, s-maxage=600" } }); };
  let store = null, had = null;
  try {
    store = getStore("weather");
    had = await store.get("sky", { type: "json" });
    if (had && Date.now() - had.at < TEN) return say(had.sky, had.raining);
    const r = await fetch(URL_, { headers: { "User-Agent": "Grounded " + new URL(req.url).origin }, signal: AbortSignal.timeout(5000) });
    if (!r.ok) throw new Error("weather " + r.status);
    const steps = (await r.json()).properties.timeseries, now = [...steps].reverse().find(x => Date.parse(x.time) <= Date.now()) || steps[0], hour = now.data.next_1_hours || {};
    const raining = (hour.details?.precipitation_amount || 0) >= ENOUGH, sky = skyOf(hour.summary?.symbol_code);
    await store.setJSON("sky", { at: Date.now(), raining, sky });
    return say(sky, raining);
  } catch (_) { return had && Date.now() - had.at < 3600e3 ? say(had.sky, had.raining) : say(null, false); }
};
