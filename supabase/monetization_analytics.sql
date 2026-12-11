-- AMAZONSAN audience analytics and monetization foundation.
-- Run this additive migration in Supabase SQL Editor after the existing schema.
-- Public event collection is deliberately non-billable. Ad billing must later be
-- confirmed by a trusted server-side delivery/redirect flow, never by browser events.

create table if not exists public.analytics_events (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null unique,
  session_id uuid not null,
  event_name text not null check (event_name in (
    'page_view','product_view','outbound_click','affiliate_click',
    'search_used','category_open','engagement','scroll_depth',
    'ad_impression','ad_click','favorite_add','compare_add','lead_submit'
  )),
  page_path text not null check (char_length(page_path) between 1 and 500),
  referrer_host text check (referrer_host is null or char_length(referrer_host) <= 120),
  product_id uuid references public.products(id) on delete set null,
  category text check (category is null or char_length(category) <= 80),
  campaign_id uuid references public.promo_campaigns(id) on delete set null,
  placement_key text check (placement_key is null or char_length(placement_key) <= 80),
  device_type text not null default 'desktop' check (device_type in ('mobile','tablet','desktop')),
  active_seconds integer check (active_seconds is null or active_seconds between 1 and 60),
  scroll_percent integer check (scroll_percent is null or scroll_percent in (25,50,75,100)),
  is_billable boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists analytics_events_created_at_idx
  on public.analytics_events (created_at desc);
create index if not exists analytics_events_session_created_idx
  on public.analytics_events (session_id, created_at desc);
create index if not exists analytics_events_name_created_idx
  on public.analytics_events (event_name, created_at desc);
create index if not exists analytics_events_category_created_idx
  on public.analytics_events (category, created_at desc)
  where category is not null;

alter table public.analytics_events enable row level security;
-- No direct anon/authenticated table policies: collection and reporting use
-- narrowly scoped SECURITY DEFINER functions below.

create or replace function public.track_public_event(
  p_event_id uuid,
  p_session_id uuid,
  p_event_name text,
  p_page_path text,
  p_referrer_host text default null,
  p_product_id uuid default null,
  p_category text default null,
  p_campaign_id uuid default null,
  p_placement_key text default null,
  p_device_type text default 'desktop',
  p_active_seconds integer default null,
  p_scroll_percent integer default null
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_inserted integer := 0;
begin
  if p_event_id is null or p_session_id is null then return false; end if;
  if p_event_name not in (
    'page_view','product_view','outbound_click','affiliate_click',
    'search_used','category_open','engagement','scroll_depth',
    'ad_impression','ad_click','favorite_add','compare_add','lead_submit'
  ) then return false; end if;
  if p_page_path is null or char_length(p_page_path) < 1 or char_length(p_page_path) > 500 then return false; end if;
  if p_referrer_host is not null and char_length(p_referrer_host) > 120 then return false; end if;
  if p_category is not null and char_length(p_category) > 80 then return false; end if;
  if p_placement_key is not null and char_length(p_placement_key) > 80 then return false; end if;
  if p_device_type not in ('mobile','tablet','desktop') then return false; end if;
  if p_active_seconds is not null and p_active_seconds not between 1 and 60 then return false; end if;
  if p_scroll_percent is not null and p_scroll_percent not in (25,50,75,100) then return false; end if;

  -- Basic per-session abuse limit. Not a substitute for paid-traffic verification.
  if (select count(*) from public.analytics_events
      where session_id = p_session_id
        and created_at > now() - interval '24 hours') >= 300 then
    return false;
  end if;

  insert into public.analytics_events (
    event_id, session_id, event_name, page_path, referrer_host,
    product_id, category, campaign_id, placement_key, device_type,
    active_seconds, scroll_percent, is_billable
  ) values (
    p_event_id, p_session_id, p_event_name, p_page_path, p_referrer_host,
    p_product_id, p_category, p_campaign_id, p_placement_key, p_device_type,
    p_active_seconds, p_scroll_percent, false
  ) on conflict (event_id) do nothing;

  get diagnostics v_inserted = row_count;
  return v_inserted = 1;
end;
$$;

revoke all on function public.track_public_event(uuid,uuid,text,text,text,uuid,text,uuid,text,text,integer,integer) from public;
grant execute on function public.track_public_event(uuid,uuid,text,text,text,uuid,text,uuid,text,text,integer,integer) to anon, authenticated;

create or replace function public.get_analytics_overview(p_days integer default 30)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_days integer := greatest(1, least(coalesce(p_days, 30), 90));
  v_result jsonb;
begin
  if not public.is_admin() then raise exception 'not_authorized'; end if;

  select jsonb_build_object(
    'period_days', v_days,
    'page_views', count(*) filter (where event_name = 'page_view'),
    'unique_sessions', count(distinct session_id),
    'product_views', count(*) filter (where event_name = 'product_view'),
    'outbound_clicks', count(*) filter (where event_name in ('outbound_click','affiliate_click')),
    'affiliate_clicks', count(*) filter (where event_name = 'affiliate_click'),
    'ad_impressions', count(*) filter (where event_name = 'ad_impression'),
    'ad_clicks', count(*) filter (where event_name = 'ad_click'),
    'active_minutes', round(coalesce(sum(active_seconds) filter (where event_name = 'engagement'), 0)::numeric / 60, 1),
    'average_active_seconds', coalesce(round(avg(active_seconds) filter (where event_name = 'engagement')), 0),
    'top_pages', coalesce((
      select jsonb_agg(jsonb_build_object('path', q.page_path, 'views', q.total))
      from (select page_path, count(*) as total
            from public.analytics_events
            where created_at >= now() - make_interval(days => v_days) and event_name = 'page_view'
            group by page_path order by total desc limit 8) q
    ), '[]'::jsonb),
    'top_categories', coalesce((
      select jsonb_agg(jsonb_build_object('category', q.category, 'events', q.total))
      from (select category, count(*) as total
            from public.analytics_events
            where created_at >= now() - make_interval(days => v_days) and category is not null
            group by category order by total desc limit 8) q
    ), '[]'::jsonb),
    'daily', coalesce((
      select jsonb_agg(jsonb_build_object('date', q.day, 'views', q.views, 'visitors', q.visitors) order by q.day)
      from (
        select to_char(date_trunc('day', created_at), 'YYYY-MM-DD') as day,
               count(*) filter (where event_name = 'page_view') as views,
               count(distinct session_id) as visitors
        from public.analytics_events
        where created_at >= now() - make_interval(days => v_days)
        group by date_trunc('day', created_at)
      ) q
    ), '[]'::jsonb)
  )
  into v_result
  from public.analytics_events
  where created_at >= now() - make_interval(days => v_days);

  return coalesce(v_result, '{}'::jsonb);
end;
$$;

revoke all on function public.get_analytics_overview(integer) from public;
grant execute on function public.get_analytics_overview(integer) to authenticated;
