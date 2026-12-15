import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "https://amazonsan.pages.dev",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405, headers: corsHeaders });

  try {
    const url = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !anonKey || !serviceRoleKey) {
      return new Response(JSON.stringify({ error: "Сервіс відновлення тимчасово недоступний." }), { status: 500, headers: corsHeaders });
    }

    const body = await req.json();
    const email = String(body?.email || "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return new Response(JSON.stringify({ error: "Вкажіть коректну email-адресу адміністратора." }), { status: 400, headers: corsHeaders });
    }

    const admin = createClient(url, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: admins, error: adminsError } = await admin.from("profiles").select("id").eq("is_admin", true).limit(20);
    if (adminsError) throw adminsError;

    let allowed = false;
    for (const profile of admins || []) {
      const { data, error } = await admin.auth.admin.getUserById(profile.id);
      if (!error && data?.user?.email?.toLowerCase() === email) {
        allowed = true;
        break;
      }
    }

    // Keep the public response identical for admin and non-admin addresses.
    if (allowed) {
      const publicClient = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
      const { error } = await publicClient.auth.resetPasswordForEmail(email, {
        redirectTo: "https://amazonsan.pages.dev/",
      });
      if (error) throw error;
    }

    return new Response(JSON.stringify({ message: "Якщо адреса належить адміністратору, лист із посиланням для відновлення буде надіслано." }), { status: 200, headers: corsHeaders });
  } catch (_error) {
    return new Response(JSON.stringify({ error: "Не вдалося надіслати лист. Спробуйте пізніше." }), { status: 500, headers: corsHeaders });
  }
});
