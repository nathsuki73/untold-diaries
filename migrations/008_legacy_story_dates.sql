-- Assign synthetic dates only to stories that predate timestamp collection.
UPDATE public.submissions
SET created_at = timestamptz '2026-01-01 00:00:00+08' + random() * interval '334 days'
WHERE created_at IS NULL
  AND id::text IN (SELECT n::text FROM generate_series(7, 39) AS ids(n));
