-- Persist Spotify metadata selected during story submission for browse pages.
ALTER TABLE public.submissions
  ADD COLUMN IF NOT EXISTS track_name text,
  ADD COLUMN IF NOT EXISTS track_artists text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS track_image text;
