const SITE_URL = "https://amazonsan.pages.dev";

const escapeHtml = value =>
  String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);

const escapeJson = value =>
  JSON.stringify(value).replace(/</g, "\\u003c");

const safeHttpUrl = value => {
  if (!value) return "";
  try {
    const url = new URL(String(value));
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : "";
  } catch {
    return "";
  }
};

const makeDescription = product => {
  const supplied = String(product.description || "").replace(/\s+/g, " ").trim();
  const identifiers = [product.brand, product.model]
    .filter(Boolean)
    .filter(value => !supplied.toLocaleLowerCase("uk-UA").includes(String(value).toLocaleLowerCase("uk-UA")));

  if (supplied) return [...identifiers, supplied].join(" — ").slice(0, 300);

  const details = [
    product.title,
    product.brand,
    product.model,
    product.category,
    product.subcategory
  ].filter(Boolean);

  return `${details.join(" — ") || "Товар"}. Переглянь інформацію та характеристики в каталозі AMAZONSAN.`.slice(0, 300);
};

const upsertMeta = (html, kind, key, content) => {
  const escapedKey = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const attribute = kind === "name" ? "name" : "property";
  const pattern = new RegExp(`<meta\\b(?=[^>]*\\b${attribute}=["']${escapedKey}["'])[^>]*>`, "i");
  const tag = `<meta ${attribute}="${escapeHtml(key)}" content="${escapeHtml(content)}">`;
  return pattern.test(html)
    ? html.replace(pattern, tag)
    : html.replace(/<\/head>/i, `${tag}</head>`);
};

