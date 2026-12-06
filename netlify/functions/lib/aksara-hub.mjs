const APP_ORIGIN = "*";
export const CACHE = "public, max-age=60, stale-while-revalidate=300";

export function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "access-control-allow-origin": APP_ORIGIN,
      "access-control-allow-methods": "GET, OPTIONS",
      "access-control-allow-headers": "Content-Type",
      "x-content-type-options": "nosniff",
      ...extraHeaders
    }
  });
}

export function preflight() {
  return new Response(null, {
    status: 204,
    headers: {
      "access-control-allow-origin": APP_ORIGIN,
      "access-control-allow-methods": "GET, OPTIONS",
      "access-control-allow-headers": "Content-Type",
      "access-control-max-age": "86400"
    }
  });
}

export function getQuery(req, key, fallback = "") {
  return new URL(req.url).searchParams.get(key)?.trim() ?? fallback;
}

export function validQuery(value, min = 2, max = 120) {
  return typeof value === "string" && value.length >= min && value.length <= max;
}

export function safeHttpUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

export async function fetchJson(url, { headers = {}, timeoutMs = 9000 } = {}) {
  const response = await fetch(url, {
    headers: { accept: "application/json", ...headers },
    signal: AbortSignal.timeout(timeoutMs),
    redirect: "follow"
  });
  if (!response.ok) throw new Error(`UPSTREAM_${response.status}`);
  return response.json();
}

export function unavailable(source, reason = "NOT_CONFIGURED") {
  return { source, capability: "UNAVAILABLE", reason };
}

export function methodGuard(req) {
  if (req.method === "OPTIONS") return preflight();
  if (req.method !== "GET") return json({ error: "METHOD_NOT_ALLOWED" }, 405, { allow: "GET, OPTIONS" });
  if (process.env.AKSARA_HUB_API_ENABLED === "false") return json({ error: "SERVICE_DISABLED" }, 503);
  return null;
}

export function errorResponse(error, source = "aksara-hub") {
  const message = String(error?.message || "");
  const status = message.startsWith("UPSTREAM_") ? Number(message.slice(9)) || 502 : 502;
  return json({ error: "UPSTREAM_UNAVAILABLE", source, retryable: true }, status >= 500 ? 502 : status);
}
