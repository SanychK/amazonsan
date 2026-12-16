import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migration = await readFile(
  new URL("../supabase/product_reviews_price_alerts.sql", import.meta.url),
  "utf8"
);

test("price-alert subscriptions require the authenticated user's own id and email", () => {
  assert.match(migration, /alter table public\.product_alerts enable row level security/i);
  assert.match(migration, /for insert to authenticated[\s\S]*?user_id = auth\.uid\(\)/i);
  assert.match(migration, /lower\(email\) = lower\(coalesce\(auth\.jwt\(\)\s*->> 'email'/i);
  assert.match(migration, /drop policy if exists "visitors subscribe product alerts"/i);
  assert.match(migration, /revoke all on public\.product_alerts from public, anon, authenticated/i);
});

test("price notifications are private and users can only update the read flag", () => {
  assert.match(migration, /alter table public\.product_price_notifications enable row level security/i);
  assert.match(migration, /revoke all on public\.product_price_notifications from public, anon, authenticated/i);
  assert.match(migration, /grant select on public\.product_price_notifications to authenticated/i);
  assert.match(migration, /grant update \(is_read\) on public\.product_price_notifications to authenticated/i);
  assert.match(migration, /for select to authenticated using \(user_id = auth\.uid\(\)\)/i);
  assert.match(migration, /for update to authenticated using \(user_id = auth\.uid\(\)\) with check \(user_id = auth\.uid\(\)\)/i);
});

test("price-drop notifications are generated only by the restricted database trigger", () => {
  assert.match(migration, /create trigger product_price_drop_notification[\s\S]*?execute function public\.notify_product_price_drop\(\)/i);
  assert.match(migration, /new\.price_uah < old\.price_uah/i);
  assert.match(migration, /revoke all on function public\.notify_product_price_drop\(\) from public, anon, authenticated/i);
});

test("review deletion is restricted to administrators", () => {
  assert.match(migration, /create policy "admins delete reviews" on public\.product_reviews[\s\S]*?for delete to authenticated using \(private\.is_admin\(\)\)/i);
});
