import { categories } from "../../src/data.js";
import { slugifyCategory } from "../../src/category-seo.js";

const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
})[char]);

const escapeJson = value => JSON.stringify(value).replace(/</g, "\\u003c");

export async function onRequestGet({ request, params, env }) {
  const slug = String(params.slug || "");
  const category = categories.find(item => slugifyCategory(item.name) === slug);
  if (!category) return new Response("Категорію не знайдено", { status: 404 });

  const supabaseUrl = env.SUPABASE_URL || env.VITE_SUPABASE_URL;
  const supabaseKey = env.SUPABASE_PUBLISHABLE_KEY || env.VITE_SUPABASE_PUBLISHABLE_KEY || env.SUPABASE_ANON_KEY || env.VITE_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseKey) {
    return new Response("Не налаштовано доступ до каталогу", { status: 503, headers: { "Cache-Control": "no-store" } });
  }

  let endpoint;
  try {
    endpoint = new URL("/rest/v1/products", supabaseUrl);
    if (endpoint.protocol !== "https:") throw new Error("HTTPS required");
  } catch {
    return new Response("Некоректна адреса бази товарів", { status: 503, headers: { "Cache-Control": "no-store" } });
  }
  endpoint.searchParams.set("select", "id,title,brand,model,category,subcategory,description,image_url,price_uah,stock_status,updated_at");
  endpoint.searchParams.set("status", "eq.published");
  endpoint.searchParams.set("category", `eq.${category.name}`);
  endpoint.searchParams.set("order", "updated_at.desc.nullslast");
  endpoint.searchParams.set("limit", "100");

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
    return new Response("Каталог тимчасово недоступний", { status: 503, headers: { "Cache-Control": "no-store", "Retry-After": "60" } });
  }
  if (!response.ok) {
    return new Response("Не вдалося завантажити товари категорії", {
      status: response.status >= 500 ? 503 : 502,
      headers: { "Cache-Control": "no-store", ...(response.status >= 500 ? { "Retry-After": "60" } : {}) }
    });
  }

  let products;
  try { products = await response.json(); } catch { products = null; }
  if (!Array.isArray(products)) return new Response("Некоректна відповідь каталогу", { status: 503 });
  const validProducts = products.filter(item =>
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(item?.id || "")) &&
    String(item?.title || "").trim()
  );
  if (!validProducts.length) {
    return new Response("У цій категорії поки немає опублікованих товарів", {
      status: 404,
      headers: { "X-Robots-Tag": "noindex" }
    });
  }

  const siteUrl = String(env.SITE_URL || "https://amazonsan.pages.dev").replace(/\/+$/, "");
  const canonical = `${siteUrl}/category/${slug}`;
  const title = `${category.name} — товари з Amazon в Україні | AMAZONSAN`;
  const subcategories = [...new Set(validProducts.map(product => String(product.subcategory || "").trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, "uk"));
  const brands = [...new Set(validProducts.map(product => String(product.brand || "").trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, "uk"));
  const availableCount = validProducts.filter(product => product.stock_status === "in_stock").length;
  const unavailableCount = validProducts.filter(product => product.stock_status === "out_of_stock").length;
  const prices = validProducts.map(product => Number(product.price_uah)).filter(price => Number.isFinite(price) && price > 0);
  const minPrice = prices.length ? Math.min(...prices) : null;
  const maxPrice = prices.length ? Math.max(...prices) : null;
  const formatPrice = value => new Intl.NumberFormat("uk-UA", { maximumFractionDigits: 0 }).format(value);
  const inventorySummary = [
    `У категорії «${category.name}» опубліковано ${validProducts.length} товар(ів).`,
    subcategories.length ? `Напрями каталогу: ${subcategories.join(", ")}.` : "",
    `За даними каталогу, у наявності ${availableCount}; немає в наявності ${unavailableCount}.`,
    minPrice !== null ? `Ціни на опубліковані позиції — від ${formatPrice(minPrice)} до ${formatPrice(maxPrice)} грн.` : "",
    brands.length ? `Бренди, зазначені в картках: ${brands.join(", ")}.` : ""
  ].filter(Boolean).join(" ");
  const description = `Товари категорії «${category.name}» в AMAZONSAN: ${validProducts.length} опублікованих позицій, описи, ціни та статус наявності. Перегляньте каталог і зверніться до власника.`;
  const productLinks = validProducts.map((product, index) => {
    const productUrl = `${siteUrl}/product/${encodeURIComponent(product.id)}`;
    const image = typeof product.image_url === "string" && /^https?:\/\//i.test(product.image_url)
      ? `<img src="${escapeHtml(product.image_url)}" alt="${escapeHtml(product.title)}" loading="lazy" decoding="async" style="display:block;width:100%;max-width:240px;height:auto;object-fit:contain">`
      : "";
    const details = [product.brand, product.model, product.subcategory].filter(Boolean).join(" · ");
    const descriptionText = String(product.description || "").trim();
    const shortDescription = descriptionText.length > 280 ? descriptionText.slice(0, 277).trimEnd() + "…" : descriptionText;
    const price = Number(product.price_uah);
    const priceText = Number.isFinite(price) && price > 0 ? `<p>Ціна: ${escapeHtml(price)} грн</p>` : "";
    return `<li><article>${image}<h2><a href="${productUrl}">${escapeHtml(product.title)}</a></h2>${details ? `<p>${escapeHtml(details)}</p>` : ""}${shortDescription ? `<p>${escapeHtml(shortDescription)}</p>` : ""}${priceText}<p><a href="${productUrl}">Переглянути товар</a></p></article></li>`;
  }).join("\n");

  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "CollectionPage", "@id": `${canonical}#webpage`, url: canonical, name: title, description, inLanguage: "uk", isPartOf: { "@id": `${siteUrl}/#website` }, mainEntity: { "@id": `${canonical}#items` } },
      { "@type": "ItemList", "@id": `${canonical}#items`, name: category.name, numberOfItems: validProducts.length, itemListElement: validProducts.map((product, index) => ({ "@type": "ListItem", position: index + 1, name: product.title, url: `${siteUrl}/product/${encodeURIComponent(product.id)}` })) },
      { "@type": "BreadcrumbList", itemListElement: [
        { "@type": "ListItem", position: 1, name: "Головна", item: `${siteUrl}/` },
        { "@type": "ListItem", position: 2, name: category.name, item: canonical }
      ] }
    ]
  };

  let appResponse;
  try { appResponse = await env.ASSETS.fetch(new URL("/", request.url)); }
  catch { return new Response("Не вдалося завантажити основний сайт", { status: 502 }); }
  if (!appResponse?.ok) return new Response("Не вдалося завантажити основний сайт", { status: 502 });

  let html = await appResponse.text();
  const replaceMeta = (attribute, key, content) => {
    const pattern = new RegExp(`<meta\\s+${attribute}=["']${key}["'][^>]*>`, "i");
    const tag = `<meta ${attribute}="${key}" content="${escapeHtml(content)}">`;
    html = pattern.test(html) ? html.replace(pattern, tag) : html.replace("</head>", `${tag}</head>`);
  };
  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(title)}</title>`);
  replaceMeta("name", "description", description);
  replaceMeta("name", "robots", "index,follow,max-image-preview:large");
  replaceMeta("property", "og:type", "website");
  replaceMeta("property", "og:site_name", "AMAZONSAN");
  replaceMeta("property", "og:locale", "uk_UA");
  replaceMeta("property", "og:title", title);
  replaceMeta("property", "og:description", description);
  replaceMeta("property", "og:url", canonical);
  const canonicalTag = `<link rel="canonical" href="${escapeHtml(canonical)}">`;
  html = /<link\s+rel=["']canonical["'][^>]*>/i.test(html)
    ? html.replace(/<link\s+rel=["']canonical["'][^>]*>/i, canonicalTag)
    : html.replace("</head>", `${canonicalTag}</head>`);
  const fallback = `<main class="seo-category-page" id="amazonsan-category-page"><p><a href="/">AMAZONSAN — головна</a></p><nav aria-label="Навігаційний шлях"><a href="/">Головна</a> / <span>${escapeHtml(category.name)}</span></nav><h1>${escapeHtml(category.name)} — товари з Amazon в Україні</h1><p>${escapeHtml(inventorySummary)}</p>${subcategories.length ? `<section aria-labelledby="category-subcategories"><h2 id="category-subcategories">Підкатегорії</h2><ul>${subcategories.map(name => `<li>${escapeHtml(name)}</li>`).join("")}</ul></section>` : ""}<section aria-labelledby="category-products"><h2 id="category-products">Опубліковані товари категорії</h2><ul>${productLinks}</ul></section><p><a href="/">Повернутися до каталогу AMAZONSAN</a></p></main>`;
  html = html.replace('<div id="root"></div>', `<div id="root"></div>${fallback}`);
  const categoryStyles = '<style id="amazonsan-category-page-styles">#root{display:none!important}.seo-category-page{max-width:1100px;margin:0 auto;padding:28px 20px;color:#e2e8f0;line-height:1.65}.seo-category-page a{color:#7dd3fc;text-decoration:underline}.seo-category-page h1,.seo-category-page h2{color:#f8fafc}.seo-category-page li{margin:0 0 24px}.seo-category-page article{padding:12px 0;border-bottom:1px solid rgba(148,163,184,.25)}.seo-category-page img{max-height:260px;object-fit:contain}</style>';
  html = html.replace("</head>", `${categoryStyles}</head>`);
  const schemaTag = `<script id="amazonsan-category-schema" type="application/ld+json">${escapeJson(schema)}</script>`;
  const schemaPattern = /<script\b[^>]*type=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>/i;
  html = schemaPattern.test(html) ? html.replace(schemaPattern, schemaTag) : html.replace("</head>", `${schemaTag}</head>`);

  return new Response(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store, no-cache, must-revalidate",
      "CDN-Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff"
    }
  });
}
