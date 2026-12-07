import { categories } from "../src/data.js";

const SITE_URL = "https://amazonsan.pages.dev";

const escapeHtml = value =>
  String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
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

const fetchPublishedProducts = async env => {
  const supabaseUrl = env.SUPABASE_URL || env.VITE_SUPABASE_URL;
  const supabaseKey = env.SUPABASE_ANON_KEY || env.VITE_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseKey) return [];

  let endpoint;
  try {
    endpoint = new URL("/rest/v1/products", supabaseUrl);
  } catch {
    return [];
  }

  endpoint.searchParams.set(
    "select",
    "id,title,brand,model,category,subcategory,description,image_url,updated_at"
  );
  endpoint.searchParams.set("status", "eq.published");
  endpoint.searchParams.set("order", "updated_at.desc.nullslast");
  endpoint.searchParams.set("limit", "24");

  try {
    const response = await fetch(endpoint, {
      headers: {
        apikey: supabaseKey,
        Authorization: `Bearer ${supabaseKey}`,
        Accept: "application/json"
      }
    });
    if (!response.ok) return [];
    const products = await response.json();
    return Array.isArray(products)
      ? products.filter(product =>
          /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(product?.id || "")) &&
          String(product?.title || "").trim()
        )
      : [];
  } catch {
    // Каталог має залишатися доступним, навіть якщо база тимчасово недоступна.
    return [];
  }
};

const makeProductCards = products => products.map(product => {
  const title = String(product.title || "").trim();
  const details = [product.brand, product.model]
    .filter(Boolean)
    .filter((value, index, values) =>
      values.findIndex(item =>
        String(item).toLocaleLowerCase("uk-UA") === String(value).toLocaleLowerCase("uk-UA")
      ) === index
    );
  const description = String(product.description || "").replace(/\s+/g, " ").trim().slice(0, 240);
  const image = safeHttpUrl(product.image_url);
  const url = `/product/${encodeURIComponent(product.id)}`;
  const category = [product.category, product.subcategory].filter(Boolean).join(" · ");

  return `
    <article class="as-seo-card">
      <a class="as-seo-card-link" href="${url}">
        ${image ? `<img src="${escapeHtml(image)}" alt="${escapeHtml(title)}" loading="lazy" />` : ""}
        <span class="as-seo-card-copy">
          <strong>${escapeHtml(title)}</strong>
          ${details.length ? `<span>${escapeHtml(details.join(" · "))}</span>` : ""}
          ${category ? `<span>${escapeHtml(category)}</span>` : ""}
          ${description ? `<span>${escapeHtml(description)}</span>` : ""}
        </span>
      </a>
    </article>
  `;
});

