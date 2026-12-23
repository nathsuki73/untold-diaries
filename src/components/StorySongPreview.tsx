"use client";

import { useEffect, useRef, useState } from "react";
import { ExternalLink, Music2 } from "lucide-react";

type TrackInfo = {
  name: string;
  artists: string[];
  previewUrl: string | null;
  url: string;
  image: string;
};

export default function StorySongPreview({ trackId }: { trackId: string }) {
  const [track, setTrack] = useState<TrackInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(false);
    setTrack(null);

    fetch(`/api/spotify/preview?id=${encodeURIComponent(trackId)}`)
      .then(async (response) => {
        if (!response.ok) throw new Error("Track lookup failed");
        return (await response.json()) as TrackInfo;
      })
      .then((data) => {
        if (cancelled) return;
        setTrack(data);
        setError(false);
      })
      .catch(() => {
        if (!cancelled) setError(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
      audioRef.current?.pause();
    };
  }, [trackId]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !track?.previewUrl) return;

    let cancelled = false;
    setAutoplayBlocked(false);
    void audio.play().catch(() => {
      if (!cancelled) setAutoplayBlocked(true);
    });

    return () => {
      cancelled = true;
      audio.pause();
    };
  }, [track?.previewUrl]);

  if (loading) {
    return (
      <p role="status" className="text-sm text-muted">
        Loading song preview…
      </p>
    );
  }

  if (error || !track) {
    return (
      <p role="status" className="text-sm text-muted">
        Song details are unavailable.
      </p>
    );
  }

  return (
    <section aria-label="Song preview" className="min-w-0 space-y-3">
      <div className="flex min-w-0 items-center gap-3">
        {track.image ? (
          // Spotify returns artwork URLs from its API.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={track.image}
            alt=""
            width={48}
            height={48}
            className="size-12 shrink-0 rounded-md object-cover"
          />
        ) : (
          <span
            aria-hidden="true"
            className="inline-flex size-12 shrink-0 items-center justify-center rounded-md bg-surface-raised text-muted"
          >
            <Music2 size={18} />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-ink">{track.name}</p>
          <p className="mt-0.5 truncate text-xs text-muted">
            {track.artists.join(", ") || "Spotify track"}
          </p>
        </div>
        <a
          href={track.url}
          target="_blank"
          rel="noreferrer"
          aria-label={`Open ${track.name} in Spotify`}
          className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface-raised hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
        >
          <ExternalLink size={16} aria-hidden="true" />
        </a>
      </div>

      {track.previewUrl ? (
        <div>
          <p className="mb-1.5 text-xs text-muted">30-second preview</p>
          <audio
            ref={audioRef}
            src={track.previewUrl}
            controls
            preload="auto"
            aria-label={`30-second preview of ${track.name}`}
            className="h-10 w-full"
            onPlay={() => setAutoplayBlocked(false)}
            onTimeUpdate={(event) => {
              const audio = event.currentTarget;
              if (audio.currentTime >= 30) audio.pause();
            }}
          />
          {autoplayBlocked && (
            <p role="status" className="mt-1.5 text-xs text-muted">
              Autoplay was blocked. Press play to listen.
            </p>
          )}
        </div>
      ) : (
        <p role="status" className="text-xs text-muted">
          A short preview isn’t available for this song.
        </p>
      )}
    </section>
  );
}
