import test from "node:test";
import assert from "node:assert/strict";

const base = "https://example.netlify.app/.netlify/functions/";

async function call(name, query = "", method = "GET") {
  const mod = await import(`../netlify/functions/${name}.mjs`);
  return mod.default(new Request(base + name + query, { method }));
}

test("Hub catalog rejects missing and undersized search queries", async () => {
  const missing = await call("aksara-hub-catalog");
  assert.equal(missing.status, 400);
  assert.equal((await missing.json()).error, "QUERY_REQUIRED");
  const short = await call("aksara-hub-catalog", "?q=a");
  assert.equal(short.status, 400);
});

test("Hub playback refuses missing IDs and unknown providers", async () => {
  const missing = await call("aksara-hub-playback", "?provider=audius");
  assert.equal(missing.status, 400);
  const unknown = await call("aksara-hub-playback", "?provider=other&id=abc");
  assert.equal(unknown.status, 400);
});

test("Hub radio validates country codes before upstream requests", async () => {
  const response = await call("aksara-hub-radio", "?country=Malaysia");
  assert.equal(response.status, 400);
  assert.equal((await response.json()).error, "INVALID_COUNTRY_CODE");
});

test("Hub artwork requires a valid MusicBrainz release UUID", async () => {
  const response = await call("aksara-hub-artwork", "?mbid=not-a-uuid");
  assert.equal(response.status, 400);
  assert.equal((await response.json()).error, "VALID_RELEASE_MBID_REQUIRED");
});

test("Hub endpoints support CORS preflight without upstream access", async () => {
  const response = await call("aksara-hub-health", "", "OPTIONS");
  assert.equal(response.status, 204);
  assert.equal(response.headers.get("access-control-allow-origin"), "*");
});

test("Hub health reports provider roles without exposing credentials", async () => {
  const response = await call("aksara-hub-health");
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.service, "aksara-hub-api");
  assert.equal(body.providers.musicbrainz.role, "metadata-only");
  assert.equal(body.providers.localMusic.role, "native-device-library; Android-side");
  assert.equal(JSON.stringify(body).includes(process.env.JAMENDO_CLIENT_ID || "__not_a_real_secret__"), false);
});
