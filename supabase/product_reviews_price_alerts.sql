-- AMAZONSAN: відгуки та внутрішні сповіщення про зниження ціни.
-- Запустити один раз у Supabase SQL Editor після попередньої схеми.

-- Відгуки: один відгук на користувача для одного товару.
-- Не видаляємо старі записи автоматично: повідомляємо про дублікати до створення індексу.
do $$
begin
  if exists (
    select 1
    from public.product_reviews
    where user_id is not null
    group by product_id, user_id
    having count(*) > 1
  ) then
    raise exception 'Знайдено дублікати відгуків одного користувача на товар. Спочатку перевірте й вручну обробіть дублікати в product_reviews.';
  end if;
end;
$$;

create unique index if not exists product_reviews_one_per_user_product
on public.product_reviews (product_id, user_id)
where user_id is not null;

drop policy if exists "admins delete reviews" on public.product_reviews;
create policy "admins delete reviews" on public.product_reviews
for delete to authenticated using (private.is_admin());

-- Підписка на зниження ціни доступна авторизованому користувачу.
alter table public.product_alerts enable row level security;
alter table public.product_alerts
  add column if not exists user_id uuid references auth.users(id) on delete cascade;

create index if not exists product_alerts_user_product_idx
on public.product_alerts (user_id, product_id)
where user_id is not null;

drop policy if exists "visitors subscribe product alerts" on public.product_alerts;
drop policy if exists "users subscribe own price alerts" on public.product_alerts;
create policy "users subscribe own price alerts" on public.product_alerts
for insert to authenticated
with check (
  user_id = auth.uid()
  and lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  and is_active = true
  and alert_type = 'price_drop'
  and (target_price_uah is null or target_price_uah > 0)
);

-- Remove broad default grants, then allow only account-UI operations.
revoke all on public.product_alerts from public, anon, authenticated;
grant select, insert, delete on public.product_alerts to authenticated;

drop policy if exists "users read own price alerts" on public.product_alerts;
create policy "users read own price alerts" on public.product_alerts
for select to authenticated using (user_id = auth.uid() or private.is_admin());

drop policy if exists "users delete own price alerts" on public.product_alerts;
create policy "users delete own price alerts" on public.product_alerts
for delete to authenticated using (user_id = auth.uid() or private.is_admin());

-- Сповіщення зберігаються в акаунті користувача.
create table if not exists public.product_price_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  product_title text not null,
  previous_price_uah numeric(12,2),
  current_price_uah numeric(12,2) not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists product_price_notifications_user_created_idx
on public.product_price_notifications (user_id, created_at desc);

alter table public.product_price_notifications enable row level security;
revoke all on public.product_price_notifications from public, anon, authenticated;
grant select on public.product_price_notifications to authenticated;
grant update (is_read) on public.product_price_notifications to authenticated;

drop policy if exists "users read own price notifications" on public.product_price_notifications;
create policy "users read own price notifications" on public.product_price_notifications
for select to authenticated using (user_id = auth.uid());

drop policy if exists "users update own price notifications" on public.product_price_notifications;
create policy "users update own price notifications" on public.product_price_notifications
for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Тригер створює сповіщення лише тоді, коли ціна справді знизилася.
create or replace function public.notify_product_price_drop()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if old.price_uah is not null
     and new.price_uah is not null
     and new.price_uah < old.price_uah then
    insert into public.product_price_notifications (
      user_id, product_id, product_title, previous_price_uah, current_price_uah
    )
    select
      alerts.user_id,
      new.id,
      new.title,
      old.price_uah,
      new.price_uah
    from public.product_alerts alerts
    where alerts.product_id = new.id
      and alerts.alert_type = 'price_drop'
      and alerts.is_active = true
      and alerts.user_id is not null
      and (alerts.target_price_uah is null or new.price_uah <= alerts.target_price_uah);
  end if;
  return new;
end;
$$;

drop trigger if exists product_price_drop_notification on public.products;
create trigger product_price_drop_notification
after update of price_uah on public.products
for each row
when (old.price_uah is distinct from new.price_uah)
execute function public.notify_product_price_drop();

-- The trigger is the only entry point for this privileged function.
revoke all on function public.notify_product_price_drop() from public, anon, authenticated;

-- Поштова нотифікація власника про нові звернення.
alter table public.product_inquiries
  add column if not exists email_notification_sent_at timestamptz;
alter table public.product_inquiries
  add column if not exists email_notification_error text;
