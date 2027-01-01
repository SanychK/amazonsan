import test from "node:test";
import assert from "node:assert/strict";
import { onRequestGet } from "../functions/product/[id].js";

const productId = "529f561f-1558-484c-bff3-95ca665915d1";
const env = {
  SUPABASE_URL: "https://example.supabase.co",
  SUPABASE_ANON_KEY: "test-anon-key",
  SITE_URL: "https://amazonsan.pages.dev",
  ASSETS: {
    fetch: async () => new Response(`<!doctype html>
<html lang="uk">
<head>
<title>AMAZONSAN — каталог товарів з Amazon</title>
<meta name="description" content="Каталог товарів">
<meta property="og:type" content="website">
<meta property="og:title" content="AMAZONSAN">
<meta property="og:description" content="Каталог товарів">
<meta property="og:url" content="https://amazonsan.pages.dev/">
<meta property="og:image" content="https://amazonsan.pages.dev/favicon.svg">
<script type="application/ld+json">
{"@context":"https://schema.org","@graph":[{"@type":"WebSite","name":"OLD STATIC WEBSITE"},{"@type":"Organization","name":"OLD STATIC ORGANIZATION"}]}
</script>
</head>
<body><div id="root"></div><script type="module" src="/src/main.jsx"></script></body>
</html>`, { status: 200 })
  }
};

