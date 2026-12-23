"use client";

import { useEffect, useRef, useState } from "react";
import { ExternalLink, Music2, Pause, Play } from "lucide-react";

type TrackInfo = {
  name: string;
  artists: string[];
  previewUrl: string | null;
  url: string;
  image: string;
};

function formatTime(value: number) {
  const seconds = Math.max(0, Math.floor(value));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

function SpotifyMark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5">
      <circle cx="12" cy="12" r="11" fill="currentColor" />
      <path
        d="M6.2 9.1c3.9-1.2 8.8-.8 11.8 1.1M7.1 12.1c3.2-.9 7.1-.6 9.6.9m-8.7 1.9c2.5-.6 5.5-.4 7.3.7"
        fill="none"
        stroke="#075b96"
        strokeLinecap="round"
        strokeWidth="1.35"
      />
    </svg>
  );
}

export default function StorySongPreview({ trackId }: { trackId: string }) {
  const [track, setTrack] = useState<TrackInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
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

  const togglePlayback = async () => {
    const audio = audioRef.current;
    if (!audio) return;

    if (audio.paused) {
      try {
        await audio.play();
        setAutoplayBlocked(false);
      } catch {
        setAutoplayBlocked(true);
      }
      return;
    }

    audio.pause();
  };

  const seek = (value: string) => {
    const nextTime = Number(value);
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(nextTime)) return;
    audio.currentTime = nextTime;
    setCurrentTime(nextTime);
  };

  if (loading) {
    return (
      <div
        role="status"
        className="flex min-h-64 items-center justify-center rounded-2xl bg-[#075b96] p-6 text-sm text-white/75"
      >
        Loading song preview…
      </div>
    );
  }

  if (error || !track) {
    return (
      <div
        role="status"
        className="flex min-h-64 items-center justify-center rounded-2xl bg-[#075b96] p-6 text-sm text-white/75"
      >
        Song details are unavailable.
      </div>
    );
  }

  const hasPreview = Boolean(track.previewUrl);
  const remaining = Math.max(0, duration - currentTime);
  const progressPercent = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <section
      aria-label="Song preview"
      className="overflow-hidden rounded-2xl bg-[#075b96] p-5 text-white sm:p-6"
    >
      <div className="flex justify-end">
        <a
          href={track.url}
          target="_blank"
          rel="noreferrer"
          aria-label={`Open ${track.name} on Spotify`}
          title="Open on Spotify"
          className="inline-flex size-10 items-center justify-center rounded-full text-[#075b96] transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#075b96]"
        >
          <SpotifyMark />
        </a>
      </div>

      {track.image ? (
        // Spotify returns album art from its API.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={track.image}
          alt={`Album art for ${track.name}`}
          width={160}
          height={160}
          className="mx-auto -mt-1 size-36 rounded-xl object-cover sm:size-40"
        />
      ) : (
        <div
          aria-hidden="true"
          className="mx-auto -mt-1 flex size-36 items-center justify-center rounded-xl bg-white/10 text-white/80 sm:size-40"
        >
          <Music2 size={36} strokeWidth={1.5} />
        </div>
      )}

      <div className="mt-4 min-w-0">
        <h2 className="truncate text-xl font-semibold tracking-[-0.02em] sm:text-2xl">
          {track.name}
        </h2>
        <p className="mt-0.5 truncate text-sm text-white/75 sm:text-base">
          {track.artists.join(", ") || "Spotify track"}
        </p>
      </div>

      <a
        href={track.url}
        target="_blank"
        rel="noreferrer"
        className="mt-3 inline-flex min-h-9 items-center gap-2 rounded-lg text-sm font-medium text-white/90 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
      >
        <ExternalLink size={16} aria-hidden="true" />
        Open in Spotify
      </a>

      {hasPreview ? (
        <div className="mt-3">
          <audio
            ref={audioRef}
            src={track.previewUrl ?? undefined}
            preload="auto"
            tabIndex={-1}
            aria-hidden="true"
            onLoadedMetadata={(event) => {
              setDuration(Math.min(event.currentTarget.duration, 30));
            }}
            onDurationChange={(event) => {
              setDuration(Math.min(event.currentTarget.duration, 30));
            }}
            onTimeUpdate={(event) => {
              const audio = event.currentTarget;
              const nextTime = Math.min(audio.currentTime, 30);
              setCurrentTime(nextTime);
              if (audio.currentTime >= 30) audio.pause();
            }}
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            onEnded={() => {
              setIsPlaying(false);
              setCurrentTime(duration);
            }}
          />

          <div className="flex items-center gap-3">
            <input
              type="range"
              min="0"
              max={duration || 30}
              step="0.1"
              value={Math.min(currentTime, duration || 30)}
              aria-label={`Seek through preview of ${track.name}`}
              onChange={(event) => seek(event.currentTarget.value)}
              className="h-1 min-w-0 flex-1 cursor-pointer appearance-none rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 [&::-webkit-slider-runnable-track]:h-1 [&::-webkit-slider-runnable-track]:rounded-full [&::-webkit-slider-runnable-track]:bg-transparent [&::-moz-range-track]:h-1 [&::-moz-range-track]:rounded-full [&::-moz-range-track]:bg-transparent [&::-webkit-slider-thumb]:-mt-1 [&::-webkit-slider-thumb]:size-3 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-white [&::-moz-range-thumb]:size-3 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-white"
              style={{
                background: `linear-gradient(to right, white 0%, white ${progressPercent}%, rgb(255 255 255 / 0.3) ${progressPercent}%, rgb(255 255 255 / 0.3) 100%)`,
              }}
            />
            <span
              aria-label={`${formatTime(remaining)} remaining`}
              className="w-8 shrink-0 text-right text-xs font-semibold tabular-nums text-white/90"
            >
              −{formatTime(remaining)}
            </span>
            <button
              type="button"
              onClick={() => void togglePlayback()}
              aria-label={isPlaying ? `Pause ${track.name} preview` : `Play ${track.name} preview`}
              className="inline-flex size-12 shrink-0 items-center justify-center rounded-full bg-white text-[#075b96] transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#075b96] active:scale-95"
            >
              {isPlaying ? (
                <Pause size={21} fill="currentColor" aria-hidden="true" />
              ) : (
                <Play size={21} fill="currentColor" aria-hidden="true" className="ml-0.5" />
              )}
            </button>
          </div>
          {autoplayBlocked && (
            <span role="status" className="sr-only">
              Autoplay was blocked. Press play to listen.
            </span>
          )}
        </div>
      ) : (
        <p role="status" className="mt-3 text-xs text-white/75">
          A short preview isn’t available for this song.
        </p>
      )}
    </section>
  );
}
