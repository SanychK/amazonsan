const SITE_URL = "https://amazonsan.pages.dev";

const escapeXml = value =>
  String(value ?? "").replace(/[<>&'"]/g, char => ({
    "<": "&lt;",
    ">": "&gt;",
    "&": "&amp;",
    "'": "&apos;",
    '"': "&quot;"
  })[char]);

const safeHttpUrl = value => {
  if (!value) return "";
  try {
    const url = new URL(String(value));
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : "";
  } catch {
    return "";
  }
};

const errorResponse = (message, status) => new Response(message, {
  status,
  headers: {
    "Content-Type": "text/plain; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff"
  }
});

const isUuid = value =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(value || ""));

export async function onRequestGet({ env }) {
  const supabaseUrl = env.SUPABASE_URL || env.VITE_SUPABASE_URL;
  const supabaseKey = env.SUPABASE_ANON_KEY || env.VITE_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    return errorResponse("Не налаштовано доступ до бази товарів", 500);
  }

  const urls = [{ loc: `${SITE_URL}/` }];
  const pageSize = 1000;
  let offset = 0;

  while (true) {
    const endpoint = new URL("/rest/v1/products", supabaseUrl);
    endpoint.searchParams.set("select", "id,updated_at,title,image_url");
    endpoint.searchParams.set("status", "eq.published");
    endpoint.searchParams.set("order", "id.asc");
    endpoint.searchParams.set("limit", String(pageSize));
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
      return errorResponse("Не вдалося підключитися до бази товарів", 502);
    }

    if (!response.ok) {
      return errorResponse(`Не вдалося отримати список товарів (HTTP ${response.status})`, 502);
    }

    let products;
    try {
      products = await response.json();
    } catch {
      return errorResponse("База товарів повернула некоректну відповідь", 502);
    }

    if (!Array.isArray(products)) {
      return errorResponse("Некоректний список товарів", 502);
    }

    for (const product of products) {
      if (!isUuid(product?.id)) continue;
      urls.push({
        loc: `${SITE_URL}/product/${encodeURIComponent(product.id)}`,
        lastmod: product.updated_at || "",
        image: safeHttpUrl(product.image_url),
        imageTitle: product.title || ""
      });
    }

    if (products.length < pageSize) break;
    offset += pageSize;
  }

  const entries = urls.map(item => {
    const lastmodDate = item.lastmod ? new Date(item.lastmod) : null;
    const lastmod = lastmodDate && !Number.isNaN(lastmodDate.getTime())
      ? `<lastmod>${lastmodDate.toISOString()}</lastmod>`
      : "";
    const image = item.image
      ? `<image:image><image:loc>${escapeXml(item.image)}</image:loc>${item.imageTitle ? `<image:title>${escapeXml(item.imageTitle)}</image:title>` : ""}</image:image>`
      : "";
    return `  <url><loc>${escapeXml(item.loc)}</loc>${lastmod}${image}</url>`;
  }).join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${entries}
</urlset>`;

  return new Response(xml, {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=0, s-maxage=300",
      "X-Content-Type-Options": "nosniff"
    }
  });
}
