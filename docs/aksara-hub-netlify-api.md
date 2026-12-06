# Aksara Hub Netlify API

This API is a metadata and playback-resolution gateway for the native Aksara Hub client. It is not a media proxy. Android Media3 / ExoPlayer should fetch authorized audio streams directly from their providers.

## Endpoints

All endpoints accept GET and OPTIONS.

| Endpoint | Purpose |
| --- | --- |
| `/.netlify/functions/aksara-hub-health` | Service status and provider capability/configuration summary |
| `/.netlify/functions/aksara-hub-catalog?q=...` | Search Audius, Jamendo, MusicBrainz, and Internet Archive |
| `/.netlify/functions/aksara-hub-playback?provider=audius&id=...` | Resolve an Audius stream URL |
| `/.netlify/functions/aksara-hub-playback?provider=jamendo&id=...` | Resolve Jamendo audio only when `audiodownload_allowed` is true |
| `/.netlify/functions/aksara-hub-radio?q=...` | Search Radio Browser stations; optional `country=MY` |
| `/.netlify/functions/aksara-hub-artwork?mbid=...` | Look up release artwork by MusicBrainz release UUID |

Catalog query parameters:
- `q`: required, 2-120 characters.
- `sources`: optional comma-separated list of `audius,jamendo,musicbrainz,internet-archive`.
- `limit`: optional, clamped to the provider-safe range.

## Capability contract

Clients must respect the returned capability and must not infer playback from metadata presence.

- `FULL_PLAYBACK`: provider supplied a direct stream URL for this item.
- `PREVIEW_ONLY`: reserved for future preview integrations; not emitted by the current endpoints.
- `METADATA_ONLY`: identity/catalog data only.
- `RADIO_STREAM`: live radio stream URL.
- `LOCAL_FILE`: native device media; resolved on Android, not by this API.
- `UNAVAILABLE`: playback or source unavailable.

Internet Archive catalog entries are metadata-only in this first backend pass. The Android client must inspect item files and rights before enabling playback. MusicBrainz and Cover Art Archive never grant audio playback rights.

## Netlify environment variables

Set these in Netlify Project configuration > Environment variables, with the Functions runtime scope. Do not put secrets in `netlify.toml` or source control.

| Variable | Required | Purpose |
| --- | --- | --- |
| `JAMENDO_CLIENT_ID` | For Jamendo | Jamendo API access |
| `AUDIUS_API_KEY` | Optional | Add only if the selected Audius API access tier requires it |
| `MUSICBRAINZ_USER_AGENT` | Recommended | Identifiable MusicBrainz client string, e.g. `AksaraHub/1.0 (contact: owner@example.com)` |
| `AKSARA_HUB_API_ENABLED` | Optional | Set to `false` to disable all Hub endpoints |

After changing environment variables, trigger a new deploy so Functions receive the updated values.

## Safety and operations

- No API keys are returned to the client.
- Provider requests use fixed upstream hosts; this is not an arbitrary URL proxy.
- Jamendo playback is blocked unless the API explicitly reports `audiodownload_allowed=true`.
- Stream URLs are returned to Android; Netlify does not relay audio bytes.
- Each function has a Netlify request rate limit.
- Provider failure is isolated: one unavailable catalog provider does not fail the entire multi-provider search.
- The current API is a public mobile-facing endpoint. Rate limiting is abuse control, not user authentication. Add a signed app/session token before introducing user-specific private endpoints or costly operations.
- No scraping, DRM bypass, or unlicensed caching is implemented.

## Local verification

Run:

```sh
npm run test:aksara-hub
```

Live provider smoke tests and Netlify deployment must be run after the site environment variables are configured.
