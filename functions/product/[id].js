import { slugifyCategory } from "../../src/category-seo.js";


const escapeHtml = (value = "") =>
  String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);

const escapeJson = value =>
  JSON.stringify(value).replace(/</g, "\\u003c");

export async function onRequestGet({ request, params, env }) {
  const id = String(params.id || "");

  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return new Response("Товар не знайдено", { status: 404 });
  }

  const supabaseUrl = env.SUPABASE_URL || env.VITE_SUPABASE_URL;
  const supabaseKey = env.SUPABASE_PUBLISHABLE_KEY || env.VITE_SUPABASE_PUBLISHABLE_KEY || env.SUPABASE_ANON_KEY || env.VITE_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    return new Response("Не налаштовано доступ до бази товарів", {
      status: 500
    });
  }

  const endpoint = new URL("/rest/v1/products", supabaseUrl);

  endpoint.searchParams.set(
    "select",
    "id,title,brand,model,category,subcategory,description,specs,image_url,image_urls,sku,status,price_uah,original_price_uah,stock_status"
  );
  endpoint.searchParams.set("id", `eq.${id}`);
  endpoint.searchParams.set("status", "eq.published");
  endpoint.searchParams.set("limit", "1");

  let response;
  try {
    response = await fetch(endpoint, {
      headers: {
        apikey: supabaseKey,
        ...(!supabaseKey.startsWith("sb_") ? { Authorization: `Bearer ${supabaseKey}` } : {}),
      }
    });
  } catch {
    return new Response("База товарів тимчасово недоступна", {
      status: 503,
      headers: {
        "Cache-Control": "no-store",
        "Retry-After": "60"
      }
    });
  }

  if (!response.ok) {
    return new Response("Помилка завантаження товару", {
      status: response.status >= 500 ? 503 : 502,
      headers: {
        "Cache-Control": "no-store",
        ...(response.status >= 500 ? { "Retry-After": "60" } : {})
      }
    });
  }

  let products;
  try {
    products = await response.json();
  } catch {
    return new Response("База товарів повернула некоректну відповідь", {
      status: 503,
      headers: {
        "Cache-Control": "no-store",
        "Retry-After": "60"
      }
    });
  }
  if (!Array.isArray(products)) {
    return new Response("База товарів повернула некоректну відповідь", {
      status: 503,
      headers: {
        "Cache-Control": "no-store",
        "Retry-After": "60"
      }
    });
  }
  const product = products[0];

  if (!product) {
    return new Response("Товар не знайдено", { status: 404 });
  }

  const title = product.title || "Товар AMAZONSAN";
  const productContext = [product.brand, product.model, product.category, product.subcategory]
    .filter(Boolean)
    .join(" · ");
  const rawDescription = String(
    product.description || (title + " — товар у категорії " + (product.category || "каталогу") + " AMAZONSAN.")
  );
  const cleanedDescription = rawDescription
    .replace(/\s+Підк\S*\s+Каталог\s+товар\S*[\s\S]*$/i, "")
    .replace(/\s+Каталог\s+товарів\s+з\s+Ama\S*[\s\S]*$/i, "")
    .replace(/\s+/g, " ")
    .trim();
  const description = cleanedDescription.length > 220
    ? cleanedDescription.slice(0, 220).replace(/\s+\S*$/, "").trim()
    : cleanedDescription;
  const seoDescriptionSource = `${title}${productContext ? ` — ${productContext}` : ""}. ${description}`;
  const seoDescription = seoDescriptionSource.length <= 300
    ? seoDescriptionSource
    : seoDescriptionSource.slice(0, 300).replace(/\s+\S*$/, "").trim();

  const images = [...new Set([...(Array.isArray(product.image_urls) ? product.image_urls : []), product.image_url].filter(url => typeof url === "string" && /^https?:\/\//i.test(url)))];
  const image = images[0] || "";
  const siteUrl = String(env.SITE_URL || "https://amazonsan.pages.dev").replace(/\/+$/, "");
  const canonical = `${siteUrl}/product/${product.id}`;

  const specs = Array.isArray(product.specs)
    ? product.specs
    : [];

  const numericPrice = Number(product.price_uah);
  const hasPrice = product.price_uah !== null &&
    product.price_uah !== undefined &&
    product.price_uah !== "" &&
    Number.isFinite(numericPrice) &&
    numericPrice > 0;
  const availability = product.stock_status === "out_of_stock"
    ? "https://schema.org/OutOfStock"
    : product.stock_status === "in_stock"
      ? "https://schema.org/InStock"
      : null;
  const availabilityLabel = product.stock_status === "out_of_stock"
    ? "Немає в наявності"
    : product.stock_status === "in_stock"
      ? "В наявності"
      : "Наявність уточнюйте у власника";

  const productSchema = {
    "@type": "Product",
    "@id": `${canonical}#product`,
    name: title,
    description: seoDescription,
    url: canonical,
    ...(images.length ? { image: images } : {}),
    ...(String(product.brand || "").trim()
      ? { brand: { "@type": "Brand", name: String(product.brand).trim() } }
      : {}),
    ...(String(product.sku || "").trim() ? { sku: String(product.sku).trim() } : {}),
    ...(product.category ? { category: product.category } : {}),
    ...(hasPrice ? {
      offers: {
        "@type": "Offer",
        url: canonical,
        price: numericPrice,
        priceCurrency: "UAH",
        ...(availability ? { availability } : {})
      }
    } : {})
  };

  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${siteUrl}/#website`,
        name: "AMAZONSAN",
        alternateName: "Амазонсан",
        url: `${siteUrl}/`,
        inLanguage: "uk"
      },
      {
        "@type": "Organization",
        "@id": `${siteUrl}/#organization`,
        name: "AMAZONSAN",
        alternateName: "Амазонсан",
        url: `${siteUrl}/`
      },
      productSchema,
      {
        "@type": "WebPage",
        mainEntity: { "@id": `${canonical}#product` },
        "@id": `${canonical}#webpage`,
        name: title,
        description: seoDescription,
        url: canonical,
        inLanguage: "uk",
        ...(image ? { primaryImageOfPage: { "@type": "ImageObject", url: image } } : {}),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Головна", item: `${siteUrl}/` },
          { "@type": "ListItem", position: 2, name: "Каталог товарів", item: `${siteUrl}/#catalog` },
          { "@type": "ListItem", position: 3, name: title, item: canonical }
        ]
      }
    ]
  };

  let relatedProducts = [];
  if (product.category) {
    const relatedEndpoint = new URL("/rest/v1/products", supabaseUrl);
    relatedEndpoint.searchParams.set("select", "id,title,subcategory,stock_status");
    relatedEndpoint.searchParams.set("status", "eq.published");
    relatedEndpoint.searchParams.set("category", `eq.${product.category}`);
    relatedEndpoint.searchParams.set("id", `neq.${product.id}`);
    relatedEndpoint.searchParams.set("order", "updated_at.desc");
    relatedEndpoint.searchParams.set("limit", "4");

    try {
      const relatedResponse = await fetch(relatedEndpoint, {
        headers: {
          apikey: supabaseKey,
          ...(!supabaseKey.startsWith("sb_") ? { Authorization: `Bearer ${supabaseKey}` } : {}),
        }
      });
      if (relatedResponse.ok) {
        const relatedData = await relatedResponse.json();
        relatedProducts = Array.isArray(relatedData) ? relatedData : [];
      }
    } catch {
      relatedProducts = [];
    }
  }

  const relatedLinks = relatedProducts.length
    ? `
      <section aria-labelledby="related-products-heading">
        <h2 id="related-products-heading">Інші товари в категорії «${escapeHtml(product.category)}»</h2>
        <ul>
          ${relatedProducts.map(item => `
            <li>
              <a href="/product/${encodeURIComponent(item.id)}">${escapeHtml(item.title || "Переглянути товар")}</a>
              ${item.subcategory ? `<span> — ${escapeHtml(item.subcategory)}</span>` : ""}
            </li>
          `).join("")}
        </ul>
        <p><a href="/#catalog">Переглянути весь каталог AMAZONSAN</a></p>
      </section>
    `
    : "";

  const faqItems = [
    {
      question: "Чи є товар у наявності?",
      answer: product.stock_status === "out_of_stock"
        ? "Наразі товар позначений як такий, що немає в наявності. Уточніть можливість замовлення через кнопку зв’язку з власником."
        : product.stock_status === "in_stock"
          ? "За даними каталогу AMAZONSAN товар є в наявності. Актуальну наявність можна додатково уточнити у власника."
          : "Актуальний статус наявності не вказаний у каталозі. Уточніть його у власника через кнопку зв’язку."
    },
    ...(specs.length ? [{
      question: "Які характеристики має товар?",
      answer: specs.join("; ")
    }] : []),
    {
      question: "Чи можна обговорити ціну?",
      answer: "Так. Ціна на сайті не є остаточною — її можна обговорити з власником і уточнити можливу індивідуальну знижку."
    }
  ];

  const faqHtml = `
    <section aria-labelledby="product-faq-heading">
      <h2 id="product-faq-heading">Поширені запитання про товар</h2>
      <dl>
        ${faqItems.map(item => `
          <dt>${escapeHtml(item.question)}</dt>
          <dd>${escapeHtml(item.answer)}</dd>
        `).join("")}
      </dl>
    </section>
  `;

  schema["@graph"].push({
    "@type": "FAQPage",
    "@id": `${canonical}#faq`,
    url: canonical,
    inLanguage: "uk",
    mainEntity: faqItems.map(item => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer
      }
    }))
  });

  const fallback = `
    <main id="amazonsan-server-product-content" class="seo-product-page">
      <p><a href="/">AMAZONSAN — каталог товарів</a></p>
      <h1>${escapeHtml(title)}</h1>
      ${image ? `<img class="seo-product-image" src="${escapeHtml(image)}" alt="${escapeHtml(title)}" fetchpriority="high" decoding="sync" style="display:block;width:100%;max-width:720px;max-height:none;height:auto;object-fit:contain;object-position:center;margin:0 auto">` : ""}
      ${product.brand ? `<p>Бренд: ${escapeHtml(product.brand)}</p>` : ""}
      ${product.model ? `<p>Модель: ${escapeHtml(product.model)}</p>` : ""}
      ${product.category ? `<p>Категорія: <a href="/category/${slugifyCategory(product.category)}">${escapeHtml(product.category)}</a></p>` : ""}
      <p>Наявність: ${escapeHtml(availabilityLabel)}</p>
      <p>${escapeHtml(cleanedDescription)}</p>
      ${specs.length ? `<h2>Характеристики</h2><ul>${specs.map(s => `<li>${escapeHtml(s)}</li>`).join("")}</ul>` : ""}
      ${product.price_uah != null ? `<p>Ціна: ${escapeHtml(product.price_uah)} грн</p>` : ""}
      <p><a href="/#catalog">Переглянути каталог AMAZONSAN</a></p>
      ${faqHtml}
      ${relatedLinks}
    </main>
  `;

  let appResponse;
  try {
    appResponse = await env.ASSETS.fetch(new URL("/", request.url));
  } catch {
    return new Response("Не вдалося завантажити основний сайт", {
      status: 502,
      headers: { "Cache-Control": "no-store" }
    });
  }

  if (!appResponse?.ok) {
    return new Response("Не вдалося завантажити основний сайт", {
      status: 502
    });
  }

  let html = await appResponse.text();

  html = html.replace(
    /<title>[\s\S]*?<\/title>/i,
    `<title>${escapeHtml(title)} — AMAZONSAN</title>`
  );

  html = html.replace(
    /<meta\s+name="description"[\s\S]*?>/i,
    `<meta name="description" content="${escapeHtml(seoDescription)}">`
  );

  const canonicalTag = `<link rel="canonical" href="${escapeHtml(canonical)}">`;
  if (/<link\s+rel=["']canonical["'][^>]*>/i.test(html)) {
    html = html.replace(/<link\s+rel=["']canonical["'][^>]*>/i, canonicalTag);
  } else {
    html = html.replace("</head>", `${canonicalTag}</head>`);
  }

  const replaceMeta = (property, content) => {
    const tag = `<meta property="${property}" content="${escapeHtml(content)}">`;
   const pattern = new RegExp(
  `<meta\\s+property=["']${property}["'][^>]*>`,
  "i"
);

    if (pattern.test(html)) {
      html = html.replace(pattern, tag);
    } else {
      html = html.replace("</head>", `${tag}</head>`);
    }
  };

  const replaceNameMeta = (name, content) => {
    const tag = `<meta name="${name}" content="${escapeHtml(content)}">`;
    const pattern = new RegExp(
      `<meta\\s+name=["']${name}["'][^>]*>`,
      "i"
    );

    if (pattern.test(html)) {
      html = html.replace(pattern, tag);
    } else {
      html = html.replace("</head>", `${tag}</head>`);
    }
  };

  replaceMeta("og:type", "product");
  replaceMeta("og:site_name", "AMAZONSAN");
  replaceMeta("og:locale", "uk_UA");
  replaceMeta("og:title", `${title} — AMAZONSAN`);
  replaceMeta("og:description", seoDescription);
  replaceMeta("og:url", canonical);
  replaceNameMeta("robots", "index,follow,max-image-preview:large");

  if (image) {
    replaceMeta("og:image", image);
  }

  html = html.replace(
    '<div id="root"></div>',
    `<div id="root"></div>${fallback}`
  );

  const productStyles = '<style id="amazonsan-product-page-styles">.seo-product-page{max-width:1100px;margin:0 auto;padding:28px 20px;color:#e2e8f0;line-height:1.65}.seo-product-page a{color:#7dd3fc;text-decoration:underline}.seo-product-page h1,.seo-product-page h2{color:#f8fafc}.seo-product-page img{max-height:520px;object-fit:contain}.amazonsan-product-app-ready #amazonsan-server-product-content{display:none!important}</style>';
  html = html.replace("</head>", `${productStyles}</head>`);

  const jsonLdTag = '<script id="amazonsan-server-product-schema" type="application/ld+json">' + escapeJson(schema) + '</script>';
  const jsonLdPattern = /<script\b[^>]*type=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>/i;
  if (jsonLdPattern.test(html)) {
    html = html.replace(jsonLdPattern, jsonLdTag);
  } else {
    html = html.replace(/<\/head>/i, jsonLdTag + "</head>");
  }

  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store, no-cache, must-revalidate",
      "CDN-Cache-Control": "no-store"
    }
  });
}
