"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Music2, Pause, Play } from "lucide-react";
import { loadSpotifyApi, type SpotifyController } from "@/lib/spotifyIframeApi";
import type { TrackInfo } from "@/lib/spotify";
import SpotifyTrackSkeleton from "./SpotifyTrackSkeleton";

function CompactControls({ trackId, playing, onToggle }: {
  trackId: string;
  playing: boolean;
  onToggle: () => void;
}) {
  const [track, setTrack] = useState<TrackInfo | null>(null);

  useEffect(() => {
    const request = new AbortController();
    // Reuse the artwork request already cached by StoryAmbience.
    fetch(`/api/spotify/get?id=${encodeURIComponent(trackId)}`, {
      cache: "force-cache",
      signal: request.signal,
    }).then(async (response) => {
      if (!response.ok) return;
      const info = await response.json();
      if (!request.signal.aborted) setTrack(info);
    }).catch(() => { /* The player still works without metadata. */ });
    return () => request.abort();
  }, [trackId]);

  return (
    <div className="story-song-enter flex h-full items-center gap-3 px-3">
      <a
        href={`https://open.spotify.com/track/${encodeURIComponent(trackId)}`}
        target="_blank"
        rel="noopener noreferrer"
        className="flex min-w-0 flex-1 items-center gap-3"
      >
        {track?.image ? (
          <Image src={track.image} width={56} height={56} alt="" unoptimized className="size-14 shrink-0 rounded-md" />
        ) : (
          <Music2 size={24} className="shrink-0 text-muted" aria-hidden="true" />
        )}
        <span className="min-w-0">
          <span className="block truncate text-sm font-bold text-ink">{track?.name || "Spotify track"}</span>
          <span className="mt-1 block truncate text-xs text-muted">Spotify{track?.artists.length ? ` · ${track.artists.join(", ")}` : ""}</span>
        </span>
      </a>
      <button
        type="button"
        aria-label={playing ? "Pause track" : "Play track"}
        className="grid size-11 shrink-0 place-items-center rounded-full bg-ink text-surface"
        onClick={onToggle}
      >
        {playing ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
      </button>
    </div>
  );
}

export default function StorySpotifyPlayer({ trackId, autoPlay = true }: { trackId: string; autoPlay?: boolean }) {
  const mount = useRef<HTMLDivElement>(null);
  const container = useRef<HTMLDivElement>(null);
  const player = useRef<SpotifyController | null>(null);
  const [compact, setCompact] = useState<boolean | null>(null);
  const [playing, setPlaying] = useState(false);
  const [status, setStatus] = useState<"loading" | "ready" | "unavailable">("loading");

  useEffect(() => {
    const element = container.current;
    if (!element) return;
    let pixelRatio = window.devicePixelRatio;
    // Chromium 590532657 can paint a cross-origin frame at the host display
    // scale instead of the emulated scale. A CSS resize alone clips its buttons.
    const observer = new ResizeObserver(([entry]) => {
      const physical = entry.devicePixelContentBoxSize?.[0]?.inlineSize;
      const expected = entry.contentRect.width * window.devicePixelRatio;
      const mismatch = physical != null && Math.abs(physical - expected) > 2;
      setCompact(element.clientWidth < 280 || mismatch);
    });
    // Toggling device emulation can change the density without resizing the card.
    const checkDensity = () => {
      if (window.devicePixelRatio === pixelRatio) return;
      pixelRatio = window.devicePixelRatio;
      observer.unobserve(element);
      observer.observe(element);
    };
    observer.observe(element);
    window.addEventListener("resize", checkDensity);
    return () => {
      window.removeEventListener("resize", checkDensity);
      observer.disconnect();
    };
  }, []);

  const measured = compact !== null;
  useEffect(() => {
    const element = mount.current;
    if (!element || !measured) return;

    let disposed = false;
    let ready = false;
    let started = false;
    const target = document.createElement("div");
    element.append(target);
    setStatus("loading");
    setPlaying(false);

    function cleanup() {
      disposed = true;
      window.clearTimeout(timeout);
      player.current?.destroy();
      player.current = null;
      element?.replaceChildren();
    }

    function unavailable() {
      if (disposed) return;
      cleanup();
      setStatus("unavailable");
    }

    const timeout = window.setTimeout(unavailable, 15000);
    loadSpotifyApi().then((api) => {
      if (disposed) return;
      api.createController(target, {
        width: "100%",
        height: element.clientHeight,
        uri: `spotify:track:${trackId}`,
      }, (controller) => {
        if (disposed) {
          controller.destroy();
          return;
        }
        player.current = controller;
        const iframe = element.querySelector("iframe") ?? controller.iframeElement;
        if (iframe) {
          iframe.title = "Spotify player";
          iframe.loading = "eager";
          iframe.allow = "autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture";
        }

        controller.addListener("playback_started", () => {
          if (disposed) return;
          started = true;
          setPlaying(true);
        });
        controller.addListener("playback_update", ({ data }) => {
          if (!disposed && typeof data?.isPaused === "boolean") setPlaying(!data.isPaused);
        });
        controller.addListener("ready", () => {
          if (disposed || ready) return;
          ready = true;
          window.clearTimeout(timeout);
          setStatus("ready");
          // Only request autoplay once. Never race the initial iframe load or
          // restart a track that the listener has already paused.
          if (autoPlay && !started) controller.play();
        });
      });
    }).catch(unavailable);

    return cleanup;
  }, [trackId, measured, autoPlay]);

  return (
    <div ref={container} className="@container">
      <div className={`relative h-[80px] overflow-hidden rounded-xl bg-surface-raised ${compact ? "" : "@min-[420px]:h-[152px]"}`}>
        {status === "loading" && <SpotifyTrackSkeleton variant="player" expanded={!compact} />}
        {status === "unavailable" && (
          <p role="status" className="absolute inset-0 grid place-items-center text-center text-sm text-muted">
            Spotify couldn’t load.
          </p>
        )}
        <div
          ref={mount}
          inert={compact || status !== "ready"}
          className={`absolute inset-0 min-w-[280px] [&_iframe]:block [&_iframe]:size-full! [&_iframe]:border-0 ${compact || status !== "ready" ? "pointer-events-none opacity-0" : "story-song-enter"}`}
        />
        {compact && status === "ready" && (
          <CompactControls
            key={trackId}
            trackId={trackId}
            playing={playing}
            onToggle={() => playing ? player.current?.pause() : player.current?.play()}
          />
        )}
      </div>
    </div>
  );
}
