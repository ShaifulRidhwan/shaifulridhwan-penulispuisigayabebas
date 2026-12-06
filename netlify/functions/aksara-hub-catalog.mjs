import { json, getQuery, validQuery, fetchJson, methodGuard, errorResponse, unavailable } from "./lib/aksara-hub.mjs";

const APP_NAME = "AKSARA_AI";
const LIMIT = 20;

function audiusTrack(track) {
  return {
    id: String(track.id),
    provider: "audius",
    title: track.title || "Untitled",
    artist: track.user?.name || "Unknown artist",
    artwork: track.artwork?.["480x480"] || track.artwork?.["150x150"] || null,
    durationSeconds: Number(track.duration) || null,
    permalink: track.permalink || null,
    capability: "FULL_PLAYBACK"
  };
}

function jamendoTrack(track) {
  return {
    id: String(track.id),
    provider: "jamendo",
    title: track.name || "Untitled",
    artist: track.artist_name || "Unknown artist",
    artwork: track.album_image || track.image || null,
    durationSeconds: Number(track.duration) || null,
    licenseUrl: track.license_ccurl || null,
    audiodownloadAllowed: track.audiodownload_allowed === true,
    capability: track.audiodownload_allowed === true ? "FULL_PLAYBACK" : "METADATA_ONLY"
  };
}

export default async (req) => {
  const guard = methodGuard(req);
  if (guard) return guard;
  const q = getQuery(req, "q");
  if (!validQuery(q)) return json({ error: "QUERY_REQUIRED", minimumLength: 2, maximumLength: 120 }, 400);
  const limit = Math.min(30, Math.max(1, Number(getQuery(req, "limit", String(LIMIT))) || LIMIT));
  const requested = getQuery(req, "sources", "audius,jamendo,musicbrainz,internet-archive")
    .split(",").map(x => x.trim().toLowerCase()).filter(Boolean);
  const allowed = new Set(["audius", "jamendo", "musicbrainz", "internet-archive"]);
  if (requested.some(x => !allowed.has(x))) return json({ error: "UNSUPPORTED_SOURCE" }, 400);

  const results = [];
  const providers = {};
  const jobs = requested.map(async source => {
    try {
      if (source === "audius") {
        const url = new URL("https://api.audius.co/v1/tracks/search");
        url.searchParams.set("query", q);
        url.searchParams.set("limit", String(limit));
        url.searchParams.set("app_name", APP_NAME);
        if (process.env.AUDIUS_API_KEY) url.searchParams.set("api_key", process.env.AUDIUS_API_KEY);
        const data = await fetchJson(url);
        const tracks = Array.isArray(data.data) ? data.data : [];
        results.push(...tracks.map(audiusTrack));
        providers.audius = { ok: true, count: tracks.length };
      } else if (source === "jamendo") {
        if (!process.env.JAMENDO_CLIENT_ID) {
          providers.jamendo = unavailable("jamendo", "MISSING_JAMENDO_CLIENT_ID");
          return;
        }
        const url = new URL("https://api.jamendo.com/v3.0/tracks/");
        url.searchParams.set("client_id", process.env.JAMENDO_CLIENT_ID);
        url.searchParams.set("format", "json");
        url.searchParams.set("limit", String(limit));
        url.searchParams.set("search", q);
        url.searchParams.set("include", "licenses");
        url.searchParams.set("audioformat", "mp31");
        const data = await fetchJson(url);
        const tracks = Array.isArray(data.results) ? data.results : [];
        results.push(...tracks.map(jamendoTrack));
        providers.jamendo = { ok: true, count: tracks.length };
      } else if (source === "musicbrainz") {
        const url = new URL("https://musicbrainz.org/ws/2/recording/");
        url.searchParams.set("query", q);
        url.searchParams.set("fmt", "json");
        url.searchParams.set("limit", String(Math.min(limit, 25)));
        const data = await fetchJson(url, { headers: { "user-agent": process.env.MUSICBRAINZ_USER_AGENT || "AksaraHub/1.0 (media-catalog)" } });
        const recordings = Array.isArray(data.recordings) ? data.recordings : [];
        results.push(...recordings.map(item => ({
          id: item.id,
          provider: "musicbrainz",
          title: item.title || "Untitled",
          artist: item["artist-credit"]?.map(x => x.name || x.artist?.name).filter(Boolean).join("") || "Unknown artist",
          release: item.releases?.[0]?.title || null,
          releaseMbid: item.releases?.[0]?.id || null,
          durationSeconds: Number(item.length) ? Math.round(Number(item.length) / 1000) : null,
          capability: "METADATA_ONLY"
        })));
        providers.musicbrainz = { ok: true, count: recordings.length };
      } else if (source === "internet-archive") {
        const url = new URL("https://archive.org/advancedsearch.php");
        const archiveTerm = q.replace(/[^\\p{L}\\p{N} _-]/gu, " ").replace(/\\s+/g, " ").trim();
        if (!archiveTerm) { providers["internet-archive"] = unavailable("internet-archive", "INVALID_QUERY"); return; }
        url.searchParams.set("q", `mediatype:audio AND title:"${archiveTerm}"`);
        for (const field of ["identifier", "title", "creator", "year"]) url.searchParams.append("fl[]", field);
        url.searchParams.set("rows", String(limit));
        url.searchParams.set("output", "json");
        const data = await fetchJson(url);
        const docs = data.response?.docs || [];
        results.push(...docs.map(item => ({
          id: item.identifier,
          provider: "internet-archive",
          title: item.title || item.identifier,
          artist: Array.isArray(item.creator) ? item.creator.join(", ") : item.creator || "Unknown creator",
          year: item.year || null,
          capability: "METADATA_ONLY",
          rightsCheckRequired: true
        })));
        providers["internet-archive"] = { ok: true, count: docs.length };
      }
    } catch (error) {
      providers[source] = { ok: false, error: "PROVIDER_UNAVAILABLE" };
    }
  });
  await Promise.all(jobs);
  return json({
    ok: true,
    query: q,
    results,
    providers,
    capabilities: ["FULL_PLAYBACK", "PREVIEW_ONLY", "METADATA_ONLY", "RADIO_STREAM", "LOCAL_FILE", "UNAVAILABLE"],
    note: "Playback capability is provider- and item-specific. Metadata availability does not grant playback rights."
  }, 200, { "cache-control": "public, max-age=30, stale-while-revalidate=60" });
};

export const config = {
  path: "/.netlify/functions/aksara-hub-catalog",
  rateLimit: { windowLimit: 60, windowSize: 60, aggregateBy: ["ip", "domain"] }
};
