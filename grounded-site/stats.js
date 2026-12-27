/* The numbers: how people are using Grounded, for Reuben and Sami. Opened at #stats with the same key as the notebook.
   Counted without cookies or ids (see "counting" in app.js and netlify/functions/stats.mjs). Loaded only on this page. */
(() => {
  const css = `
.stats-page{display:flex;flex-direction:column;gap:44px}
.stats-page .st-head{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:12px 28px}
.stats-page .st-head .lab>.v{margin-left:0}
.stats-page .st-range{display:flex;gap:6px 22px;flex-wrap:wrap;font-style:italic;font-size:19px}
.stats-page .st-range button{font:inherit;color:var(--mute);background:none;border:0;padding:0;cursor:pointer}
.stats-page .st-range button[aria-current]{color:var(--ink)}
.stats-page .st-range button[aria-current]::before{content:"";display:inline-block;width:7px;height:7px;border-radius:50%;background:var(--accent);margin-right:8px;vertical-align:.15em}
.stats-page .monday{display:grid;grid-template-columns:auto minmax(0,1fr);gap:4px 28px;align-items:baseline;padding:26px 0;border-top:1px solid var(--ink);border-bottom:1px solid var(--soft)}
.stats-page .monday .big{font-size:clamp(64px,9vw,104px);line-height:.9;font-style:italic}
.stats-page .monday p{margin:0;font-size:21px;max-width:520px}
.stats-page .tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:26px 32px}
.stats-page .tile .n{display:block;font-size:40px;font-style:italic;line-height:1.05}
.stats-page .tile .m{display:block;color:var(--mute);font-size:17px;font-style:italic}
.stats-page .st-chart{display:flex;flex-direction:column;gap:10px}
.stats-page .st-chart svg{width:100%;height:auto;display:block;overflow:visible}
.stats-page .st-chart .m{color:var(--mute);font-size:17px;font-style:italic;margin:0}
.stats-page .st-two{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:40px 56px}
.stats-page .st-list{display:flex;flex-direction:column;gap:2px}
.stats-page .st-list .cap{margin-bottom:10px}
.stats-page .row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 16px;font-size:19px;padding:5px 0}
.stats-page .row .name{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-style:italic}
.stats-page .row .num{font-variant-numeric:tabular-nums}
.stats-page .row i{grid-column:1/-1;display:block;height:2px;background:var(--soft)}
.stats-page .row i b{display:block;height:100%;background:var(--ink)}
.stats-page .st-list .m,.stats-page .st-foot{color:var(--mute);font-size:17px;font-style:italic;margin:6px 0 0}
.stats-page .st-each{width:100%;border-collapse:collapse;font-size:19px;table-layout:fixed}
.stats-page .st-each th,.stats-page .st-each td{padding:7px 0;border-bottom:1px solid var(--soft);font-weight:400;text-align:right;font-variant-numeric:tabular-nums}
.stats-page .st-each th:first-child{text-align:left;font-style:italic;width:auto;padding-right:14px;overflow-wrap:anywhere}
.stats-page .st-each thead th{color:var(--mute);font-size:17px;font-style:italic;width:92px}
.stats-page .st-each .vh{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
.stats-page .st-list .m button,.stats-page .st-foot button{font:inherit;color:inherit;background:none;border:0;padding:0;cursor:pointer;text-decoration:underline}
@media (max-width:700px){.stats-page .monday{grid-template-columns:1fr}.stats-page .tile .n{font-size:32px}.stats-page .st-each{font-size:17px}.stats-page .st-each thead th{width:62px;font-size:15px}}`;
  if (!document.getElementById("stats-css")) { const st = document.createElement("style"); st.id = "stats-css"; st.textContent = css; document.head.appendChild(st); }

  let RANGE = 28, DATA = null, ALLROWS = false;
  const BEGAN = "2026-12-22"; // the day the counting began: "all" goes back to here
  const sum = (xs, f) => xs.reduce((a, x) => a + (f(x) || 0), 0);
  const add = (into, o) => { for (const [k, n] of Object.entries(o || {})) into[k] = (into[k] || 0) + n; return into; };
  const top = (o, n) => Object.entries(o).filter(([k]) => k).sort((a, b) => b[1] - a[1]).slice(0, n);
  const dayN = d => Date.parse(d + "T12:00:00Z") / 864e5;
  const dow = d => (new Date(d + "T12:00:00Z").getUTCDay() + 6) % 7; // Monday 0
  const pretty = d => new Date(d + "T12:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }).toLowerCase();
  const hrs = m => m >= 600 ? Math.round(m / 60) : Math.round(m / 6) / 10;
  const num = n => n >= 1e4 ? Math.round(n / 1000) + "k" : n.toLocaleString("en-GB");

  function bars(vals, opts = {}) { // a quiet bar chart: one bar per value, the accent on any the caller marks
    const W = 760, H = opts.h || 150, n = vals.length, gap = n > 40 ? 2 : 4, bw = Math.max(2, (W - gap * (n - 1)) / n), max = Math.max(1, ...vals);
    const y0 = 26, base = H - 26; // the top line holds the scale, clear of the tallest bar
    const rects = vals.map((v, i) => { const h = Math.max(v ? 2 : 0, (base - y0) * v / max), x = i * (bw + gap);
      return `<rect x="${x.toFixed(1)}" y="${(base - h).toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="1.5" fill="${opts.mark && opts.mark(i) ? "var(--accent)" : "var(--ink)"}" opacity="${opts.fade && opts.fade(i) ? .35 : .85}"><title>${(opts.tip ? opts.tip(i) : "") + " " + num(Math.round(v))}</title></rect>`; }).join("");
    const labels = (opts.labels || []).map(([i, t, anchor]) => `<text x="${(i * (bw + gap) + (anchor === "end" ? bw : anchor === "middle" ? bw / 2 : 0)).toFixed(1)}" y="${H - 6}" font-size="15" font-style="italic" fill="var(--mute)" text-anchor="${anchor || "start"}">${t}</text>`).join("");
    const bands = (opts.bands || []).map(([a, b, t]) => `<line x1="${(a * (bw + gap)).toFixed(1)}" x2="${((b + 1) * (bw + gap) - gap).toFixed(1)}" y1="${H - 22}" y2="${H - 22}" stroke="var(--soft)" stroke-width="2"/>`).join("");
    return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${opts.label || "chart"}"><line x1="0" x2="${W}" y1="${base}" y2="${base}" stroke="var(--soft)"/>${rects}${bands}${labels}<text x="${W}" y="14" font-size="14" font-style="italic" fill="var(--mute)" text-anchor="end">${opts.maxText ? opts.maxText(max) : num(Math.round(max))}</text></svg>`;
  }
  const list = (title, rows, { fmt = num, note = "", empty = "nothing yet" } = {}) => {
    const max = Math.max(1, ...rows.map(r => r[1]));
    return `<div class="st-list"><span class="cap">${title}</span>${rows.length ? rows.map(([k, n]) => `<div class="row"><span class="name" title="${H.esc(k)}">${H.esc(k)}</span><span class="num">${fmt(n)}</span><i><b style="width:${(100 * n / max).toFixed(1)}%"></b></i></div>`).join("") : `<p class="m">${empty}</p>`}${note ? `<p class="m">${note}</p>` : ""}</div>`;
  };
  let H = null, BOX = null;

  function draw() {
    const all = DATA.days, today = DATA.today, days = RANGE ? all.slice(-RANGE) : all.filter(d => d.day >= BEGAN);
    // the Monday number: people who came back from an earlier week, last full week (Monday to Sunday)
    const thisMon = dayN(today) - dow(today), inWeek = (d, from) => dayN(d.day) >= from && dayN(d.day) < from + 7;
    const last = all.filter(d => inWeek(d, thisMon - 7)), now = all.filter(d => inWeek(d, thisMon));
    const lastBack = sum(last, d => d.hello.back), lastWeek = sum(last, d => d.hello.week), nowBack = sum(now, d => d.hello.back), nowWeek = sum(now, d => d.hello.week);
    // the range
    const people = sum(days, d => d.hello.day), fresh = sum(days, d => d.hello.fresh), mins = sum(days, d => d.mins);
    const phone = sum(days, d => d.hello.phone), desk = sum(days, d => d.hello.desk);
    const month = today.slice(0, 7), members = sum(all.filter(d => d.day.startsWith(month)), d => d.hello.memberMonth);
    const pick = k => days.reduce((o, d) => add(o, d[k]), {});
    const minsHour = Array.from({ length: 24 }, (_, h) => sum(days, d => (d.minsHour || [])[h]));
    const minsDow = Array.from({ length: 7 }, (_, w) => sum(days.filter(d => dow(d.day) === w), d => d.mins));
    // listeners: each person once in the whole stretch, because each day keeps how long ago its listeners last listened
    const listeners = days.reduce((a, d, i) => a + sum(Object.entries(d.ears || {}), ([g, n]) => g === "new" || +g > i ? n : 0), 0);
    const plays = pick("plays"), picks = pick("picks"), time = pick("minsWhat"), listens = sum(Object.values(plays), n => n), chosen = sum(Object.values(picks), n => n);
    const from = all.find(d => Object.keys(d.ears || {}).length), since = from && from.day > days[0].day ? ", since " + pretty(from.day) : "";
    const rows = [...new Set([...Object.keys(time), ...Object.keys(plays), ...Object.keys(picks)])].filter(Boolean).map(k => [k, plays[k] || 0, picks[k] || 0, time[k] || 0]).sort((a, b) => b[1] - a[1] || b[3] - a[3]);
    const acts = pick("actions"), share = n => (people ? Math.round(100 * n / people) : 0) + "%";

    BOX.innerHTML = `
<div class="st-head"><div class="lab"><span class="cap">the numbers</span><span class="v" style="font-size:26px">how people are using grounded</span></div>
<div class="st-range">${[7, 28, 90, 0].map(n => `<button data-range="${n}"${n === RANGE ? " aria-current=page" : ""}>${n ? n + " days" : "all"}</button>`).join("")}<button data-range="again">(refresh)</button></div></div>

<div class="monday"><span class="big">${num(lastBack)}</span><p>people came back last week from an earlier week, out of ${num(lastWeek)} who listened last week${lastWeek ? ` (${Math.round(100 * lastBack / lastWeek)}%)` : ""}. This week so far: ${num(nowBack)} of ${num(nowWeek)}.</p>
<span class="cap" style="grid-column:1/-1;margin-top:10px">the monday number · it is the one that tells a habit from a novelty</span></div>

<div class="tiles">
<div class="tile"><span class="cap">listening</span><span class="n">${hrs(mins)}</span><span class="m">hours, all together</span></div>
<div class="tile"><span class="cap">listeners</span><span class="n">${num(listeners)}</span><span class="m">different people${since}</span></div>
<div class="tile"><span class="cap">listens</span><span class="n">${num(listens)}</span><span class="m">sessions and mixes heard${since}</span></div>
<div class="tile"><span class="cap">chosen</span><span class="n">${num(chosen)}</span><span class="m">of those, picked by the listener</span></div>
</div>

<div class="st-list"><span class="cap">each session and mix</span>
${rows.length ? `<table class="st-each"><thead><tr><th scope="col"><span class="vh">session or mix</span></th><th scope="col">listens</th><th scope="col">chosen</th><th scope="col">hours</th></tr></thead><tbody>${(ALLROWS ? rows : rows.slice(0, 15)).map(([k, l, c, m]) => `<tr><th scope="row">${H.esc(k)}</th><td>${num(l)}</td><td>${num(c)}</td><td>${hrs(m)}</td></tr>`).join("")}</tbody></table>${rows.length > 15 ? `<p class="m"><button data-allrows>${ALLROWS ? "(show fewer)" : `(show all ${rows.length})`}</button></p>` : ""}` : `<p class="m">nothing yet</p>`}
<p class="m">A listen is half a minute or more, once a day for each person. Chosen means they pressed play on that one, rather than hearing it come round in a room.${since ? ` Listens and listeners have been counted since ${pretty(from.day)}; hours go back further.` : ""}</p></div>

<div class="tiles">
<div class="tile"><span class="cap">visits</span><span class="n">${num(people)}</span><span class="m">a person counts once a day</span></div>
<div class="tile"><span class="cap">new people</span><span class="n">${num(fresh)}</span><span class="m">here for the first time</span></div>
<div class="tile"><span class="cap">per visit</span><span class="n">${people ? Math.round(mins / people) : 0}</span><span class="m">minutes of listening</span></div>
<div class="tile"><span class="cap">members</span><span class="n">${num(members)}</span><span class="m">signed in this month</span></div>
<div class="tile"><span class="cap">on a phone</span><span class="n">${phone + desk ? Math.round(100 * phone / (phone + desk)) : 0}%</span><span class="m">the rest on a computer</span></div>
</div>

<div class="st-chart"><span class="cap">people each day</span>${bars(days.map(d => d.hello.day), { label: "people each day", tip: i => pretty(days[i].day), mark: i => dow(days[i].day) === 6, fade: i => days[i].day === today, labels: [[0, pretty(days[0].day)], [days.length - 1, pretty(days.at(-1).day), "end"]] })}
<p class="m">Sundays in orange; today is faded until it's over.</p></div>

<div class="st-chart"><span class="cap">hours of listening each day</span>${bars(days.map(d => d.mins / 60), { label: "hours of listening each day", tip: i => pretty(days[i].day), mark: i => dow(days[i].day) === 6, fade: i => days[i].day === today, maxText: m => hrs(m * 60) + " h", labels: [[0, pretty(days[0].day)], [days.length - 1, pretty(days.at(-1).day), "end"]] })}</div>

<div class="st-chart"><span class="cap">when people listen, in their own time</span>${bars(minsHour.map(m => m / 60), { h: 170, label: "listening by hour of the day", tip: i => i + ":00", maxText: m => hrs(m * 60) + " h", mark: i => i >= 6 && i < 10,
      bands: [[6, 9], [10, 16], [17, 21]], labels: [[0, "midnight"], [6, "morning"], [10, "the working day"], [17, "evening"], [23, "11pm", "end"]] })}
<p class="m">Mornings (6 to 10) in orange. ${(() => { const b = (a, z) => sum(minsHour.slice(a, z), x => x); const t = b(0, 24) || 1; return `Mornings ${Math.round(100 * b(6, 10) / t)}%, the working day ${Math.round(100 * b(10, 17) / t)}%, evenings ${Math.round(100 * b(17, 22) / t)}%, late ${Math.round(100 * (b(22, 24) + b(0, 6)) / t)}% of all listening.`; })()}</p></div>

<div class="st-chart"><span class="cap">by day of the week</span>${bars(minsDow.map(m => m / 60), { h: 130, label: "listening by day of the week", tip: i => ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"][i], mark: i => i === 6, maxText: m => hrs(m * 60) + " h", labels: [[0, "mon"], [6, "sun", "end"]] })}</div>

<div class="st-two">
${list("how they listen", top(pick("minsKind"), 6), { fmt: m => hrs(m) + " h" })}
${list("what people do", top(acts, 14))}
${list("the way to membership", [["what's this song", acts["what's this song"] || 0], ["members' room glimpse", acts["members' room glimpse"] || 0], ["tracklist", acts["tracklist"] || 0], ["become a member", acts["become a member"] || 0], ["sign in", acts["sign in"] || 0]], { note: `Out of ${num(people)} visits, ${share(acts["become a member"] || 0)} pressed become a member.` })}
${list("what people look for", top(pick("finds"), 15), { empty: "no searches yet" , note: "Searches people finished, in their own words. A good list for bookings and the shelf." })}
${list("pages", top(pick("views"), 12))}
${list("where from", top(pick("countries"), 12))}
${list("cities", top(pick("cities"), 12))}
${list("how they arrived", top(pick("refs"), 12), { empty: "mostly typed in or from an app", note: "Sites people came from. Apps like Instagram often hide this." })}
${list("tagged links", top(pick("srcs"), 12), { empty: "none yet", note: "Add ?from= to a link, like grounded.shaispace.com/?from=table on the card in the room, and it shows up here by name." })}
</div>
<p class="st-foot">Counted without cookies or ids: each browser counts once a day (so the same person on a phone and a computer is two), people who ask not to be tracked aren't counted, and neither are your own visits from this browser. Times are London days. <button data-forget>(lock this page)</button></p>`;
  }

  async function load(box) {
    box.innerHTML = `<p class="empty">(opening the numbers)</p>`;
    try {
      const r = await fetch("/.netlify/functions/stats?days=" + Math.max(RANGE || Math.min(800, Math.ceil((Date.now() - Date.parse(BEGAN)) / 864e5) + 1), 14), { headers: { "x-key": H.key } });
      if (r.status === 401) { H.forget(); return; }
      if (!r.ok) throw 0;
      DATA = await r.json(); draw();
    } catch (_) { box.innerHTML = `<p class="empty">(the numbers couldn't open just now; they appear once the site is live)</p>`; }
  }

  window.groundedStats = (box, helpers) => {
    H = helpers; BOX = box;
    box.onclick = e => {
      const b = e.target.closest("[data-range]"); if (b) { if (b.dataset.range !== "again") RANGE = +b.dataset.range; load(box); return; }
      if (e.target.closest("[data-allrows]")) { ALLROWS = !ALLROWS; draw(); return; }
      if (e.target.closest("[data-forget]")) H.forget();
    };
    load(box);
  };
})();
