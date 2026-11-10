// @ts-nocheck — plain JavaScript (no type annotations) so the same file runs under Deno and is unit-tested with Node.
// Browser access to the study assistant: CORS for an explicit list of allowed origins, and the project keys (legacy or new format).
//
//   ALLOWED_ORIGINS   (secret, comma separated) e.g. "https://complab.pages.dev,https://complab.example.com"
//                     - an exact origin, or "https://*.complab.pages.dev" for Cloudflare preview deployments of the same project
//                     - unset or empty: NO browser origin is allowed (the Flutter app sends no Origin header and is unaffected)
//   Keys: the platform injects SUPABASE_ANON_KEY / SUPABASE_SERVICE_ROLE_KEY (legacy) and SUPABASE_PUBLISHABLE_KEYS / SUPABASE_SECRET_KEYS
//         (JSON dictionaries, entry "default"). The legacy names are used while they exist, otherwise the new ones.
//         Nothing here is ever sent to the browser.

export const ALLOW_HEADERS = "authorization, x-client-info, apikey, content-type, x-retry-count";
export const ALLOW_METHODS = "POST, OPTIONS";

export function parseOrigins(raw) {
  return String(raw || "").split(",").map((s) => s.trim().replace(/\/+$/, "")).filter(Boolean);
}

/** true when `origin` (the request's Origin header) is in the list; supports one leading "*." wildcard label per entry. */
export function originAllowed(origin, list) {
  if (!origin) return false;
  let u;
  try { u = new URL(origin); } catch (_) { return false; }
  if (u.origin !== origin.replace(/\/+$/, "")) return false; // only a bare origin, never a path
  for (const e of list) {
    if (e === origin) return true;
    const m = /^(https?):\/\/\*\.(.+)$/.exec(e);
    if (m && u.protocol === m[1] + ":" && u.hostname.endsWith("." + m[2]) && !u.port) return true;
  }
  return false;
}

/** CORS headers for this request ({} when the origin is not allowed — the browser then blocks the response). */
export function corsHeaders(origin, list) {
  if (!originAllowed(origin, list)) return { "Vary": "Origin" };
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Headers": ALLOW_HEADERS,
    "Access-Control-Allow-Methods": ALLOW_METHODS,
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  };
}

/** Wraps a handler: answers the preflight, and adds the CORS headers to every response (streams included, body untouched). */
export function withCors(handler, getEnv) {
  return async (req) => {
    const origin = req.headers.get("Origin");
    const list = parseOrigins(getEnv("ALLOWED_ORIGINS"));
    const h = corsHeaders(origin, list);
    if (req.method === "OPTIONS") return new Response(null, { status: originAllowed(origin, list) ? 204 : 403, headers: h });
    let res;
    try { res = await handler(req); } catch (e) {
      // an unexpected failure must still reach the browser as a readable answer (without CORS headers it looks like a network error)
      console.error("study-assistant:", e && e.stack || e);
      res = new Response(JSON.stringify({ status: "error", answer: "تعذّر إكمال الطلب الآن. حاول لاحقاً." }), { status: 500, headers: { "content-type": "application/json; charset=utf-8" } });
    }
    const headers = new Headers(res.headers);
    for (const [k, v] of Object.entries(h)) headers.set(k, v);
    return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
  };
}

function fromDict(raw) {
  if (!raw) return null;
  try { const d = JSON.parse(raw); if (typeof d === "string") return d; return d && (d.default || Object.values(d)[0]) || null; } catch (_) { return null; }
}

/** { url, anon, service } from the function's environment (legacy names first, then the new key dictionaries). */
export function projectKeys(getEnv) {
  return {
    url: getEnv("SUPABASE_URL") || null,
    anon: getEnv("SUPABASE_ANON_KEY") || fromDict(getEnv("SUPABASE_PUBLISHABLE_KEYS")),
    service: getEnv("SUPABASE_SERVICE_ROLE_KEY") || fromDict(getEnv("SUPABASE_SECRET_KEYS")),
  };
}

/** The user's access token from "Authorization: Bearer <jwt>" (null when absent or not a JWT — an API key is never accepted as a user). */
export function bearerToken(h) {
  const m = /^Bearer\s+(\S+)$/i.exec(String(h || "").trim());
  if (!m) return null;
  const t = m[1];
  return /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*$/.test(t) ? t : null;
}
