-- AMAZONSAN: optional product stock quantities and admin-only movement history.
-- Existing quantities remain NULL (unknown); no existing availability flags are changed.

alter table public.products
  add column if not exists stock_quantity integer;

alter table public.products
  drop constraint if exists products_stock_quantity_nonnegative;

alter table public.products
  add constraint products_stock_quantity_nonnegative
  check (stock_quantity is null or stock_quantity >= 0);

create table if not exists public.product_stock_movements (
  id uuid primary key default gen_random_uuid(),
  product_id uuid references public.products(id) on delete set null,
  product_title text not null,
  previous_quantity integer,
  new_quantity integer,
  changed_by uuid references auth.users(id) on delete set null,
  changed_at timestamptz not null default now(),
  constraint product_stock_movements_previous_nonnegative
    check (previous_quantity is null or previous_quantity >= 0),
  constraint product_stock_movements_new_nonnegative
    check (new_quantity is null or new_quantity >= 0)
);

create index if not exists product_stock_movements_product_changed_at_idx
  on public.product_stock_movements(product_id, changed_at desc);

create index if not exists product_stock_movements_changed_by_idx
  on public.product_stock_movements(changed_by);

alter table public.product_stock_movements enable row level security;

drop policy if exists "product stock movements admin read" on public.product_stock_movements;
create policy "product stock movements admin read"
  on public.product_stock_movements
  for select
  to authenticated
  using ((select private.is_admin()));

grant select on public.product_stock_movements to authenticated;

create or replace function private.log_product_stock_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.stock_quantity is not null then
      insert into public.product_stock_movements
        (product_id, product_title, previous_quantity, new_quantity, changed_by)
      values
        (new.id, new.title, null, new.stock_quantity, auth.uid());
    end if;
    return new;
  end if;

  if new.stock_quantity is distinct from old.stock_quantity then
    insert into public.product_stock_movements
      (product_id, product_title, previous_quantity, new_quantity, changed_by)
    values
      (new.id, new.title, old.stock_quantity, new.stock_quantity, auth.uid());
  end if;

  return new;
end;
$$;

revoke all on function private.log_product_stock_change() from public, anon, authenticated;

drop trigger if exists products_log_stock_change on public.products;
create trigger products_log_stock_change
after insert or update of stock_quantity on public.products
for each row
execute function private.log_product_stock_change();
