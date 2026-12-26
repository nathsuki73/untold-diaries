"use client";

import { useEffect, useState, type CSSProperties } from "react";

import { fallbackPalette, loadArtwork, sampleCover, type CoverPalette } from "@/lib/coverPalette";

async function loadCover(url: string) {
  const image = await loadArtwork(url);
  return sampleCover(image);
}

type StoryAmbienceProps = {
  trackId?: string | null;
  artworkUrl?: string | null;
  seed: string | number;
  active?: boolean;
};

type Cover = { url: string; palette: CoverPalette };

export default function StoryAmbience({ trackId, artworkUrl, seed, active = true }: StoryAmbienceProps) {
  const [result, setResult] = useState<{ key: string; cover: Cover | null } | null>(null);
  const key = artworkUrl || trackId || String(seed);

  useEffect(() => {
    if (!active || (!artworkUrl && !trackId) || result?.key === key) return;
    const request = new AbortController();

    async function load(): Promise<Cover | null> {
      let url = artworkUrl;
      try {
        if (!url && trackId) {
          const response = await fetch(`/api/spotify/get?id=${encodeURIComponent(trackId)}`, {
            cache: "force-cache",
            signal: request.signal,
          });
          if (!response.ok) return null;
          const track = await response.json();
          url = track.image;
        }
        if (!url || typeof url !== "string" || request.signal.aborted) return null;
        const palette = await loadCover(url);
        return palette ? { url, palette } : null;
      } catch {
        return null;
      }
    }

    void load().then((cover) => {
      if (!request.signal.aborted) setResult({ key, cover });
    });
    return () => request.abort();
  }, [active, artworkUrl, trackId, key, result?.key]);

  const current = result?.key === key ? result.cover : undefined;
  const loading = current === undefined && (artworkUrl || trackId);
  const palette = current?.palette ?? fallbackPalette(String(trackId || seed));
  const style = {
    "--cover-primary": palette.primary,
    "--cover-secondary": palette.secondary,
  } as CSSProperties;

  return (
    <div
      className="story-ambience"
      data-active={active}
      data-artwork={current ? "ready" : loading ? "loading" : "fallback"}
      style={style}
      aria-hidden="true"
    >
      {current && (
        <div
          key={current.url}
          className="story-ambience__cover"
          style={{ backgroundImage: `url(${JSON.stringify(current.url)})` }}
        />
      )}
    </div>
  );
}
