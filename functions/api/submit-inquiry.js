const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  }
});

const clean = (value, max) => String(value ?? "").trim().slice(0, max);

async function readLimitedText(request, maxBytes) {
  const declared = Number(request.headers.get("content-length") || 0);
  if (declared > maxBytes) return null;
  const reader = request.body?.getReader();
  if (!reader) return "";
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        try { await reader.cancel(); } catch {}
        return null;
      }
      chunks.push(value);
    }
  } catch {
    try { await reader.cancel(); } catch {}
    throw new Error("Не вдалося прочитати звернення.");
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(bytes);
}
const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;"
})[char]);

export async function onRequestPost({ request, env }) {
  try {
    const siteUrl = String(env.SITE_URL || new URL(request.url).origin).replace(/\/+$/, "");
    const origin = request.headers.get("Origin");
    if (!origin || origin !== new URL(request.url).origin) {
      return json({ error: "Запит має надходити з AMAZONSAN." }, 403);
    }

    const supabaseUrl = env.SUPABASE_URL || env.VITE_SUPABASE_URL;
    const supabaseKey = env.SUPABASE_ANON_KEY || env.VITE_SUPABASE_ANON_KEY;
    if (!supabaseUrl || !supabaseKey) {
      return json({ error: "Не налаштоване підключення до бази даних." }, 503);
    }

    if (!request.headers.get("Content-Type")?.toLowerCase().includes("application/json")) {
      return json({ error: "Очікується JSON-запит." }, 415);
    }
    const rawBody = await readLimitedText(request, 12 * 1024);
    if (rawBody === null) return json({ error: "Звернення завелике." }, 413);
    let body;
    try {
      body = JSON.parse(rawBody);
    } catch {
      return json({ error: "Некоректний формат звернення." }, 400);
    }
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return json({ error: "Некоректний формат звернення." }, 400);
    }
    if (clean(body.company, 160)) return json({ ok: true, emailSent: false, emailStatus: "filtered" });

    const productId = clean(body.productId, 36);
    const customerName = clean(body.customerName, 100);
    const customerContact = clean(body.customerContact, 180);
    const phoneDigits = customerContact.replace(/\D/g, "");
    const message = clean(body.message, 1000);
    if (
      !/^[0-9a-f-]{36}$/i.test(productId) ||
      !customerName ||
      phoneDigits.length < 7 || phoneDigits.length > 15
    ) {
      return json({ error: "Перевір товар, ім’я та номер телефону (від 7 до 15 цифр)." }, 400);
    }

    // Resolve product details from the published catalog; never trust client-supplied title or price.
    const productLookupUrl = new URL("/rest/v1/products", supabaseUrl);
    productLookupUrl.searchParams.set("id", `eq.${productId}`);
    productLookupUrl.searchParams.set("status", "eq.published");
    productLookupUrl.searchParams.set("select", "id,title,price_uah");
    const productLookup = await fetch(productLookupUrl, {
      headers: { apikey: supabaseKey, Authorization: `Bearer ${supabaseKey}` }
    });
    if (!productLookup.ok) {
      console.error("AMAZONSAN inquiry product lookup failed", (await productLookup.text().catch(() => "")).slice(0, 400));
      return json({ error: "Не вдалося перевірити товар. Спробуй ще раз." }, 502);
    }
    const products = await productLookup.json();
    const product = Array.isArray(products) ? products[0] : null;
    if (!product) return json({ error: "Цей товар більше недоступний у каталозі." }, 404);
    const productTitle = clean(product.title, 200);
    const price = product.price_uah === null || product.price_uah === undefined ? null : Number(product.price_uah);
    if (!productTitle || (price !== null && (!Number.isFinite(price) || price < 0))) {
      return json({ error: "Не вдалося перевірити дані товару." }, 502);
    }

    // Save the inquiry first. RLS allows only new visitor submissions.
    const supabaseResponse = await fetch(new URL("/rest/v1/product_inquiries", supabaseUrl), {
      method: "POST",
      headers: {
        apikey: supabaseKey,
        Authorization: `Bearer ${supabaseKey}`,
        "Content-Type": "application/json",
        Prefer: "return=minimal"
      },
      body: JSON.stringify({
        product_id: productId,
        product_title: productTitle,
        price_uah: price,
        customer_name: customerName,
        customer_contact: customerContact,
        message: message || null
      })
    });

    if (!supabaseResponse.ok) {
      const detail = await supabaseResponse.text().catch(() => "");
      console.error("AMAZONSAN inquiry save failed", detail.slice(0, 500));
      return json({ error: "Не вдалося зберегти звернення. Спробуй ще раз." }, 502);
    }

    if (!env.RESEND_API_KEY || !env.RESEND_FROM_EMAIL || !env.ADMIN_NOTIFICATION_EMAIL) {
      console.error("AMAZONSAN email notification is not configured.");
      return json({ ok: true, emailSent: false, emailStatus: "not_configured" });
    }

    const formattedPrice = price === null
      ? "Не вказана"
      : new Intl.NumberFormat("uk-UA", {
          style: "currency",
          currency: "UAH",
          maximumFractionDigits: 0
        }).format(price);
    const created = new Date().toLocaleString("uk-UA", { timeZone: "Europe/Kyiv" });
    const safeMessage = escapeHtml(message || "Покупець не додав повідомлення.").replace(/\n/g, "<br>");

    const html = `<div style="font-family:Arial,sans-serif;color:#172033;line-height:1.6;max-width:640px">
      <h2 style="color:#17365b">Нове звернення з AMAZONSAN</h2>
      <p><b>Товар:</b> ${escapeHtml(productTitle)}</p>
      <p><b>Ціна на момент звернення:</b> ${escapeHtml(formattedPrice)}</p>
      <p><b>Ім’я покупця:</b> ${escapeHtml(customerName)}</p>
      <p><b>Контакт для відповіді:</b> ${escapeHtml(customerContact)}</p>
      <p><b>Повідомлення:</b><br>${safeMessage}</p>
      <p style="color:#748094;font-size:12px">Отримано: ${escapeHtml(created)}</p>
      <p><a href="${siteUrl}/">Відкрити AMAZONSAN</a> та переглянути звернення в адмінпанелі.</p>
    </div>`;

    let mailResponse;
    try {
      mailResponse = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.RESEND_API_KEY}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          from: env.RESEND_FROM_EMAIL,
          to: [env.ADMIN_NOTIFICATION_EMAIL],
          subject: `Нове звернення щодо товару: ${productTitle.slice(0, 120)}`,
          html,
          text: [
            "Нове звернення з AMAZONSAN",
            "Товар: " + productTitle,
            "Ціна: " + formattedPrice,
            "Ім’я: " + customerName,
            "Контакт: " + customerContact,
            "Повідомлення: " + (message || "Не додано"),
            "Дата: " + created
          ].join("\n")
        })
      });
    } catch (mailNetworkError) {
      console.error("AMAZONSAN inquiry email network error", String(mailNetworkError).slice(0, 500));
      return json({ ok: true, emailSent: false, emailStatus: "failed" });
    }

    if (!mailResponse.ok) {
      const mailError = await mailResponse.text().catch(() => "");
      console.error("AMAZONSAN inquiry email failed", mailError.slice(0, 700));
      return json({ ok: true, emailSent: false, emailStatus: "failed" });
    }

    return json({ ok: true, emailSent: true });
  } catch (error) {
    console.error("AMAZONSAN inquiry endpoint error", error);
    return json({ error: "Не вдалося обробити звернення. Спробуй ще раз." }, 500);
  }
}
