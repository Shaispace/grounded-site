// The artists' names as they're written on tracklists, tidied for the index: joined names split into their own entries,
// notes in brackets taken off, spellings put right. The tracklists themselves are left alone.
// Corrections live in data/names.json:
//   spell   one wrong spelling -> the right one (lower case on the left, after splitting)
//   lines   a whole line that needs its own answer -> the names it stands for ([] leaves it out)
//   whole   names with "&", "and", "," or "/" in them that are one act, not several
//   unsure  lines left out until someone says who they are
import FIX from "../data/names.json" with { type: "json" };

export const tidy = s => String(s ?? "").replace(/[\u200b\u2060\ufeff]/g, "").replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim();
const low = s => tidy(s).toLowerCase();
const map = o => new Map(Object.entries(o).map(([k, v]) => [low(k), v]));
const LINES = map(FIX.lines), SPELL = map(FIX.spell), WHOLE = new Set(FIX.whole.map(low)), UNSURE = new Set(FIX.unsure.map(low));
const JOIN = /\s*(?:\/|,\s*(?:and\s|&)?|\s&\s|\sand\s)\s*/i;

export function namesIn(raw) {
  const line = tidy(raw), key = low(line);
  if (!line || UNSURE.has(key)) return [];
  if (LINES.has(key)) return LINES.get(key);
  const guests = [];
  const main = line.replace(/\s*[([]?\s*\b(?:feat|ft|featuring)\b\.?\s+([^)\]]+)[)\]]?/gi, (_, g) => (guests.push(g), "")) // guests get their own entry
    .replace(/\s*[([][^)\]]*[)\]]?/g, "").replace(/[)\]]+$/, "").replace(/^by\s+/i, "").trim();
  const out = [main, ...guests].flatMap(x => WHOLE.has(low(x)) ? [x] : x.split(JOIN)).map(tidy).filter(Boolean).map(x => SPELL.get(low(x)) || x);
  return [...new Set(out)];
}

// { "<name on a tracklist>": ["058|rian", …] } -> [{ name, in: ["058|rian", …] }], A to Z, "The" passed over
export function index(artists) {
  const by = new Map(), fold = s => low(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\p{L}\p{N}]+/gu, "");
  for (const [raw, sets] of Object.entries(artists)) for (const name of namesIn(raw)) {
    const k = fold(name.replace(/^the\s+/i, "")) || low(name), had = by.get(k) || { spell: new Map(), in: new Set() };
    had.spell.set(name, (had.spell.get(name) || 0) + sets.length); sets.forEach(s => had.in.add(s)); by.set(k, had);
  }
  const nice = n => (/\p{Lu}/u.test(n) && /\p{Ll}/u.test(n) ? 1 : 0) + (/[^\x00-\x7f]/.test(n) ? .5 : 0); // "Dreamcastmoe" over "dreamcastmoe", "Adé" over "Ade"
  const letter = k => /^[a-z]/.test(k) ? k[0].toUpperCase() : "#";
  return [...by].map(([k, v]) => ({ key: k, letter: letter(k), name: [...v.spell].sort((a, b) => b[1] - a[1] || nice(b[0]) - nice(a[0]))[0][0], in: [...v.in].sort() }))
    .sort((a, b) => (a.letter === "#") - (b.letter === "#") || a.key.localeCompare(b.key, "en"));
}
