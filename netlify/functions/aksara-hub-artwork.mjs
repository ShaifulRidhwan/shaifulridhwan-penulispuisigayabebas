import { json, getQuery, methodGuard, safeHttpUrl } from "./lib/aksara-hub.mjs";

export default async (req) => {
  const guard = methodGuard(req);
  if (guard) return guard;
  const mbid = getQuery(req, "mbid");
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(mbid)) {
    return json({ error: "VALID_RELEASE_MBID_REQUIRED" }, 400);
  }
  try {
    const response = await fetch(`https://coverartarchive.org/release/${encodeURIComponent(mbid)}`, {
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(8000),
      redirect: "follow"
    });
    if (response.status === 404) return json({ ok: true, mbid, artwork: null, capability: "UNAVAILABLE" }, 200);
    if (!response.ok) throw new Error("CAA_UPSTREAM");
    const data = await response.json();
    const images = (data.images || []).map(image => ({
      front: image.front === true,
      types: image.types || [],
      thumbnails: Object.fromEntries(Object.entries(image.thumbnails || {}).map(([size, url]) => [size, safeHttpUrl(url)]).filter(([, url]) => url)),
      image: safeHttpUrl(image.image)
    })).filter(image => image.image || Object.keys(image.thumbnails).length);
    return json({ ok: true, mbid, artwork: images, capability: images.length ? "METADATA_ONLY" : "UNAVAILABLE" }, 200, {
      "cache-control": "public, max-age=3600, stale-while-revalidate=86400"
    });
  } catch {
    return json({ error: "ARTWORK_LOOKUP_UNAVAILABLE", retryable: true }, 502);
  }
};

export const config = {
  path: "/.netlify/functions/aksara-hub-artwork",
  rateLimit: { windowLimit: 90, windowSize: 60, aggregateBy: ["ip", "domain"] }
};
