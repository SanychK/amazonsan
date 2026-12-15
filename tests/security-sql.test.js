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
