import test from "node:test";
import assert from "node:assert/strict";
import { onRequestGet } from "../functions/category/[slug].js";

const env = {
  SUPABASE_URL: "https://example.supabase.co",
  SUPABASE_ANON_KEY: "test-anon-key",
  ASSETS: {
    fetch: async () => new Response('<!doctype html><html lang="uk"><head><title>Old</title><meta name="description" content="Old"><script type="application/ld+json">{}</script></head><body><div id="root"></div></body></html>', {
      status: 200, headers: { "Content-Type": "text/html; charset=utf-8" }
    })
  }
};

test("category landing page renders unique SEO metadata, schema and crawlable product links", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    const endpoint = new URL(url);
    assert.equal(endpoint.pathname, "/rest/v1/products");
    assert.equal(endpoint.searchParams.get("category"), "eq.Електроніка");
    assert.equal(endpoint.searchParams.get("status"), "eq.published");
    assert.equal(options.headers.apikey, "test-anon-key");
    return new Response(JSON.stringify([{
      id: "529f561f-1558-484c-bff3-95ca665915d1",
      title: "HDMI-адаптер",
      category: "Електроніка",
      description: "Опис товару",
      image_url: "https://cdn.example.com/item.jpg",
      price_uah: 2000
    }]), { status: 200 });
  };
  try {
    const response = await onRequestGet({
      request: new Request("https://amazonsan.pages.dev/category/elektronika"),
      params: { slug: "elektronika" },
      env
    });
    const html = await response.text();
    assert.equal(response.status, 200);
    assert.match(html, /<title>Електроніка — товари з Amazon в Україні \| AMAZONSAN<\/title>/);
    assert.match(html, /rel="canonical" href="https:\/\/amazonsan\.pages\.dev\/category\/elektronika"/);
    assert.match(html, /name="robots" content="index,follow,max-image-preview:large"/);
    assert.match(html, /<div id="root"><\\/div><main class="seo-category-page"/);
    assert.match(html, /#root\\{display:none!important\\}/);
    assert.match(html, /<h1>Електроніка — товари з Amazon в Україні<\/h1>/);
    assert.match(html, /href="https:\/\/amazonsan\.pages\.dev\/product\/529f561f-1558-484c-bff3-95ca665915d1">HDMI-адаптер<\/a>/);
    assert.match(html, /"@type":"CollectionPage"/);
    assert.match(html, /"@type":"ItemList"/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("category route returns 404 for unknown or empty categories", async () => {
  const unknown = await onRequestGet({ params: { slug: "not-a-category" }, env });
  assert.equal(unknown.status, 404);
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response("[]", { status: 200 });
  try {
    const empty = await onRequestGet({ params: { slug: "elektronika" }, env });
    assert.equal(empty.status, 404);
    assert.equal(empty.headers.get("x-robots-tag"), "noindex");
  } finally {
    globalThis.fetch = originalFetch;
  }
});
