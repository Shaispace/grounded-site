// Sign in with Patreon, in a small window, so members never leave the site.
// GET ?login    -> sends the small window to Patreon to say yes
// GET ?join     -> the same, but Patreon takes the payment first; the person comes back a member, already signed in
// GET ?code=…   -> Patreon comes back here; we check their membership, set a signed cookie, and close the window
// GET ?me       -> { member, name, tracklists } for the site
// GET ?logout   -> signs out
// Patreon's developer page must list this address as a redirect URI for the "Grounded website" client:
//   https://<site address>/.netlify/functions/member
// Uses PATREON_CLIENT_ID and PATREON_CLIENT_SECRET (already set) and the creator's tokens to know which campaign is ours.
import { getStore } from "@netlify/blobs";
import { randomUUID } from "node:crypto";
import { call } from "../../lib/patreon.mjs";
import { makeCookie, clearCookie, memberFrom, TRACKLIST_CENTS, JOIN_CENTS } from "../../lib/member.mjs";

const API = "https://www.patreon.com/api/oauth2/v2";
const STATE = "grounded_state";

async function ourCampaign(store) { // our campaign's id and its creator's id, remembered for a day
  const saved = await store.get("campaign", { type: "json" });
  if (saved && Date.now() - saved.at < 864e5) return saved;
  const j = await call(store, API + "/campaigns?include=creator");
  const c = j.data[0], out = { id: c.id, creator: c.relationships && c.relationships.creator && c.relationships.creator.data.id, at: Date.now() };
  await store.setJSON("campaign", out);
  return out;
}

const closing = (ok, origin, joined = false) => new Response(`<!doctype html><meta charset="utf-8"><title>Grounded</title>
<body style="background:#F0ECE3;color:#141210;font:italic 22px/1.4 'EB Garamond',Georgia,serif;padding:14vh 10vw">
<p style="font:700 14px Arial,sans-serif;text-transform:uppercase">grounded</p>
<p>${ok ? "You're in. This window will close by itself." : "That didn't work. Close this window and try again."}</p>
<p><a href="/" style="color:inherit">(back to the room)</a></p>
<script>try{window.opener&&window.opener.postMessage({grounded:"member",joined:${joined}},${JSON.stringify(origin)});}catch(e){}${ok ? "setTimeout(function(){window.close();if(!window.opener)setTimeout(function(){location.replace('/#members')},400)},600);" : ""}</script>`,
  { headers: { "content-type": "text/html; charset=utf-8" } });

export default async (req) => {
  const u = new URL(req.url), q = u.searchParams, origin = u.origin, back = origin + "/.netlify/functions/member";
  try {
    if (q.has("me")) {
      const m = memberFrom(req);
      return Response.json(m ? { member: true, name: m.name, tracklists: m.cents >= TRACKLIST_CENTS || m.creator, ...(m.gift ? { gift: true, until: m.exp } : {}), ...(m.creator ? { creator: true } : {}) } : { member: false },
        { headers: { "cache-control": "no-store" } });
    }
    if (q.has("logout")) return new Response(null, { status: 204, headers: { "set-cookie": clearCookie() } });

    if (q.has("login") || q.has("join")) {
      const join = q.has("join"), state = (join ? "join-" : "") + randomUUID();
      const to = "https://www.patreon.com/oauth2/" + (join ? "become-patron?" : "authorize?") + new URLSearchParams({ response_type: "code", client_id: process.env.PATREON_CLIENT_ID,
        redirect_uri: back, scope: "identity identity.memberships", state, ...(join ? { min_cents: String(JOIN_CENTS) } : {}) });
      return new Response(null, { status: 302, headers: { location: to, "set-cookie": `${STATE}=${state}; Path=/.netlify/functions/member; Max-Age=900; HttpOnly; Secure; SameSite=Lax` } });
    }

    if (q.has("error")) return closing(false, origin); // they changed their mind on Patreon

    if (q.has("code")) {
      const sent = ((req.headers.get("cookie") || "").match(new RegExp(STATE + "=([^;]+)")) || [])[1];
      if (!sent || sent !== q.get("state")) return closing(false, origin);
      const t = await fetch("https://www.patreon.com/api/oauth2/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ code: q.get("code"), grant_type: "authorization_code", client_id: process.env.PATREON_CLIENT_ID,
          client_secret: process.env.PATREON_CLIENT_SECRET, redirect_uri: back }) }).then(r => r.json());
      if (!t.access_token) return closing(false, origin);
      const me = await fetch(API + "/identity?include=memberships.campaign&fields%5Buser%5D=full_name,first_name&fields%5Bmember%5D=patron_status,currently_entitled_amount_cents",
        { headers: { Authorization: "Bearer " + t.access_token } }).then(r => r.json());
      const camp = await ourCampaign(getStore("patreon"));
      const mine = (me.included || []).find(x => x.type === "member" && x.relationships && x.relationships.campaign && x.relationships.campaign.data.id === camp.id);
      const creator = me.data && me.data.id === camp.creator;
      const active = creator || (mine && mine.attributes.patron_status === "active_patron");
      const name = (me.data && me.data.attributes && (me.data.attributes.first_name || me.data.attributes.full_name)) || "";
      if (!active) return new Response(`<!doctype html><meta charset="utf-8"><title>Grounded</title>
<body style="background:#F0ECE3;color:#141210;font:italic 22px/1.4 'EB Garamond',Georgia,serif;padding:14vh 10vw">
<p style="font:700 14px Arial,sans-serif;text-transform:uppercase">grounded</p>
<p>${name ? "Thanks, " + name.replace(/[<>&"]/g, "") + "." : "Thanks."} We couldn't find a membership on this Patreon account yet.${sent.startsWith("join-") ? " If you've just joined, give it a minute and sign in." : ""}</p>
<p><a href="${sent.startsWith("join-") ? "?login" : "?join"}" style="color:inherit">${sent.startsWith("join-") ? "(sign in)" : "(become a member)"}</a></p>`, { headers: { "content-type": "text/html; charset=utf-8" } });
      const cents = creator ? 99999 : (mine.attributes.currently_entitled_amount_cents || 0);
      const res = closing(true, origin, sent.startsWith("join-"));
      res.headers.append("set-cookie", makeCookie({ id: me.data.id, name, cents, creator: !!creator }));
      res.headers.append("set-cookie", `${STATE}=; Path=/.netlify/functions/member; Max-Age=0; HttpOnly; Secure; SameSite=Lax`);
      return res;
    }
    return Response.json({ error: "nothing asked" }, { status: 400 });
  } catch (e) {
    return q.has("code") ? closing(false, origin) : Response.json({ error: String(e.message || e) }, { status: 502 });
  }
};
