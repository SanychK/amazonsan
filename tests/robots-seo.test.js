import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { onRequestGet } from "../functions/robots.txt.js";

test("robots route allows public crawling and points to the production sitemap", async () => {
  const response = await onRequestGet({
    request: new Request("https://amazonsan.pages.dev/robots.txt"),
    env: {}
  });
  const body = await response.text();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type"), /text\/plain; charset=utf-8/i);
  assert.match(body, /^User-agent: \*\nAllow: \/\n\nSitemap: https:\/\/amazonsan\.pages\.dev\/sitemap\.xml\n$/);
  assert.doesNotMatch(body, /Disallow:/i);
});

test("robots route respects the configured canonical site URL", async () => {
  const response = await onRequestGet({
    request: new Request("https://preview.example/robots.txt"),
    env: { SITE_URL: "https://amazonsan.example.com/" }
  });
  const body = await response.text();
  assert.match(body, /Sitemap: https:\/\/amazonsan\.example\.com\/sitemap\.xml/);
  assert.doesNotMatch(body, /preview\.example/);
});

test("static homepage contains self-canonical metadata and Google site verification", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  assert.match(html, /<html lang="uk">/);
  assert.match(html, /<link rel="canonical" href="https:\/\/amazonsan\.pages\.dev\/"\s*\/>/i);
  assert.match(html, /<meta name="google-site-verification" content="[^"]+"\s*\/>/);
  assert.match(html, /<title>Товари з Amazon в Україні — каталог AMAZONSAN/);
  assert.match(html, /"@type": "WebSite"/);
  assert.match(html, /"alternateName": "Амазонсан"/);
  assert.match(html, /<meta property="og:image" content="https:\/\/amazonsan\.pages\.dev\/hero-showcase\.png"\s*\/>/);
  assert.match(html, /<meta name="twitter:image" content="https:\/\/amazonsan\.pages\.dev\/hero-showcase\.png"\s*\/>/);
  assert.match(html, /<meta name="twitter:card" content="summary_large_image"\s*\/>/);
});
