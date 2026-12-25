"use client";

import { useEffect, useState, type CSSProperties } from "react";

type RGB = [number, number, number];

type CoverPalette = { primary: string; secondary: string };

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function rgbToHsl([red, green, blue]: RGB): [number, number, number] {
  const r = red / 255;
  const g = green / 255;
  const b = blue / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  const lightness = (max + min) / 2;

  let hue = 0;
  let saturation = 0;

  if (delta !== 0) {
    saturation = delta / (1 - Math.abs(2 * lightness - 1));
    switch (max) {
      case r:
        hue = ((g - b) / delta) % 6;
        break;
      case g:
        hue = (b - r) / delta + 2;
        break;
      default:
        hue = (r - g) / delta + 4;
    }
    hue *= 60;
    if (hue < 0) hue += 360;
  }

  return [hue, saturation, lightness];
}

function fallbackPalette(seed: string): CoverPalette {
  let hue = 0;
  for (const character of seed) {
    hue = (hue * 31 + character.charCodeAt(0)) % 360;
  }
  return { primary: `${hue} 42%`, secondary: `${hue + 24} 38%` };
}

function sampleCover(image: HTMLImageElement): CoverPalette | null {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 32;
  const context = canvas.getContext("2d");
  if (!context) return null;

  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
  const buckets = Array.from({ length: 24 }, (_, index) => ({
    hue: index * 15 + 7.5,
    saturation: 0,
    weight: 0,
  }));

  for (let i = 0; i < data.length; i += 4) {
    const [hue, saturation, lightness] = rgbToHsl([data[i], data[i + 1], data[i + 2]]);
    if (data[i + 3] < 128 || saturation < 0.12 || lightness < 0.08 || lightness > 0.92) continue;

    const bucket = buckets[Math.floor(hue / 15) % buckets.length];
    const weight = saturation * (1 - Math.abs(lightness - 0.5));
    bucket.weight += weight;
    bucket.saturation += saturation * weight;
  }

  const ranked = buckets.sort((a, b) => b.weight - a.weight);
  const primary = ranked[0];
  if (!primary.weight) return { primary: "218 10%", secondary: "235 12%" };

  // Keep a second distinct color when it accounts for enough of the sleeve.
  const secondary = ranked.find((bucket) => {
    const distance = Math.abs(bucket.hue - primary.hue);
    return Math.min(distance, 360 - distance) >= 45 && bucket.weight >= primary.weight * 0.18;
  });
  const tone = (bucket: typeof primary) =>
    `${bucket.hue} ${clamp(bucket.saturation / bucket.weight * 110, 32, 80)}%`;
  return {
    primary: tone(primary),
    secondary: secondary ? tone(secondary) : `${primary.hue + 18} 38%`,
  };
}

async function loadCover(url: string) {
  const image = new Image();
  image.crossOrigin = "anonymous";
  image.src = url;
  await image.decode();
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
