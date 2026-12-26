-- AMAZONSAN: least-privilege grants for the public schema.
-- Run in Supabase SQL Editor as the postgres role.
-- Row-level security remains enabled and continues to decide which rows
-- each visitor or administrator may access.

-- Remove broad default API-role grants from current public objects.
REVOKE ALL PRIVILEGES ON ALL TABLES IN SCHEMA public FROM anon, authenticated;
REVOKE ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated;
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA public FROM anon, authenticated;

-- New objects created by postgres must receive explicit grants.
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL ON TABLES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL ON SEQUENCES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE EXECUTE ON FUNCTIONS FROM anon, authenticated;

-- Public catalog: visitors can read; signed-in administrators are further
-- restricted by the existing RLS policies for write operations.
GRANT SELECT ON public.products TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.products TO authenticated;

-- Profiles are readable only by signed-in users subject to the existing
-- owner/admin RLS policy. Profile creation is handled by a SECURITY DEFINER
-- auth.users trigger.
GRANT SELECT ON public.profiles TO authenticated;

-- Favorites belong to signed-in users only.
GRANT SELECT, DELETE ON public.favorites TO authenticated;
GRANT INSERT (user_id, product_id) ON public.favorites TO authenticated;

-- Visitors may submit inquiries, but cannot read, update, or delete them.
-- Remove any legacy table-wide and column-level INSERT grants first.
REVOKE INSERT ON TABLE public.product_inquiries FROM PUBLIC, anon, authenticated;
REVOKE INSERT (
  id, created_at, email_notification_sent_at, email_notification_error
) ON TABLE public.product_inquiries FROM PUBLIC, anon, authenticated;
-- Column-level INSERT prevents spoofing IDs, timestamps, or email status.
GRANT INSERT (
  product_id, product_title, price_uah, customer_name,
  customer_contact, message, status
) ON public.product_inquiries TO anon, authenticated;
GRANT SELECT, DELETE ON public.product_inquiries TO authenticated;
GRANT UPDATE (status) ON public.product_inquiries TO authenticated;

-- Public can read reviews; signed-in users can submit them; admins are
-- restricted by RLS to approving or deleting reviews.
GRANT SELECT ON public.product_reviews TO anon, authenticated;
GRANT INSERT, DELETE ON public.product_reviews TO authenticated;
GRANT UPDATE (is_approved) ON public.product_reviews TO authenticated;

-- Price-tracking subscriptions are private to signed-in users.
GRANT SELECT, DELETE ON public.product_alerts TO authenticated;
GRANT INSERT (
  product_id, user_id, email, alert_type, target_price_uah, is_active
) ON public.product_alerts TO authenticated;

-- Users can read their own price notifications and change only is_read.
GRANT SELECT ON public.product_price_notifications TO authenticated;
GRANT UPDATE (is_read) ON public.product_price_notifications TO authenticated;

-- Stock history is read-only to administrators; its trigger writes as owner.
GRANT SELECT ON public.product_stock_movements TO authenticated;

-- Public site settings and campaign data are readable; writes remain admin-only
-- through the existing RLS policies.
GRANT SELECT ON public.site_settings TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.site_settings TO authenticated;
GRANT SELECT ON public.promo_campaigns TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.promo_campaigns TO authenticated;

-- AI Studio project data is administrator-only through RLS.
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ai_studio_projects TO authenticated;

-- Remove table-wide privileges that are never needed by browser clients.
REVOKE TRUNCATE, REFERENCES, TRIGGER, MAINTAIN
ON ALL TABLES IN SCHEMA public
FROM anon, authenticated;
