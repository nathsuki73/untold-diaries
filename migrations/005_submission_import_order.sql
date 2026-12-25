-- Preserve source order for imports that have no original timestamps.
ALTER TABLE public.submissions
  ADD COLUMN IF NOT EXISTS import_position integer CHECK (import_position > 0);

CREATE INDEX IF NOT EXISTS idx_submissions_browse_order
  ON public.submissions (import_position ASC NULLS FIRST, id DESC);

NOTIFY pgrst, 'reload schema';