export async function onRequestGet({ request, env }) {
  let appResponse;
  try {
    appResponse = await env.ASSETS.fetch(new URL("/", request.url));
  } catch {
    return new Response("Не вдалося завантажити AMAZONSAN", { status: 502 });
  }

  if (!appResponse?.ok) {
    return new Response("Не вдалося завантажити AMAZONSAN", { status: 502 });
  }

  const products = await fetchPublishedProducts(env);
  const cards = makeProductCards(products).join("");
  const categoryMarkup = categories.map(category => `
    <article class="as-seo-category">
      <h3>${escapeHtml(category.name)}</h3>
      <p>${category.subs.map(escapeHtml).join(" · ")}</p>
    </article>
  `).join("");
  const description =
    "AMAZONSAN — незалежний український каталог товарів з Amazon. Переглядайте товари, знайомтеся з описами й характеристиками та надсилайте власнику запити щодо потрібних позицій.";

  const intro = `
    <section class="as-seo-home" aria-label="Про каталог AMAZONSAN">
      <div class="as-seo-inner">
        <p class="as-seo-eyebrow">AMAZONSAN · УКРАЇНСЬКИЙ КАТАЛОГ</p>
        <h2>Каталог товарів з Amazon</h2>
        <p>AMAZONSAN — незалежний інформаційний каталог, який допомагає знаходити товари з Amazon, переглядати їхні описи, характеристики та фотографії в одному місці.</p>
        <p>Переглядайте категорії та картки товарів, порівнюйте доступну інформацію й надсилайте власнику каталогу запит, якщо вас зацікавила певна позиція. Надсилання звернення не є оформленням замовлення або оплатою на сайті.</p>
        <p class="as-seo-note">AMAZONSAN не є офіційним сайтом Amazon і не афілійований з Amazon. Інформація в каталозі має ознайомчий характер.</p>
        <section class="as-seo-category-section" aria-labelledby="as-seo-category-title">
          <h2 id="as-seo-category-title">Категорії товарів</h2>
          <p>Для зручного пошуку товари каталогу згруповані за основними напрямами та підкатегоріями:</p>
          <div class="as-seo-categories">${categoryMarkup}</div>
        </section>
        ${products.length ? `
          <div class="as-seo-products-head">
            <h2>Товари в каталозі</h2>
            <span>${products.length} ${products.length === 1 ? "позиція" : "позицій"}</span>
          </div>
          <div class="as-seo-products">${cards}</div>
        ` : ""}
      </div>
    </section>
  `;

  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        name: "AMAZONSAN",
        url: `${SITE_URL}/`,
        description,
        inLanguage: "uk"
      },
      {
        "@type": "Organization",
        "@id": `${SITE_URL}/#organization`,
        name: "AMAZONSAN",
        url: `${SITE_URL}/`
      },
      {
        "@type": "ItemList",
        "@id": `${SITE_URL}/#categories`,
        name: "Категорії товарів каталогу AMAZONSAN",
        numberOfItems: categories.length,
        itemListElement: categories.map((category, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: category.name,
          description: category.subs.join(", ")
        }))
      },
      ...(products.length ? [{
        "@type": "ItemList",
        "@id": `${SITE_URL}/#catalog`,
        name: "Опубліковані товари в каталозі AMAZONSAN",
        numberOfItems: products.length,
        itemListElement: products.map((product, index) => ({
          "@type": "ListItem",
          position: index + 1,
          url: `${SITE_URL}/product/${encodeURIComponent(product.id)}`,
          name: String(product.title)
        }))
      }] : [])
    ]
  };

  let html = await appResponse.text();
  html = html.replace(
    /<meta\s+name=["']description["'][^>]*>/i,
    `<meta name="description" content="${escapeHtml(description)}">`
  );
  html = html.replace(
    /<meta\s+property=["']og:description["'][^>]*>/i,
    `<meta property="og:description" content="${escapeHtml(description)}">`
  );
  html = html.replace(
    /<meta\s+name=["']twitter:description["'][^>]*>/i,
    `<meta name="twitter:description" content="${escapeHtml(description)}">`
  );

  const styles = `
    <style>
      .as-seo-home{background:#f6f8fc;color:#25324a;padding:44px 22px 56px;border-top:1px solid #e7ebf2}
      .as-seo-inner{max-width:1180px;margin:0 auto}
      .as-seo-eyebrow{font-size:12px;font-weight:800;letter-spacing:.12em;color:#5572a5;margin:0 0 12px}
      .as-seo-home h2{font-size:clamp(22px,3vw,30px);line-height:1.2;margin:0 0 16px;color:#17243b}
      .as-seo-home p{max-width:850px;line-height:1.75;margin:0 0 12px;color:#4b5870}
      .as-seo-home .as-seo-note{font-size:13px;color:#68758b;margin-top:18px}
      .as-seo-category-section{margin-top:34px}
      .as-seo-category-section>h2{margin-bottom:12px}
      .as-seo-category-section>p{margin-bottom:18px}
      .as-seo-categories{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px}
      .as-seo-category{min-width:0;padding:15px 16px;background:#fff;border:1px solid #e5eaf2;border-radius:12px}
      .as-seo-category h3{font-size:14px;line-height:1.4;margin:0 0 8px;color:#1d2b43}
      .as-seo-category p{font-size:12px;line-height:1.6;margin:0;color:#65728a}
      .as-seo-products-head{display:flex;align-items:center;justify-content:space-between;gap:16px;margin:34px 0 16px}
      .as-seo-products-head h2{margin:0}
      .as-seo-products-head span{font-size:13px;color:#68758b}
      .as-seo-products{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:14px}
      .as-seo-card{min-width:0;background:#fff;border:1px solid #e5eaf2;border-radius:14px;overflow:hidden}
      .as-seo-card-link{display:flex;flex-direction:column;height:100%;color:inherit;text-decoration:none}
      .as-seo-card-link img{width:100%;height:170px;object-fit:contain;background:#fff;padding:12px}
      .as-seo-card-copy{display:flex;flex-direction:column;gap:7px;padding:14px}
      .as-seo-card-copy strong{font-size:15px;line-height:1.4;color:#1d2b43}
      .as-seo-card-copy span{font-size:12px;line-height:1.5;color:#65728a}
      .as-seo-card-link:focus-visible{outline:3px solid #7396d5;outline-offset:-3px}
      @media(max-width:600px){.as-seo-home{padding:32px 16px 40px}.as-seo-products{grid-template-columns:1fr 1fr;gap:10px}.as-seo-card-link img{height:125px}.as-seo-card-copy{padding:10px}}
    </style>
  `;

  html = html.replace(/<\/head>/i, `${styles}</head>`);
  html = html.replace(
    /<\/body>/i,
    `<script type="application/ld+json">${JSON.stringify(schema).replace(/</g, "\\u003c")}</script>${intro}</body>`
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
