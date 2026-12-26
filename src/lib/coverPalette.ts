type RGB = [number, number, number];

export type CoverPalette = { primary: string; secondary: string };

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

export function fallbackPalette(seed: string): CoverPalette {
  let hue = 0;
  for (const character of seed) {
    hue = (hue * 31 + character.charCodeAt(0)) % 360;
  }
  return { primary: `${hue} 42%`, secondary: `${hue + 24} 38%` };
}

export function sampleCover(image: HTMLImageElement): CoverPalette | null {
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


export async function loadArtwork(url: string) {
  const image = new Image();
  image.crossOrigin = "anonymous";
  image.src = url;
  await image.decode();
  return image;
}
