-- Existing stories have no recorded submission time. Record it for future stories.
ALTER TABLE public.submissions ADD COLUMN IF NOT EXISTS created_at timestamptz;
ALTER TABLE public.submissions ALTER COLUMN created_at SET DEFAULT now();
