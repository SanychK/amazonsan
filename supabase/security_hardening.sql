-- AMAZONSAN: harden public-schema table privileges.
-- Run in Supabase SQL Editor as the postgres role.
-- RLS remains responsible for row-level access; these revokes remove
-- schema-changing/table-wide privileges that bypass row-level policies.

REVOKE TRUNCATE, REFERENCES, TRIGGER, MAINTAIN
ON ALL TABLES IN SCHEMA public
FROM anon, authenticated;

-- Keep future tables created by postgres from receiving these privileges.
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
REVOKE TRUNCATE, REFERENCES, TRIGGER, MAINTAIN
ON TABLES
FROM anon, authenticated;