test("product route returns crawlable product metadata and safe fallback content", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    const endpoint = new URL(url);
    assert.equal(endpoint.pathname, "/rest/v1/products");
    assert.equal(endpoint.searchParams.get("id"), `eq.${productId}`);
    assert.equal(endpoint.searchParams.get("status"), "eq.published");
    assert.equal(options.headers.apikey, "test-anon-key");
    assert.equal(options.headers.Authorization, "Bearer test-anon-key");
    return new Response(JSON.stringify([{
      id: productId,
      title: "Навушники Sony & Friends",
      brand: "Sony",
      model: "WH-1000XM",
      category: "Електроніка",
      subcategory: "Телевізори та аудіо",
      description: "Опис товару з характеристиками. Підклю Каталог товарі",
      specs: ["Потужність: 5 Вт", "<script>alert(1)</script>"],
      image_url: "https://cdn.example.com/sony.jpg",
      image_urls: ["https://cdn.example.com/sony.jpg", "https://cdn.example.com/sony-side.jpg"],
      sku: "SONY-123",
      price_uah: 4999,
      stock_status: "in_stock",
      status: "published"
    }]), { status: 200 });
  };

  try {
    const response = await onRequestGet({
      request: new Request(`https://amazonsan.pages.dev/product/${productId}`),
      params: { id: productId },
      env
    });
    const html = await response.text();
    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-type"), /text\/html; charset=utf-8/i);
    assert.match(response.headers.get("cache-control"), /no-store/);
    assert.match(html, /<title>Навушники Sony &amp; Friends — AMAZONSAN<\/title>/);
    assert.match(html, new RegExp(`<link rel="canonical" href="https://amazonsan\\.pages\\.dev/product/${productId}">`));
    assert.match(html, /<meta property="og:type" content="product">/);
    assert.match(html, /<div id="root"><\/div>\s*<main id="amazonsan-server-product-content" class="seo-product-page">/);
    assert.match(html, /<h1>Навушники Sony &amp; Friends<\/h1>/);
    assert.match(html, /id="amazonsan-product-page-styles"/);
    assert.match(html, /amazonsan-product-app-ready #amazonsan-server-product-content/);
    assert.match(html, /Наявність: В наявності/);
    assert.match(html, /Опис товару з характеристиками/);
    assert.doesNotMatch(html, /Підк(?:лю)?\s+Каталог\s+товар(?:і|ів)/i);
    assert.match(html, /Потужність: 5 Вт/);
    assert.match(html, /"@type":"WebPage"/);
    assert.match(html, /"@type":"Product"/);
    assert.match(html, /"image":\["https:\/\/cdn\.example\.com\/sony\.jpg","https:\/\/cdn\.example\.com\/sony-side\.jpg"\]/);
    assert.match(html, /"@type":"Offer"/);
    assert.match(html, /"price":4999/);
    assert.match(html, /"priceCurrency":"UAH"/);
    assert.match(html, /"availability":"https:\/\/schema.org\/InStock"/);
    assert.match(html, /"@type":"BreadcrumbList"/);
    assert.match(html, /<script id="amazonsan-server-product-schema" type="application\/ld\+json">/);
    assert.equal((html.match(/<script[^>]*type="application\/ld\+json"/g) || []).length, 1);
    assert.match(html, /"@type":"WebSite"/);
    assert.match(html, /"@type":"Organization"/);
    assert.doesNotMatch(html, /OLD STATIC WEBSITE|OLD STATIC ORGANIZATION/);
    assert.equal((html.match(/"@type":"Product"/g)||[]).length, 1);
    assert.match(html, /name="robots" content="index,follow,max-image-preview:large"/);
    assert.doesNotMatch(html, /twitter:/i);
    assert.match(html, /Навушники Sony &amp; Friends — Sony · WH-1000XM/);
    assert.doesNotMatch(html, /<script>alert\(1\)<\/script>/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("product route sends new-format Supabase API keys only in apikey", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (_url, options) => {
    assert.equal(options.headers.apikey, "sb_publishable_test-key");
    assert.equal(options.headers.Authorization, undefined);
    return new Response(JSON.stringify([{
      id: productId,
      title: "Тестовий товар",
      description: "Опис товару",
      specs: [],
      price_uah: 100,
      stock_status: "in_stock",
      status: "published"
    }]), { status: 200 });
  };

  try {
    const response = await onRequestGet({
      request: new Request(`https://amazonsan.pages.dev/product/${productId}`),
      params: { id: productId },
      env: { ...env, SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test-key" }
    });
    assert.equal(response.status, 200);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("product route keeps preview deployments canonicalized to the primary site domain", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify([{
    id: productId,
    title: "Тестовий товар",
    description: "Опис товару",
    specs: [],
    price_uah: 100,
    stock_status: "in_stock",
    status: "published"
  }]), { status: 200 });

  try {
    const response = await onRequestGet({
      request: new Request(`https://preview-123.amazonsan.pages.dev/product/${productId}`),
      params: { id: productId },
      env: { ...env, SITE_URL: undefined }
    });
    const html = await response.text();
    assert.equal(response.status, 200);
    assert.ok(html.includes(`<link rel="canonical" href="https://amazonsan.pages.dev/product/${productId}">`));
    assert.ok(html.includes(`"url":"https://amazonsan.pages.dev/product/${productId}"`));
    assert.doesNotMatch(html, /preview-123/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("product route returns 404 for an invalid product identifier without querying Supabase", async () => {
  const response = await onRequestGet({
    request: new Request("https://amazonsan.pages.dev/product/not-a-product"),
    params: { id: "not-a-product" },
    env
  });
  assert.equal(response.status, 404);
  assert.match(await response.text(), /Товар не знайдено/);
});

test("product route does not expose unpublished products", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response("[]", { status: 200 });

  try {
    const response = await onRequestGet({
      request: new Request(`https://amazonsan.pages.dev/product/${productId}`),
      params: { id: productId },
      env
    });
    assert.equal(response.status, 404);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("product route reports missing database configuration", async () => {
  const response = await onRequestGet({
    request: new Request(`https://amazonsan.pages.dev/product/${productId}`),
    params: { id: productId },
    env: {}
  });
  assert.equal(response.status, 500);
});

test("product route removes a truncated catalog promotion from SEO descriptions", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify([{
    id: productId,
    title: "Тестовий товар",
    category: "Електроніка",
    description: "Опис товару. Каталог товарів з Ama",
    specs: [],
    price_uah: 100,
    stock_status: "in_stock",
    status: "published"
  }]), { status: 200 });

  try {
    const response = await onRequestGet({
      request: new Request(`https://amazonsan.pages.dev/product/${productId}`),
      params: { id: productId },
      env
    });
    const html = await response.text();
    assert.equal(response.status, 200);
    assert.doesNotMatch(html, /Каталог товарів з Ama/i);
    assert.match(html, /content="Тестовий товар — Електроніка\. Опис товару\."/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test("product route does not mark an unknown stock status as in stock", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify([{
    id: productId,
    title: "Товар із невідомою наявністю",
    description: "Опис товару",
    specs: [],
    price_uah: 100,
    stock_status: null,
    status: "published"
  }]), { status: 200 });

  try {
    const response = await onRequestGet({
      request: new Request(`https://amazonsan.pages.dev/product/${productId}`),
      params: { id: productId },
      env
    });
    const html = await response.text();
    assert.equal(response.status, 200);
    assert.match(html, /Наявність уточнюйте у власника/);
    assert.match(html, /Актуальний статус наявності не вказаний у каталозі/);
    assert.equal(html.includes('"availability":"https://schema.org/InStock"'), false);
    assert.equal(html.includes('"availability":"https://schema.org/OutOfStock"'), false);
    assert.match(html, /"price":100/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("product route returns a retryable response when the product database cannot be reached", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => {
    throw new TypeError("temporary network failure");
  };

  try {
    const response = await onRequestGet({
      request: new Request(`https://amazonsan.pages.dev/product/${productId}`),
      params: { id: productId },
      env
    });
    assert.equal(response.status, 503);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.equal(response.headers.get("retry-after"), "60");
    assert.match(await response.text(), /тимчасово недоступна/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("product route returns a retryable response for invalid database JSON", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response("not-json", { status: 200 });

  try {
    const response = await onRequestGet({
      request: new Request(`https://amazonsan.pages.dev/product/${productId}`),
      params: { id: productId },
      env
    });
    assert.equal(response.status, 503);
    assert.equal(response.headers.get("retry-after"), "60");
  } finally {
    globalThis.fetch = originalFetch;
  }
});
