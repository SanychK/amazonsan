-- Restrict product image uploads to formats supported by the storefront and background-removal pipeline.
-- Existing stored objects are not modified.
update storage.buckets
set file_size_limit = 20971520,
    allowed_mime_types = array['image/jpeg','image/png','image/webp']
where id = 'product-images';
