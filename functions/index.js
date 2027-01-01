import { categories } from "../src/data.js";
import { slugifyCategory } from "../src/category-seo.js";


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
  const supabaseKey = env.SUPABASE_PUBLISHABLE_KEY || env.VITE_SUPABASE_PUBLISHABLE_KEY || env.SUPABASE_ANON_KEY || env.VITE_SUPABASE_ANON_KEY;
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
        ...(!supabaseKey.startsWith("sb_") ? { Authorization: `Bearer ${supabaseKey}` } : {}),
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
    // The storefront remains available if the product database is temporarily unavailable.
    return [];
  }
};


export async function onRequestGet({ request, env }) {
  const SITE_URL = String(env.SITE_URL || "https://amazonsan.pages.dev").replace(/\/+$/, "");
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
  const publishedCategories = categories.filter(category => products.some(product => product.category === category.name));
  const title = "Товари з Amazon в Україні — каталог AMAZONSAN (Амазонсан)";
  const description =
    "Товари з Amazon в Україні в каталозі AMAZONSAN (Амазонсан): електроніка, техніка, товари для дому, одяг, аксесуари, інструменти, спорт та інші категорії. Переглядайте описи й характеристики та звертайтеся щодо товарів.";

  // Category links form a crawlable path from the homepage to each published product group.
  const crawlableCategories = publishedCategories.length
    ? `<nav aria-label="Категорії каталогу AMAZONSAN"><h2>Категорії товарів</h2><ul>${publishedCategories.map(category =>
        `<li><a href="${SITE_URL}/category/${slugifyCategory(category.name)}">${escapeHtml(category.name)}</a></li>`
      ).join("")}</ul></nav>`
    : "";

  // Render useful, visible catalogue content in the initial HTML, not inside a collapsed disclosure.
  const crawlableCatalog = products.length
    ? `<section class="seo-home-catalog" aria-labelledby="seo-home-catalog-title">
        <h1 id="seo-home-catalog-title">Каталог товарів AMAZONSAN — товари з Amazon в Україні</h1>
        <p>AMAZONSAN — український онлайн-каталог товарів з Amazon. Тут зібрані опубліковані пропозиції з описами, характеристиками та цінами. Відкрийте сторінку товару, щоб переглянути подробиці й зв’язатися з власником щодо наявності та замовлення.</p>
        <ul>${products.map(product => {
          const details = [product.brand, product.model, product.category, product.subcategory].filter(Boolean).join(" · ");
          const summary = String(product.description || "").replace(/\s+/g, " ").trim();
          const excerpt = summary.length > 240 ? summary.slice(0, 237).replace(/\s+\S*$/, "") + "…" : summary;
          return `<li><article><h3><a href="${SITE_URL}/product/${encodeURIComponent(product.id)}">${escapeHtml(product.title)}</a></h3>${details ? `<p>${escapeHtml(details)}</p>` : ""}${excerpt ? `<p>${escapeHtml(excerpt)}</p>` : ""}<p><a href="${SITE_URL}/product/${encodeURIComponent(product.id)}">Переглянути товар</a></p></article></li>`;
        }).join("")}</ul>
      </section>`
    : `<section class="seo-home-catalog" aria-labelledby="seo-home-catalog-title">
        <h2 id="seo-home-catalog-title">Каталог товарів AMAZONSAN</h2>
        <p>AMAZONSAN — український каталог товарів з Amazon. Переглядайте категорії, описи та характеристики товарів. Каталог оновлюється в міру публікації нових пропозицій.</p>
      </section>`;

  // Keep the React storefront as the primary UI; the root fallback also exposes direct product links in raw HTML.
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        name: "AMAZONSAN",
        alternateName: "Амазонсан",
        url: `${SITE_URL}/`,
        description,
        inLanguage: "uk"
      },
      {
        "@type": "Organization",
        "@id": `${SITE_URL}/#organization`,
        name: "AMAZONSAN",
        alternateName: "Амазонсан",
        url: `${SITE_URL}/`
      },
      {
        "@type": "ItemList",
        "@id": `${SITE_URL}/#categories`,
        name: "Каталог товарів з Amazon в Україні — категорії AMAZONSAN",
        numberOfItems: publishedCategories.length,
        itemListElement: publishedCategories.map((category, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: category.name,
          url: `${SITE_URL}/category/${slugifyCategory(category.name)}`,
          description: `${category.name}: ${category.subs.join(", ")}. Категорія товарів у каталозі AMAZONSAN з Amazon.`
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
  html = html.replaceAll("https://amazonsan.pages.dev", SITE_URL);
  if (crawlableCategories || crawlableCatalog) {
    // Keep the SEO content visible to visitors and available in the initial server HTML.
    const seoStyles = `<style id="amazonsan-home-seo-styles">
      .seo-home-catalog,.seo-home-categories{max-width:1100px;margin:28px auto;padding:0 20px;color:#cbd5e1;line-height:1.7}
      .seo-home-catalog h1,.seo-home-catalog h2,.seo-home-categories h2{color:#f8fafc;font-size:1.25rem;margin:0 0 12px}
      .seo-home-catalog ul,.seo-home-categories ul{list-style:none;padding:0;margin:16px 0;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr));gap:16px}
      .seo-home-catalog article{height:100%;padding:14px 0;border-bottom:1px solid rgba(148,163,184,.24)}
      .seo-home-catalog h3{font-size:1rem;margin:0 0 8px}
      .seo-home-catalog p{margin:6px 0}
      .seo-home-catalog a,.seo-home-categories a{color:#7dd3fc;text-decoration:underline;text-underline-offset:3px}
    </style>`;
    const categoriesMarkup = crawlableCategories
      ? `<div class="seo-home-categories">${crawlableCategories}</div>`
      : "";
    html = html.replace(/<\/body>/i, `${seoStyles}${categoriesMarkup}${crawlableCatalog}</body>`);
  }
  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(title)}</title>`);
  const canonicalTag = `<link rel="canonical" href="${SITE_URL}/">`;
  if (/<link\s+rel=["']canonical["'][^>]*>/i.test(html)) {
    html = html.replace(/<link\s+rel=["']canonical["'][^>]*>/i, canonicalTag);
  } else {
    html = html.replace("</head>", `${canonicalTag}</head>`);
  }
  const socialImage = `${SITE_URL}/hero-showcase.png`;
  const ogImageTag = `<meta property="og:image" content="${socialImage}">`;
  if (/<meta\s+property=["']og:image["'][^>]*>/i.test(html)) {
    html = html.replace(/<meta\s+property=["']og:image["'][^>]*>/i, ogImageTag);
  } else {
    html = html.replace("</head>", `${ogImageTag}</head>`);
  }
  html = html.replace(/<meta\s+name=["']twitter:[^>]*>/gi, "");

  const ogUrlTag = `<meta property="og:url" content="${SITE_URL}/">`;
  if (/<meta\s+property=["']og:url["'][^>]*>/i.test(html)) {
    html = html.replace(/<meta\s+property=["']og:url["'][^>]*>/i, ogUrlTag);
  } else {
    html = html.replace("</head>", `${ogUrlTag}</head>`);
  }
  html = html.replace(
    /<meta\s+name=["']description["'][^>]*>/i,
    `<meta name="description" content="${escapeHtml(description)}">`
  );
  html = html.replace(
    /<meta\s+property=["']og:description["'][^>]*>/i,
    `<meta property="og:description" content="${escapeHtml(description)}">`
  );

  const jsonLdTag = '<script type="application/ld+json">' + JSON.stringify(schema).replace(/</g, "\\u003c") + "</script>";
  const jsonLdPattern = /<script\b[^>]*type=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>/i;
  if (jsonLdPattern.test(html)) {
    html = html.replace(jsonLdPattern, jsonLdTag);
  } else {
    html = html.replace(/<\/body>/i, jsonLdTag + "</body>");
  }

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
