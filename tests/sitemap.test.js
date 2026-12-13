import test from "node:test";
import assert from "node:assert/strict";
import { onRequestGet } from "../functions/sitemap.xml.js";

const env = {
  SUPABASE_URL: "https://example.supabase.co",
  SUPABASE_ANON_KEY: "test-anon-key"
};

test("sitemap returns valid XML with published product URLs and safe image metadata", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    const parsed = new URL(url);
    assert.equal(parsed.pathname, "/rest/v1/products");
    assert.equal(parsed.searchParams.get("status"), "eq.published");
    assert.equal(options.headers.apikey, "test-anon-key");
    assert.equal(options.headers.Authorization, undefined);
    return new Response(JSON.stringify([
      {
        id: "529f561f-1558-484c-bff3-95ca665915d1",
        updated_at: "2026-12-05T12:00:00.000Z",
        title: "Навушники Sony & Friends",
        image_url: "https://cdn.example.com/sony.jpg"
      },
      {
        id: "not-a-uuid",
        updated_at: "invalid",
        title: "Invalid",
        image_url: "javascript:alert(1)"
      }
    ]), { status: 200, headers: { "Content-Type": "application/json" } });
  };

  try {
    const response = await onRequestGet({ env });
    const xml = await response.text();
    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-type"), /^application\/xml; charset=utf-8$/i);
    assert.match(xml, /^<\?xml version="1\.0" encoding="UTF-8"\?>/);
    assert.match(xml, /xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9"/);
    assert.match(xml, /xmlns:image="http:\/\/www\.google\.com\/schemas\/sitemap-image\/1\.1"/);
    assert.match(xml, /<loc>https:\/\/amazonsan\.pages\.dev\/<\/loc>/);
    assert.match(xml, /https:\/\/amazonsan\.pages\.dev\/product\/529f561f-1558-484c-bff3-95ca665915d1/);
    assert.match(xml, /<lastmod>2026-12-05T12:00:00\.000Z<\/lastmod>/);
    assert.match(xml, /<image:loc>https:\/\/cdn\.example\.com\/sony\.jpg<\/image:loc>/);
    assert.match(xml, /Навушники Sony &amp; Friends/);
    assert.doesNotMatch(xml, /not-a-uuid|javascript:/);
    assert.equal(response.headers.get("cache-control"), "public, max-age=0, s-maxage=300, stale-while-revalidate=60");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("sitemap uses the active custom domain when configured", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response("[]", { status: 200 });

  try {
    const response = await onRequestGet({
      request: new Request("https://shop.example.com/sitemap.xml"),
      env
    });
    const xml = await response.text();
    assert.equal(response.status, 200);
    assert.match(xml, /<loc>https:\/\/shop\.example\.com\/<\/loc>/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("sitemap returns a non-cacheable error when the product database is unavailable", async () => {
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

test("sitemap rejects missing or invalid Supabase configuration", async () => {
  const missing = await onRequestGet({ env: {} });
  assert.equal(missing.status, 503);
  assert.equal(missing.headers.get("cache-control"), "no-store");

  const invalid = await onRequestGet({
    env: { SUPABASE_URL: "http://example.supabase.co", SUPABASE_ANON_KEY: "test" }
  });
  assert.equal(invalid.status, 503);
});
