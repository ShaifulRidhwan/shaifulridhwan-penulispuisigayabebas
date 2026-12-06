import { json, getQuery, fetchJson, methodGuard, safeHttpUrl } from "./lib/aksara-hub.mjs";

export default async (req) => {
  const guard = methodGuard(req);
  if (guard) return guard;
  const provider = getQuery(req, "provider").toLowerCase();
  const id = getQuery(req, "id");
  if (!id || id.length > 160) return json({ error: "TRACK_ID_REQUIRED" }, 400);

  try {
    if (provider === "audius") {
      if (!/^[a-zA-Z0-9_-]+$/.test(id)) return json({ error: "INVALID_TRACK_ID" }, 400);
      const url = new URL(`https://api.audius.co/v1/tracks/${encodeURIComponent(id)}/stream`);
      url.searchParams.set("app_name", "AKSARA_AI");
      if (process.env.AUDIUS_API_KEY) url.searchParams.set("api_key", process.env.AUDIUS_API_KEY);
      const response = await fetch(url, { method: "GET", redirect: "manual", signal: AbortSignal.timeout(9000) });
      if (![301, 302, 303, 307, 308].includes(response.status)) {
        return json({ capability: "UNAVAILABLE", provider, reason: "STREAM_NOT_AVAILABLE" }, 404);
      }
      const streamUrl = safeHttpUrl(response.headers.get("location"));
      if (!streamUrl) return json({ capability: "UNAVAILABLE", provider, reason: "INVALID_STREAM_LOCATION" }, 502);
      return json({ capability: "FULL_PLAYBACK", provider, id, url: streamUrl, delivery: "DIRECT_PROVIDER_STREAM", proxy: false });
    }

    if (provider === "jamendo") {
      if (!process.env.JAMENDO_CLIENT_ID) return json({ capability: "UNAVAILABLE", provider, reason: "MISSING_JAMENDO_CLIENT_ID" }, 503);
      if (!/^\d+$/.test(id)) return json({ error: "INVALID_TRACK_ID" }, 400);
      const url = new URL("https://api.jamendo.com/v3.0/tracks/");
      url.searchParams.set("client_id", process.env.JAMENDO_CLIENT_ID);
      url.searchParams.set("format", "json");
      url.searchParams.set("id", id);
      url.searchParams.set("include", "licenses");
      url.searchParams.set("audioformat", "mp31");
      const data = await fetchJson(url);
      const track = data.results?.[0];
      if (!track) return json({ capability: "UNAVAILABLE", provider, reason: "TRACK_NOT_FOUND" }, 404);
      if (track.audiodownload_allowed !== true) {
        return json({
          capability: "METADATA_ONLY",
          provider,
          id,
          licenseUrl: track.license_ccurl || null,
          reason: "DOWNLOAD_OR_STREAM_NOT_AUTHORIZED"
        }, 403);
      }
      const streamUrl = safeHttpUrl(track.audiodownload || track.audio);
      if (!streamUrl) return json({ capability: "UNAVAILABLE", provider, reason: "NO_AUTHORIZED_AUDIO_URL" }, 404);
      return json({
        capability: "FULL_PLAYBACK",
        provider,
        id,
        url: streamUrl,
        licenseUrl: track.license_ccurl || null,
        delivery: "DIRECT_PROVIDER_STREAM",
        proxy: false
      });
    }

    return json({ capability: "UNAVAILABLE", reason: "PROVIDER_NOT_SUPPORTED" }, 400);
  } catch {
    return json({ capability: "UNAVAILABLE", provider, reason: "PROVIDER_UNAVAILABLE", retryable: true }, 502);
  }
};

export const config = {
  path: "/.netlify/functions/aksara-hub-playback",
  rateLimit: { windowLimit: 45, windowSize: 60, aggregateBy: ["ip", "domain"] }
};
