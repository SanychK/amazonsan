import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migration = await readFile(
  new URL("../supabase/product_reviews_price_alerts.sql", import.meta.url),
  "utf8"
);

test("migration uses valid dollar quoting for its duplicate-check block", () => {
  assert.ok(migration.includes("do $" + "$"));
  assert.ok(migration.includes("$" + "$;"));
});

test("price alert subscriptions are limited to the signed-in user's identity", () => {
  assert.match(migration, /for insert to authenticated[\s\S]*?user_id = auth\.uid\(\)/i);
  assert.match(migration, /lower\(email\) = lower\(coalesce\(auth\.jwt\(\)\s*->>\s*'email'/i);
  assert.match(migration, /drop policy if exists "visitors subscribe product alerts"/i);
  assert.match(migration, /revoke all on public\.product_alerts from anon, authenticated/i);
  assert.match(migration, /grant select, insert, delete on public\.product_alerts to authenticated/i);
  assert.match(migration, /target_price_uah is null or target_price_uah > 0/i);
});

test("price notifications are private and users can only update the read flag", () => {
  assert.match(migration, /alter table public\.product_price_notifications enable row level security/i);
  assert.match(migration, /revoke all on public\.product_price_notifications from anon, authenticated/i);
  assert.match(migration, /grant select on public\.product_price_notifications to authenticated/i);
  assert.match(migration, /grant update \(is_read\) on public\.product_price_notifications to authenticated/i);
  assert.match(migration, /for select to authenticated using \(user_id = auth\.uid\(\)\)/i);
});

test("only a real price decrease creates an in-account notification", () => {
  assert.match(migration, /new\.price_uah < old\.price_uah/i);
  assert.match(migration, /create trigger product_price_drop_notification[\s\S]*?execute function public\.notify_product_price_drop\(\)/i);
  assert.match(migration, /revoke all on function public\.notify_product_price_drop\(\) from public, anon, authenticated/i);
});

test("migration detects duplicate reviews instead of deleting user data", () => {
  assert.match(migration, /group by product_id, user_id[\s\S]*?having count\(\*\) > 1/i);
  assert.match(migration, /raise exception 'Знайдено дублікати відгуків/i);
});

test("only administrators can delete reviews", () => {
  assert.match(migration, /create policy "admins delete reviews" on public\.product_reviews[\s\S]*?for delete to authenticated using \(public\.is_admin\(\)\)/i);
});
