"use client";

import { useEffect, useRef, useState } from "react";
import { loadSpotifyApi, type SpotifyController } from "@/lib/spotifyIframeApi";

const PLAYER_HEIGHT = 152;

export default function StorySpotifyPlayer({ trackId }: { trackId: string }) {
  const mount = useRef<HTMLDivElement>(null);
  const player = useRef<SpotifyController | null>(null);
  const [fits, setFits] = useState<boolean | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "unavailable">("loading");

  useEffect(() => {
    const element = mount.current;
    if (!element) return;
    // A narrow split pane can be smaller than the minimum even on a desktop.
    const observer = new ResizeObserver(([entry]) => setFits(entry.contentRect.width >= 280));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const element = mount.current;
    if (!element || !fits) return;

    let disposed = false;
    let ready = false;
    let started = false;
    const target = document.createElement("div");
    element.append(target);
    setStatus("loading");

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
        width: element.clientWidth,
        height: PLAYER_HEIGHT,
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

        controller.addListener("playback_started", () => { started = true; });
        controller.addListener("ready", () => {
          if (disposed || ready) return;
          ready = true;
          window.clearTimeout(timeout);
          setStatus("ready");
          // Only request autoplay once. Never race the initial iframe load or
          // restart a track that the listener has already paused.
          if (!started) controller.play();
        });
      });
    }).catch(unavailable);

    return cleanup;
  }, [trackId, fits]);

  function retryAudio() {
    // A progress event can't tell us whether the device produced sound.
    // Keep both commands inside this explicit user gesture.
    player.current?.pause();
    player.current?.play();
  }

  return (
    <div>
      <div aria-hidden={fits === false} className="relative overflow-hidden rounded-xl bg-surface-raised" style={{ height: fits === false ? 0 : PLAYER_HEIGHT }}>
        {status === "loading" && (
          <p role="status" className="absolute inset-0 grid place-items-center text-sm text-muted">Loading Spotify…</p>
        )}
        {status === "unavailable" && (
          <p role="status" className="absolute inset-0 grid place-items-center text-sm text-muted">Spotify couldn’t load.</p>
        )}
        <div
          ref={mount}
          inert={status !== "ready"}
          className={`size-full [&_iframe]:block [&_iframe]:size-full! [&_iframe]:border-0 ${status === "ready" ? "story-song-enter" : "opacity-0"}`}
        />
      </div>
      <div className="flex items-center justify-between gap-2 text-xs text-muted">
        {fits && status === "ready" && (
          <button type="button" onClick={retryAudio} className="story-song-enter min-h-11 hover:text-ink">
            No sound? <span className="underline underline-offset-2">Retry audio</span>
          </button>
        )}
        <a
          className="story-song-enter ml-auto inline-flex min-h-11 items-center hover:text-ink hover:underline"
          href={`https://open.spotify.com/track/${encodeURIComponent(trackId)}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          Open in Spotify
        </a>
      </div>
    </div>
  );
}
