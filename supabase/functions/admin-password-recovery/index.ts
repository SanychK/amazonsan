import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const allowedOrigin = "https://amazonsan.pages.dev";
const corsHeaders = {
  "Access-Control-Allow-Origin": allowedOrigin,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
  "Vary": "Origin",
};

Deno.serve(async (req: Request) => {
  if (req.headers.get("origin") !== allowedOrigin) {
    return new Response(JSON.stringify({ error: "Запит має надходити з AMAZONSAN." }), {
      status: 403,
      headers: corsHeaders,
    });
  }

  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405, headers: corsHeaders });
  }

  if (!req.headers.get("content-type")?.toLowerCase().includes("application/json")) {
    return new Response(JSON.stringify({ error: "Очікується JSON-запит." }), {
      status: 415,
      headers: corsHeaders,
    });
  }

  try {
    const rawBody = await req.text();
    if (new TextEncoder().encode(rawBody).byteLength > 8192) {
      return new Response(JSON.stringify({ error: "Запит завеликий." }), {
        status: 413,
        headers: corsHeaders,
      });
    }

    let body;
    try {
      body = JSON.parse(rawBody);
    } catch {
      return new Response(JSON.stringify({ error: "Некоректний формат запиту." }), {
        status: 400,
        headers: corsHeaders,
      });
    }

    const url = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !anonKey || !serviceRoleKey) {
      return new Response(JSON.stringify({ error: "Сервіс відновлення тимчасово недоступний." }), {
        status: 500,
        headers: corsHeaders,
      });
    }

    const email = String(body?.email || "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return new Response(JSON.stringify({ error: "Вкажіть коректну email-адресу адміністратора." }), {
        status: 400,
        headers: corsHeaders,
      });
    }

    const admin = createClient(url, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: admins, error: adminsError } = await admin
      .from("profiles")
      .select("id")
      .eq("is_admin", true)
      .limit(20);
    if (adminsError) throw adminsError;

    let allowed = false;
    for (const profile of admins || []) {
      const { data, error } = await admin.auth.admin.getUserById(profile.id);
      if (!error && data?.user?.email?.toLowerCase() === email) {
        allowed = true;
        break;
      }
    }

    // Keep the public response identical to avoid disclosing administrator accounts.
    if (allowed) {
      const publicClient = createClient(url, anonKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { error } = await publicClient.auth.resetPasswordForEmail(email, {
        redirectTo: allowedOrigin + "/",
      });
      if (error) throw error;
    }

    return new Response(JSON.stringify({
      message: "Якщо адреса належить адміністратору, лист із посиланням для відновлення буде надіслано.",
    }), { status: 200, headers: corsHeaders });
  } catch (_error) {
    return new Response(JSON.stringify({ error: "Не вдалося надіслати лист. Спробуйте пізніше." }), {
      status: 500,
      headers: corsHeaders,
    });
  }
});
