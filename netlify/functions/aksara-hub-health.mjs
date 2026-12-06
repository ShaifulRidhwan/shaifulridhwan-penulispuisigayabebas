import { json, methodGuard } from "./lib/aksara-hub.mjs";

export default async (req) => {
  const guard = methodGuard(req);
  if (guard) return guard;
  const enabled = process.env.AKSARA_HUB_API_ENABLED !== "false";
  if (!enabled) return json({ ok: false, enabled: false, service: "aksara-hub-api" }, 503);
  return json({
    ok: true,
    enabled: true,
    service: "aksara-hub-api",
    version: "1.0.0",
    providers: {
      audius: { configured: true, role: "catalog-and-stream-resolution", credential: process.env.AUDIUS_API_KEY ? "configured" : "optional" },
      jamendo: { configured: Boolean(process.env.JAMENDO_CLIENT_ID), role: "catalog-and-license-checked-playback" },
      musicbrainz: { configured: true, role: "metadata-only" },
      coverArtArchive: { configured: true, role: "artwork-only" },
      radioBrowser: { configured: true, role: "radio-directory-and-stream-url" },
      internetArchive: { configured: true, role: "archive-catalog; item-rights-check-required" },
      listenBrainz: { configured: false, role: "discovery-and-listening-history; user-token-integration-pending" },
      localMusic: { configured: false, role: "native-device-library; Android-side" }
    },
    playbackArchitecture: "Android Media3 / ExoPlayer; Netlify resolves provider metadata and authorized stream URLs, never proxies media bytes.",
    capabilities: ["FULL_PLAYBACK", "PREVIEW_ONLY", "METADATA_ONLY", "RADIO_STREAM", "LOCAL_FILE", "UNAVAILABLE"]
  });
};

export const config = {
  path: "/.netlify/functions/aksara-hub-health",
  rateLimit: { windowLimit: 120, windowSize: 60, aggregateBy: ["ip", "domain"] }
};
