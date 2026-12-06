const SITE_URL = "https://amazonsan.pages.dev";
const PAGE_SIZE = 1000;

const escapeXml = value =>
  String(value).replace(/[<>&'"]/g, char => ({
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

const errorResponse = (message, status) =>
  new Response(message, {
    status,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "no-store"
    }
  });

export async function onRequestGet({ env }) {
  const supabaseUrl = env.SUPABASE_URL || env.VITE_SUPABASE_URL;
  const supabaseKey = env.SUPABASE_ANON_KEY || env.VITE_SUPABASE_ANON_KEY;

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

  const entries = [{
    loc: SITE_URL + "/",
    lastmod: null
  }];

  let offset = 0;

  // Read all published products in stable, bounded batches.
  while (true) {
    const endpoint = new URL("/rest/v1/products", parsedSupabaseUrl);
    endpoint.searchParams.set("select", "id,updated_at");
    endpoint.searchParams.set("status", "eq.published");
    endpoint.searchParams.set("order", "id.asc");
    endpoint.searchParams.set("limit", String(PAGE_SIZE));
    endpoint.searchParams.set("offset", String(offset));

    let response;
    try {
      response = await fetch(endpoint, {
        headers: {
          apikey: supabaseKey,
          Authorization: `Bearer ${supabaseKey}`,
          Accept: "application/json"
        }
      });
    } catch {
      return errorResponse("Sitemap could not reach the product database.", 502);
    }

    if (!response.ok) {
      return errorResponse(
        `Sitemap could not read published products (database status ${response.status}).`,
        502
      );
    }

    let products;
    try {
      products = await response.json();
    } catch {
      return errorResponse("Product database returned invalid JSON.", 502);
    }

    if (!Array.isArray(products)) {
      return errorResponse("Product database returned an unexpected response.", 502);
    }

    for (const product of products) {
      // Only canonical UUID product routes are eligible for the sitemap.
      if (!product?.id || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(product.id)) {
        continue;
      }

      const entry = {
        loc: `${SITE_URL}/product/${product.id}`,
        lastmod: null
      };

      if (product.updated_at) {
        const date = new Date(product.updated_at);
        if (!Number.isNaN(date.getTime())) {
          entry.lastmod = date.toISOString();
        }
      }

      entries.push(entry);
    }

    if (products.length < PAGE_SIZE) break;
    offset += PAGE_SIZE;
  }

  // Keep output deterministic and prevent duplicate URLs.
  const uniqueEntries = [...new Map(entries.map(entry => [entry.loc, entry])).values()];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${uniqueEntries.map(entry => `  <url>
    <loc>${escapeXml(entry.loc)}</loc>${entry.lastmod ? `
    <lastmod>${escapeXml(entry.lastmod)}</lastmod>` : ""}
  </url>`).join("\n")}
</urlset>
`;

  return xmlResponse(xml);
}
