import { categories } from "../src/data.js";
import { slugifyCategory } from "../src/category-seo.js";

const PAGE_SIZE = 1000;

const escapeXml = value =>
  String(value ?? "").replace(/[<>&'"]/g, char => ({
    "<": "&lt;",
    ">": "&gt;",
    "&": "&amp;",
    "'": "&apos;",
    '"': "&quot;"
  })[char]);

const xmlResponse = (body, status = 200) =>
  new Response(body, {
    status,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "public, max-age=0, s-maxage=300, stale-while-revalidate=60"
    }
  });

const errorResponse = (message, status, extraHeaders = {}) =>
  new Response(message, {
    status,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "no-store",
      ...extraHeaders
    }
  });

const isUuid = value =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(value || ""));

export async function onRequestGet({ request, env }) {
  const SITE_URL = String(env.SITE_URL || "https://amazonsan.pages.dev").replace(/\/+$/, "");
  const supabaseUrl = env.SUPABASE_URL || env.VITE_SUPABASE_URL;
  const supabaseKey = env.SUPABASE_PUBLISHABLE_KEY || env.VITE_SUPABASE_PUBLISHABLE_KEY || env.SUPABASE_ANON_KEY || env.VITE_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    return errorResponse("Sitemap configuration is incomplete.", 503);
  }

  let parsedSupabaseUrl;
  try {
    parsedSupabaseUrl = new URL(supabaseUrl);
    if (parsedSupabaseUrl.protocol !== "https:") {
      return errorResponse("Supabase URL must use HTTPS.", 503);
    }
  } catch {
    return errorResponse("Supabase URL is invalid.", 503);
  }

  const cacheKey = new Request(`${SITE_URL}/sitemap.xml`);
  const cache = globalThis.caches?.default;
  const readCachedSitemap = async () => {
    if (!cache) return null;
    try {
      return await cache.match(cacheKey);
    } catch {
      return null;
    }
  };
  const failOrUseCached = async (message, status) => {
    const cached = await readCachedSitemap();
    if (cached) {
      const headers = new Headers(cached.headers);
      headers.set("X-Sitemap-Source", "stale-cache");
      return new Response(cached.body, { status: 200, headers });
    }
    return errorResponse(message, 503, { "Retry-After": "60" });
  };

  const entries = [{ loc: `${SITE_URL}/`, lastmod: null }];
  const publishedCategoryNames = new Set();
  let offset = 0;

  while (true) {
    const endpoint = new URL("/rest/v1/products", parsedSupabaseUrl);
    endpoint.searchParams.set("select", "id,updated_at,category");
    endpoint.searchParams.set("status", "eq.published");
    endpoint.searchParams.set("order", "id.asc");
    endpoint.searchParams.set("limit", String(PAGE_SIZE));
    endpoint.searchParams.set("offset", String(offset));

    let response;
    try {
      response = await fetch(endpoint, {
        headers: {
          apikey: supabaseKey,
          ...(!supabaseKey.startsWith("sb_") ? { Authorization: `Bearer ${supabaseKey}` } : {}),
          Accept: "application/json"
        }
      });
    } catch {
      return failOrUseCached("Sitemap could not reach the product database.", 502);
    }

    if (!response.ok) {
      return failOrUseCached(
        `Sitemap could not read published products (database status ${response.status}).`,
        502
      );
    }

    let products;
    try {
      products = await response.json();
    } catch {
      return failOrUseCached("Product database returned invalid JSON.", 502);
    }

    if (!Array.isArray(products)) {
      return failOrUseCached("Product database returned an unexpected response.", 502);
    }

    for (const product of products) {
      if (typeof product?.category === "string" && product.category.trim()) {
        publishedCategoryNames.add(product.category.trim());
      }
      if (!isUuid(product?.id)) continue;

      const lastmodDate = product.updated_at ? new Date(product.updated_at) : null;
      const lastmod = lastmodDate && !Number.isNaN(lastmodDate.getTime())
        ? lastmodDate.toISOString()
        : null;

      entries.push({
        loc: `${SITE_URL}/product/${encodeURIComponent(product.id)}`,
        lastmod
      });
    }

    if (products.length < PAGE_SIZE) break;
    offset += PAGE_SIZE;
  }

  for (const category of categories) {
    if (publishedCategoryNames.has(category.name)) {
      entries.push({ loc: `${SITE_URL}/category/${slugifyCategory(category.name)}`, lastmod: null });
    }
  }

  const uniqueEntries = [...new Map(entries.map(entry => [entry.loc, entry])).values()];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${uniqueEntries.map(entry => `  <url>
    <loc>${escapeXml(entry.loc)}</loc>${entry.lastmod ? `
    <lastmod>${escapeXml(entry.lastmod)}</lastmod>` : ""}
  </url>`).join("\n")}
</urlset>
`;

  const response = xmlResponse(xml);
  if (cache) {
    try {
      const cacheHeaders = new Headers(response.headers);
      cacheHeaders.set("Cache-Control", "public, max-age=0, s-maxage=300, stale-while-revalidate=60");
      await cache.put(cacheKey, new Response(xml, {
        status: 200,
        headers: cacheHeaders
      }));
    } catch {
      // Sitemap remains valid even when the edge cache is unavailable.
    }
  }
  return response;
}
