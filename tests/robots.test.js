import test from "node:test";
import assert from "node:assert/strict";
import { onRequestGet } from "../functions/robots.txt.js";

test("robots.txt always points to the primary site domain by default", async () => {
  const response = await onRequestGet({
    request: new Request("https://preview-123.amazonsan.pages.dev/robots.txt"),
    env: {}
  });
  const body = await response.text();

  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type"), /text\/plain; charset=utf-8/i);
  assert.match(body, /User-agent: \*\nAllow: \/\n\nSitemap: https:\/\/amazonsan\.pages\.dev\/sitemap\.xml/);
  assert.doesNotMatch(body, /preview-123/);
});

test("robots.txt supports an explicitly configured custom production domain", async () => {
  const response = await onRequestGet({
    request: new Request("https://preview-123.amazonsan.pages.dev/robots.txt"),
    env: { SITE_URL: "https://shop.example.com/" }
  });
  const body = await response.text();

  assert.match(body, /Sitemap: https:\/\/shop\.example\.com\/sitemap\.xml/);
  assert.doesNotMatch(body, /preview-123/);
});
