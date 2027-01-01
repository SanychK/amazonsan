import test from "node:test";
import assert from "node:assert/strict";
import { onRequestGet } from "../functions/index.js";

const env = {
  SUPABASE_URL: "https://example.supabase.co",
  SUPABASE_ANON_KEY: "test-anon-key",
  ASSETS: {
    fetch: async () => new Response(`<!doctype html>
<html lang="uk">
<head>
<meta name="description" content="Old description">
<meta property="og:description" content="Old social description">

<script type="application/ld+json">
{"@context":"https://schema.org","@graph":[{"@type":"WebSite","name":"OLD STATIC WEBSITE"},{"@type":"Organization","name":"OLD STATIC ORGANIZATION","logo":"https://amazonsan.pages.dev/favicon.svg"}]}
</script>
</head>
<body><div id="root"></div><script type="module" src="/src/main.jsx"></script></body>
</html>`, {
      status: 200,
      headers: { "Content-Type": "text/html; charset=utf-8" }
    })
  }
};

test("homepage exposes visible crawlable product links and structured catalog data", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    const endpoint = new URL(url);
    assert.equal(endpoint.pathname, "/rest/v1/products");
    assert.equal(endpoint.searchParams.get("status"), "eq.published");
    assert.equal(endpoint.searchParams.get("limit"), "24");
    assert.equal(options.headers.apikey, "test-anon-key");
    assert.equal(options.headers.Authorization, "Bearer test-anon-key");
    return new Response(JSON.stringify([
      {
        id: "529f561f-1558-484c-bff3-95ca665915d1",
        title: "Навушники Sony & Friends",
        brand: "Sony",
        model: "WH-1000XM",
        category: "Електроніка",
        subcategory: "Аудіо",
        description: "Опис товару з характеристиками.",
        image_url: "https://cdn.example.com/sony.jpg"
      },
      {
        id: "not-a-uuid",
        title: "<script>alert(1)</script>",
        image_url: "javascript:alert(1)"
      }
    ]), { status: 200 });
  };

  try {
    const response = await onRequestGet({
      request: new Request("https://preview.example/"),
      env
    });
    const html = await response.text();

    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-type"), /text\/html; charset=utf-8/i);
    assert.match(response.headers.get("cache-control"), /no-store/);
    assert.match(html, /Товари з Amazon в Україні в каталозі AMAZONSAN \(Амазонсан\)/);
    assert.match(html, /<meta name="description" content="Товари з Amazon в Україні в каталозі AMAZONSAN \(Амазонсан\)/);
    assert.match(html, /<link rel="canonical" href="https:\/\/amazonsan\.pages\.dev\/">/);
    assert.match(html, /<meta property="og:url" content="https:\/\/amazonsan\.pages\.dev\/">/);
    assert.match(html, /<meta property="og:image" content="https:\/\/amazonsan\.pages\.dev\/hero-showcase\.png">/);
    assert.doesNotMatch(html, /twitter:/i);
    assert.doesNotMatch(html, /preview\.example/);
    assert.doesNotMatch(html, /<details class="seo-crawlable-catalog">/);
    assert.match(html, /<nav aria-label="Категорії каталогу AMAZONSAN">/);
    assert.match(html, /href="https:\/\/amazonsan\.pages\.dev\/category\/elektronika">Електроніка<\/a>/);
    assert.match(html, /<section class="seo-home-catalog" aria-labelledby="seo-home-catalog-title">/);
    assert.match(html, /<h1 id="seo-home-catalog-title">Каталог товарів AMAZONSAN — товари з Amazon в Україні<\/h1>/);
    assert.match(html, /Каталог товарів AMAZONSAN/);
    assert.ok(html.indexOf('<section class="seo-home-catalog"') > html.indexOf('<div id="root"></div>'), "catalog content must remain outside the React root");
    assert.match(html, /<a href="https:\/\/amazonsan\.pages\.dev\/product\/529f561f-1558-484c-bff3-95ca665915d1">Навушники Sony &amp; Friends<\/a>/);
    assert.match(html, /Опис товару з характеристиками\./);
    assert.doesNotMatch(html, /not-a-uuid|javascript:|<script>alert\(1\)<\/script>/);
    assert.match(html, /application\/ld\+json/);
    assert.match(html, /"name":"Навушники Sony & Friends"/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("homepage sends new-format Supabase API keys only in apikey", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (_url, options) => {
    assert.equal(options.headers.apikey, "sb_publishable_test-key");
    assert.equal(options.headers.Authorization, undefined);
    return new Response("[]", { status: 200 });
  };

  try {
    const response = await onRequestGet({
      request: new Request("https://amazonsan.pages.dev/"),
      env: { ...env, SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test-key" }
    });
    assert.equal(response.status, 200);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("homepage remains available with SEO metadata when the product database is unavailable", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response("database unavailable", { status: 503 });

  try {
    const response = await onRequestGet({
      request: new Request("https://preview.example/"),
      env
    });
    const html = await response.text();
    assert.equal(response.status, 200);
    assert.doesNotMatch(html, /AMAZONSAN · КАТАЛОГ ТОВАРІВ|Знаходьте цікаві товари з Amazon|as-seo-home/);
    assert.match(html, /<div id="root"><\/div>/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("homepage returns a clear error when the static application cannot be loaded", async () => {
  const response = await onRequestGet({
    request: new Request("https://preview.example/"),
    env: { ASSETS: { fetch: async () => new Response("missing", { status: 404 }) } }
  });
  assert.equal(response.status, 502);
});

test("homepage replaces the static JSON-LD instead of emitting duplicate schema graphs", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify([{
    id: "529f561f-1558-484c-bff3-95ca665915d1",
    title: "Тестовий товар",
    brand: "Тест",
    model: "T-1",
    category: "Електроніка",
    subcategory: "Аудіо",
    description: "Опис тестового товару",
    image_url: "https://cdn.example.com/test.jpg"
  }]), { status: 200 });

  try {
    const response = await onRequestGet({ request: new Request("https://amazonsan.pages.dev/"), env });
    const html = await response.text();
    const scripts = html.split('<script type="application/ld+json">').length - 1;
    assert.equal(response.status, 200);
    assert.equal(scripts, 1);
    assert.ok(html.includes(`"@id":"https://amazonsan.pages.dev/#website"`));
    assert.match(html, /"@type":"Organization"/);
    assert.match(html, /"@type":"ItemList"/);
    assert.match(html, /"name":"Тестовий товар"/);
    assert.ok(!html.includes(`"logo":"https://amazonsan.pages.dev/favicon.svg"`));
  } finally {
    globalThis.fetch = originalFetch;
  }
});