export async function onRequestGet({ request, params, env }) {
  const id = String(params?.id || "");

  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
    return new Response("Товар не знайдено", { status: 404 });
  }

  const supabaseUrl = env.SUPABASE_URL || env.VITE_SUPABASE_URL;
  const supabaseKey = env.SUPABASE_ANON_KEY || env.VITE_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    return new Response("Не налаштовано доступ до бази товарів", { status: 500 });
  }

  const endpoint = new URL("/rest/v1/products", supabaseUrl);
  endpoint.searchParams.set(
    "select",
    "id,title,brand,model,category,subcategory,description,specs,image_url,sku,status,price_uah,original_price_uah,stock_status"
  );
  endpoint.searchParams.set("id", `eq.${id}`);
  endpoint.searchParams.set("status", "eq.published");
  endpoint.searchParams.set("limit", "1");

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
    return new Response("Тимчасово не вдалося завантажити товар", { status: 502 });
  }

  if (!response.ok) {
    return new Response("Помилка завантаження товару", { status: 502 });
  }

  let products;
  try {
    products = await response.json();
  } catch {
    return new Response("Некоректна відповідь бази товарів", { status: 502 });
  }

  const product = Array.isArray(products) ? products[0] : null;
  if (!product) return new Response("Товар не знайдено", { status: 404 });

  const title = String(product.title || "Товар AMAZONSAN").trim();
  const titleParts = [title, product.brand, product.model]
    .filter(Boolean)
    .filter((value, index, values) => values.findIndex(item => String(item).toLocaleLowerCase("uk-UA") === String(value).toLocaleLowerCase("uk-UA")) === index)
    .filter(value => value === title || !title.toLocaleLowerCase("uk-UA").includes(String(value).toLocaleLowerCase("uk-UA")));
  const pageTitle = `${titleParts.join(" ")} | AMAZONSAN`;
  const description = makeDescription(product);
  const image = safeHttpUrl(product.image_url);
  const canonical = `${SITE_URL}/product/${encodeURIComponent(product.id)}`;
  const specs = Array.isArray(product.specs)
    ? product.specs.filter(item => typeof item === "string" && item.trim()).slice(0, 50)
    : [];

  // AMAZONSAN is an inquiry-based catalog, not a checkout/merchant page.
  // Do not publish a Google Product rich-result entity without a genuine offer,
  // customer review, or aggregate rating. Describe the page and its subject instead.
  const schema = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    "@id": canonical + "#webpage",
    name: pageTitle,
    description,
    url: canonical,
    ...(image ? { primaryImageOfPage: { "@type": "ImageObject", url: image } } : {}),
    mainEntity: {
      "@type": "Thing",
      name: title,
      description,
      ...(product.brand ? { brand: { "@type": "Brand", name: String(product.brand) } } : {}),
      ...(product.model ? { model: String(product.model) } : {}),
      ...(product.category ? { category: String(product.category) } : {}),
      ...(product.sku ? { identifier: String(product.sku) } : {}),
      ...(image ? { image } : {}),
      ...(specs.length ? {
        additionalProperty: specs.map((value, index) => ({
          "@type": "PropertyValue",
          name: "Характеристика " + (index + 1),
          value
        }))
      } : {})
    }
  };

  const fallback = `
    <main class="seo-product">
      <p><a href="/">AMAZONSAN — каталог товарів</a></p>
      <article>
        <h1>${escapeHtml(title)}</h1>
        ${image ? `<img src="${escapeHtml(image)}" alt="${escapeHtml(title)}" width="640" style="max-width:100%;height:auto" />` : ""}
        ${product.brand ? `<p><strong>Бренд:</strong> ${escapeHtml(product.brand)}</p>` : ""}
        ${product.model ? `<p><strong>Модель:</strong> ${escapeHtml(product.model)}</p>` : ""}
        ${product.category ? `<p><strong>Категорія:</strong> ${escapeHtml(product.category)}</p>` : ""}
        ${product.subcategory ? `<p><strong>Підкатегорія:</strong> ${escapeHtml(product.subcategory)}</p>` : ""}
        <p>${escapeHtml(description)}</p>
        ${specs.length ? `<h2>Характеристики</h2><ul>${specs.map(item => `<li>${escapeHtml(item)}</li>`).join("")}</ul>` : ""}
        ${product.price_uah != null && Number.isFinite(Number(product.price_uah)) ? `<p><strong>Орієнтовна ціна:</strong> ${escapeHtml(product.price_uah)} грн</p>` : ""}
        <p><a href="/">Переглянути каталог AMAZONSAN</a></p>
      </article>
    </main>
  `;

  let appResponse;
  try {
    appResponse = await env.ASSETS.fetch(new URL("/", request.url));
  } catch {
    return new Response("Не вдалося завантажити основний сайт", { status: 502 });
  }
  if (!appResponse?.ok) {
    return new Response("Не вдалося завантажити основний сайт", { status: 502 });
  }

  let html = await appResponse.text();
  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(pageTitle)}</title>`);
  html = upsertMeta(html, "name", "description", description);
  html = upsertMeta(html, "property", "og:type", "product");
  html = upsertMeta(html, "property", "og:title", pageTitle);
  html = upsertMeta(html, "property", "og:description", description);
  html = upsertMeta(html, "property", "og:url", canonical);
  html = upsertMeta(html, "property", "og:site_name", "AMAZONSAN");
  html = upsertMeta(html, "name", "twitter:card", "summary_large_image");
  html = upsertMeta(html, "name", "twitter:title", pageTitle);
  html = upsertMeta(html, "name", "twitter:description", description);

  if (image) {
    html = upsertMeta(html, "property", "og:image", image);
    html = upsertMeta(html, "property", "og:image:alt", title);
    html = upsertMeta(html, "name", "twitter:image", image);
  }

  const canonicalTag = `<link rel="canonical" href="${escapeHtml(canonical)}">`;
  if (/<link\b(?=[^>]*\brel=["']canonical["'])[^>]*>/i.test(html)) {
    html = html.replace(/<link\b(?=[^>]*\brel=["']canonical["'])[^>]*>/i, canonicalTag);
  } else {
    html = html.replace(/<\/head>/i, `${canonicalTag}</head>`);
  }

  if (html.includes('<div id="root"></div>')) {
    html = html.replace('<div id="root"></div>', `<div id="root">${fallback}</div>`);
  }

  html = html.replace(/<\/head>/i,
    `<script type="application/ld+json">${escapeJson(schema)}</script></head>`
  );

  return new Response(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "public, max-age=0, s-maxage=300",
      "X-Content-Type-Options": "nosniff"
    }
  });
}
