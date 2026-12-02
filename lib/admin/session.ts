/**
 * Signed admin session cookie (HMAC-SHA256 via Web Crypto, so it runs on Node and on Cloudflare Workers).
 * The cookie only says who signed in and until when; every request still checks the admin list.
 * No "server-only" import here: proxy.ts uses the cookie name.
 */

export const SESSION_COOKIE = "geyfsp_admin";
export const SESSION_HOURS = 8;

export type Session = { email: string; name: string; exp: number };

const enc = new TextEncoder();

function b64url(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromB64url(s: string): Uint8Array<ArrayBuffer> {
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** Demo mode only (fictional data): derive the signing key from the demo login, so the preview needs no extra secret. */
function demoSecret(): string | undefined {
  const pass = process.env.DEMO_ADMIN_PASSWORD;
  if (process.env.GEYFSP_DEMO !== "1" || process.env.SUPABASE_URL || !pass) return undefined;
  return `geyfsp-demo-session/${process.env.DEMO_ADMIN_EMAIL ?? ""}/${pass}`.padEnd(32, ".");
}

async function key(): Promise<CryptoKey> {
  const secret = process.env.ADMIN_SESSION_SECRET || demoSecret();
  if (!secret || secret.length < 32) throw new Error("ADMIN_SESSION_SECRET must be set to at least 32 random characters.");
  return crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

export async function sealSession(email: string, name: string): Promise<string> {
  const session: Session = { email, name, exp: Date.now() + SESSION_HOURS * 3600_000 };
  const body = b64url(enc.encode(JSON.stringify(session)));
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", await key(), enc.encode(body)));
  return `${body}.${b64url(sig)}`;
}

export async function unsealSession(token: string | undefined): Promise<Session | null> {
  if (!token) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  try {
    // crypto.subtle.verify compares in constant time.
    const ok = await crypto.subtle.verify("HMAC", await key(), fromB64url(sig), enc.encode(body));
    if (!ok) return null;
    const s = JSON.parse(new TextDecoder().decode(fromB64url(body))) as Session;
    if (typeof s.email !== "string" || typeof s.exp !== "number" || s.exp < Date.now()) return null;
    return s;
  } catch {
    return null;
  }
}
