import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const readSql = path => readFile(new URL(path, import.meta.url), "utf8");

test("Supabase base schema keeps the admin helper outside the exposed public schema", async () => {
  const schema = await readSql("../supabase/schema.sql");
  assert.match(schema, /create schema if not exists private/i);
  assert.match(schema, /create or replace function private\.is_admin\(\)/i);
  assert.match(schema, /grant usage on schema private to authenticated/i);
  assert.match(schema, /grant execute on function private\.is_admin\(\) to authenticated/i);
  assert.doesNotMatch(schema, /public\.is_admin\(\)/i);
});

test("Supabase feature scripts use the same private admin helper", async () => {
  const paths = [
    "../supabase/product_reviews_price_alerts.sql",
    "../supabase/ai_studio_projects.sql",
    "../supabase/product_stock_management.sql"
  ];
  for (const path of paths) {
    const sql = await readSql(path);
    assert.match(sql, /private\.is_admin\(\)/i, path);
    assert.doesNotMatch(sql, /public\.is_admin\(\)/i, path);
  }
});


test("Supabase inquiry inserts cannot spoof server-managed fields", async () => {
  const sql = await readSql("../supabase/security_hardening.sql");
  assert.match(sql, /revoke insert on table public\.product_inquiries from public, anon, authenticated/i);
  assert.match(sql, /revoke insert \(\s*id, created_at, email_notification_sent_at, email_notification_error\s*\) on table public\.product_inquiries from public, anon, authenticated/i);
  assert.match(sql, /grant insert \(\s*product_id, product_title, price_uah, customer_name,\s*customer_contact, message, status\s*\) on public\.product_inquiries to anon, authenticated/i);
});


test("Supabase SECURITY DEFINER helpers use an empty search_path", async () => {
  const schema = await readSql("../supabase/schema.sql");
  const alerts = await readSql("../supabase/product_reviews_price_alerts.sql");
  assert.match(schema, /function private\.is_admin\(\)[\s\S]*?security definer[\s\S]*?set search_path = ''/i);
  assert.match(schema, /function public\.handle_new_user\(\)[\s\S]*?security definer[\s\S]*?set search_path = ''/i);
  assert.match(alerts, /function public\.notify_product_price_drop\(\)[\s\S]*?security definer[\s\S]*?set search_path = ''/i);
});
