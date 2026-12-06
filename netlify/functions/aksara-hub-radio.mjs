import { json, getQuery, validQuery, fetchJson, methodGuard } from "./lib/aksara-hub.mjs";

export default async (req) => {
  const guard = methodGuard(req);
  if (guard) return guard;
  const name = getQuery(req, "q");
  const country = getQuery(req, "country").toUpperCase();
  if (name && !validQuery(name, 2, 100)) return json({ error: "INVALID_QUERY" }, 400);
  if (country && !/^[A-Z]{2}$/.test(country)) return json({ error: "INVALID_COUNTRY_CODE" }, 400);
  const url = new URL("https://all.api.radio-browser.info/json/stations/search");
  if (name) url.searchParams.set("name", name);
  if (country) url.searchParams.set("countrycode", country);
  url.searchParams.set("limit", String(Math.min(50, Math.max(1, Number(getQuery(req, "limit", "25")) || 25))));
  url.searchParams.set("hidebroken", "true");
  try {
    const stations = await fetchJson(url, { headers: { "user-agent": "AksaraHub/1.0 (radio-directory)" } });
    const results = (Array.isArray(stations) ? stations : []).map(station => ({
      id: station.stationuuid,
      name: station.name || "Unnamed station",
      country: station.country || null,
      countryCode: station.countrycode || null,
      language: station.language || null,
      tags: station.tags || null,
      favicon: station.favicon || null,
      homepage: station.homepage || null,
      streamUrl: station.url_resolved || station.url || null,
      codec: station.codec || null,
      bitrate: Number(station.bitrate) || null,
      capability: "RADIO_STREAM"
    })).filter(item => item.streamUrl && /^https?:\/\//i.test(item.streamUrl));
    return json({ ok: true, results, count: results.length }, 200, { "cache-control": "public, max-age=120, stale-while-revalidate=300" });
  } catch {
    return json({ error: "RADIO_DIRECTORY_UNAVAILABLE", retryable: true }, 502);
  }
};

export const config = {
  path: "/.netlify/functions/aksara-hub-radio",
  rateLimit: { windowLimit: 60, windowSize: 60, aggregateBy: ["ip", "domain"] }
};
