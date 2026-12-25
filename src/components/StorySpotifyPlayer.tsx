"use client";

import { useEffect, useRef, useState } from "react";
import { loadSpotifyApi, type SpotifyController } from "@/lib/spotifyIframeApi";

export default function StorySpotifyPlayer({ trackId }: { trackId: string }) {
  const mount = useRef<HTMLDivElement>(null);
  const [fits, setFits] = useState<boolean | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "unavailable">("loading");

  useEffect(() => {
    const element = mount.current;
    if (!element) return;
    // A narrow split pane can be smaller than the minimum even on a desktop.
    const observer = new ResizeObserver(() => setFits(element.clientWidth >= 280));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const element = mount.current;
    if (!element || !fits) return;

    let disposed = false;
    let player: SpotifyController | undefined;
    let ready = false;
    let started = false;
    const target = document.createElement("div");
    element.append(target);
    setStatus("loading");

    function cleanup() {
      disposed = true;
      window.clearTimeout(timeout);
      player?.destroy();
      player = undefined;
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
        player = controller;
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

  return (
    <div className="@container">
      <div className="relative h-[80px] overflow-hidden rounded-xl bg-surface-raised @min-[420px]:h-[152px]">
        {(fits === false || status !== "ready") && (
          <p role="status" className="absolute inset-0 grid place-items-center text-center text-sm text-muted">
            {fits === false ? "Spotify needs more room." : status === "unavailable" ? "Spotify couldn’t load." : "Loading Spotify…"}
          </p>
        )}
        <div
          ref={mount}
          inert={status !== "ready"}
          className={`absolute inset-0 [&_iframe]:block [&_iframe]:size-full! [&_iframe]:border-0 ${status === "ready" ? "story-song-enter" : "opacity-0"}`}
        />
      </div>
    </div>
  );
}
