// Members, signed in with Patreon. Who someone is lives in a signed cookie, so nothing about them is stored on our side.
// The cookie is signed with PATREON_CLIENT_SECRET, which Netlify already has.
import { createHmac, timingSafeEqual } from "node:crypto";

export const COOKIE = "grounded_member";
export const JOIN_CENTS = 600; // membership is £6 a month
export const TRACKLIST_CENTS = JOIN_CENTS; // and it comes with full tracklists, as do the older tiers above it
const secret = () => process.env.MEMBER_SECRET || process.env.PATREON_CLIENT_SECRET || "";
const b64 = s => Buffer.from(s).toString("base64url");
const sign = data => createHmac("sha256", secret()).update(data).digest("base64url");

export function makeCookie(member, days = 30) {
  const body = b64(JSON.stringify({ ...member, exp: Date.now() + days * 864e5 }));
  return `${COOKIE}=${body}.${sign(body)}; Path=/; Max-Age=${days * 86400}; HttpOnly; Secure; SameSite=Lax`;
}
export const clearCookie = () => `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`;

export function memberFrom(req) {
  const raw = (req.headers.get("cookie") || "").split(/;\s*/).find(c => c.startsWith(COOKIE + "="));
  if (!raw || !secret()) return null;
  const [body, mac] = raw.slice(COOKIE.length + 1).split(".");
  if (!body || !mac) return null;
  const want = Buffer.from(sign(body)), got = Buffer.from(mac);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  try {
    const m = JSON.parse(Buffer.from(body, "base64url").toString());
    return m.exp > Date.now() ? m : null;
  } catch (_) { return null; }
}
