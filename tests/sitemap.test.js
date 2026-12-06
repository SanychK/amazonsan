import test from "node:test";
import assert from "node:assert/strict";
import { onRequestGet } from "../functions/sitemap.xml.js";

const env = {
  SUPABASE_URL: "https://example.supabase.co",
  SUPABASE_ANON_KEY: "test-anon-key"
};

test("sitemap returns XML with homepage and valid published product URLs", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    const parsed = new URL(url);
    assert.equal(parsed.pathname, "/rest/v1/products");
    assert.equal(parsed.searchParams.get("status"), "eq.published");
    assert.equal(options.headers.apikey, "test-anon-key");
    return new Response(JSON.stringify([
      { id: "529f561f-1558-484c-bff3-95ca665915d1", updated_at: "2026-12-05T12:00:00.000Z" },
      { id: "not-a-uuid", updated_at: "invalid" }
    ]), { status: 200, headers: { "Content-Type": "application/json" } });
  };

  try {
    const response = await onRequestGet({ env });
    const xml = await response.text();
    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-type"), /^application\/xml; charset=utf-8$/i);
    assert.match(xml, /^<\?xml version="1\.0" encoding="UTF-8"\?>/);
    assert.match(xml, /<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/);
    assert.match(xml, /<loc>https:\/\/amazonsan\.pages\.dev\/\<\/loc>/);
    assert.match(xml, /https:\/\/amazonsan\.pages\.dev\/product\/529f561f-1558-484c-bff3-95ca665915d1/);
    assert.match(xml, /<lastmod>2026-12-05T12:00:00\.000Z<\/lastmod>/);
    assert.doesNotMatch(xml, /not-a-uuid/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("sitemap returns a non-cacheable error when the database is unavailable", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response("database unavailable", { status: 503 });

  try {
    const response = await onRequestGet({ env });
    assert.equal(response.status, 502);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.match(await response.text(), /database status 503/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("sitemap rejects missing Supabase configuration", async () => {
  const response = await onRequestGet({ env: {} });
  assert.equal(response.status, 503);
  assert.match(await response.text(), /configuration is incomplete/i);
});
