import QRCode from "qrcode";
import { fallbackPalette, loadArtwork, sampleCover } from "@/lib/coverPalette";
import type { TrackMetadata } from "@/lib/tracks";

export const STORY_IMAGE_FORMATS = {
  vertical: { label: "Vertical", ratio: "9:16", width: 1080, height: 1920 },
  square: { label: "Square", ratio: "1:1", width: 1080, height: 1080 },
} as const;

export type StoryImageFormat = keyof typeof STORY_IMAGE_FORMATS;

type StoryTemplateInput = {
  format: StoryImageFormat;
  recipient: string;
  message: string;
  sender?: string | null;
  createdAt?: string | null;
  metadata?: TrackMetadata;
  destinationUrl: string;
};

const serif = 'Georgia, "Times New Roman", serif';
const sans = 'system-ui, "Segoe UI", sans-serif';

function wrapText(ctx: CanvasRenderingContext2D, text: string, width: number) {
  return text.split(/\r?\n/).flatMap((paragraph) => {
    const lines: string[] = [];
    let current = "";
    for (const word of paragraph.trim().split(/\s+/)) {
      const candidate = current ? current + " " + word : word;
      if (ctx.measureText(candidate).width <= width) {
        current = candidate;
        continue;
      }
      if (current) lines.push(current);
      current = "";
      for (const char of word) {
        if (current && ctx.measureText(current + char).width > width) {
          lines.push(current);
          current = "";
        }
        current += char;
      }
    }
    return [...lines, current];
  });
}

function drawExcerpt(
  ctx: CanvasRenderingContext2D,
  message: string,
  x: number,
  y: number,
  width: number,
  height: number,
) {
  const length = message.trim().length;
  const maxSize = length < 65 ? 94 : length < 150 ? 78 : length < 300 ? 62 : 50;
  for (let size = maxSize; size >= 32; size -= 2) {
    ctx.font = (size >= 60 ? "bold " : "") + size + "px " + serif;
    const spacing = Math.ceil(size * 1.22);
    const lines = wrapText(ctx, message.trim(), width);
    const limit = Math.floor(height / spacing);
    if (lines.length > limit && size !== 32) continue;
    const shown = lines.slice(0, limit);
    if (lines.length > limit) {
      const last = Array.from(shown[limit - 1].trimEnd());
      while (last.length && ctx.measureText(last.join("") + "…").width > width) last.pop();
      shown[limit - 1] = last.join("") + "…";
    }
    shown.forEach((text, index) => ctx.fillText(text, x, y + index * spacing));
    break;
  }
}

const qrWidth = 270;

function drawQr(
  ctx: CanvasRenderingContext2D, url: string, x: number, y: number,
  tone: string, logo: HTMLImageElement | null,
) {
  const { modules } = QRCode.create(url, { errorCorrectionLevel: "H" });
  const n = modules.size;
  // Four clear modules on each side isolate the code from artwork and grain.
  const unit = Math.floor(qrWidth / (n + 8));
  const inset = Math.floor((qrWidth - n * unit) / 2);
  const paper = `hsl(${tone} 88%)`;
  const ink = `hsl(${tone} 10%)`;
  const rounded = (left: number, top: number, side: number, radius: number, color: string) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(left, top, side, side, radius);
    ctx.fill();
  };

  ctx.save();
  ctx.translate(x + inset, y + inset);
  rounded(-inset, -inset, qrWidth, 22, paper);
  const last = n - 7;
  for (let row = 0; row < n; row++) {
    for (let col = 0; col < n; col++) {
      if (!modules.get(row, col)) continue;
      if ((row < 7 && (col < 7 || col >= last)) || (col < 7 && row >= last)) continue;
      const radius = modules.isReserved(row, col) ? 0 : unit * 0.36;
      rounded(col * unit, row * unit, unit, radius, ink);
    }
  }
  for (const [col, row] of [[0, 0], [last, 0], [0, last]]) {
    for (let i = 0; i < 3; i++) {
      rounded((col + i) * unit, (row + i) * unit, (7 - 2 * i) * unit,
        (1.8 - 0.4 * i) * unit, i === 1 ? paper : ink);
    }
  }
  // Larger QR versions can have an alignment marker at the center.
  const center = Math.floor(n / 2);
  if (logo && !modules.isReserved(center, center)) {
    const side = 7 * unit;
    const start = (center - 3) * unit;
    rounded(start - unit, start - unit, side + 2 * unit, 2 * unit, paper);
    rounded(start, start, side, 1.6 * unit, ink);
    ctx.drawImage(logo, start + unit, start + unit, side - 2 * unit, side - 2 * unit);
  }
  ctx.restore();
}

function dateParts(value?: string | null) {
  if (!value) return { date: "", time: "" };
  const date = new Date(value);
  if (Number.isNaN(date.valueOf())) return { date: "", time: "" };
  return {
    date: new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" }).format(date).toUpperCase(),
    time: new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", hour12: true }).format(date).replace(/\s/g, "").toUpperCase(),
  };
}

function drawCover(ctx: CanvasRenderingContext2D, image: HTMLImageElement, width: number, height: number) {
  const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
  const w = image.naturalWidth * scale;
  const h = image.naturalHeight * scale;
  ctx.drawImage(image, (width - w) / 2, (height - h) / 2, w, h);
}

export async function generateStoryTemplate(input: StoryTemplateInput): Promise<Blob> {
  const { width, height } = STORY_IMAGE_FORMATS[input.format];
  const vertical = input.format === "vertical";
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");

  const [cover, letter, grain, logo] = await Promise.all([
    input.metadata?.trackImage ? loadArtwork(input.metadata.trackImage).catch(() => null) : null,
    loadArtwork("/kit/hero-letter.webp").catch(() => null),
    loadArtwork("/kit/paper-grain.svg").catch(() => null),
    loadArtwork("/kit/mark-31-dark.svg").catch(() => null),
  ]);
  const artwork = cover || letter;
  let palette = fallbackPalette(input.destinationUrl);
  if (cover) {
    try { palette = sampleCover(cover) ?? palette; } catch { /* Retain the fallback palette. */ }
  }

  ctx.fillStyle = `hsl(${palette.primary} 19%)`;
  ctx.fillRect(0, 0, width, height);
  if (artwork) drawCover(ctx, artwork, width, height);

  // The cover stays visible across the canvas, with deeper color under the text.
  const wash = ctx.createLinearGradient(0, 0, width * 0.72, height);
  wash.addColorStop(0, `hsl(${palette.secondary} 16% / .77)`);
  wash.addColorStop(0.38, `hsl(${palette.primary} 18% / .88)`);
  wash.addColorStop(1, `hsl(${palette.secondary} 12% / .95)`);
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, width, height);
  if (grain) {
    const texture = ctx.createPattern(grain, "repeat");
    if (texture) {
      ctx.save();
      ctx.globalAlpha = 0.28;
      ctx.globalCompositeOperation = "soft-light";
      ctx.fillStyle = texture;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }
  }

  const x = vertical ? 118 : 82;
  const right = width - (vertical ? 166 : 82);
  const contentWidth = right - x;
  const titleY = vertical ? 413 : 166;
  const messageY = titleY + (input.recipient.trim() ? 110 : 0);
  const bottom = vertical ? 1660 : 978;
  const footerTop = bottom - qrWidth - 50;
  const ink = "#faf7f2";
  const softInk = "#e7e1ea";

  ctx.font = "600 24px " + sans;
  ctx.fillStyle = ink;
  ctx.textAlign = "right";
  const { date, time } = dateParts(input.createdAt);
  if (time) ctx.fillText(time, right, vertical ? 96 : 85);
  ctx.textAlign = "left";

  ctx.fillStyle = softInk;
  ctx.font = `600 ${vertical ? 45 : 40}px ${sans}`;
  if (input.recipient.trim()) ctx.fillText(input.recipient.trim(), x, titleY, contentWidth);
  ctx.fillStyle = ink;
  drawExcerpt(ctx, input.message, x, messageY, contentWidth, footerTop - messageY - 54);

  ctx.fillStyle = "rgba(255,255,255,.42)";
  ctx.fillRect(x, footerTop - 42, contentWidth, 2);
  drawQr(ctx, input.destinationUrl, right - qrWidth, footerTop + 4, palette.primary, logo);

  const textWidth = contentWidth - qrWidth - 30;
  ctx.fillStyle = ink;
  ctx.font = "600 32px " + sans;
  ctx.fillText("— From " + (input.sender?.trim() || "anonymous"), x, footerTop + 56, textWidth);
  if (input.metadata?.trackName) {
    const artists = input.metadata.trackArtists?.join(", ");
    ctx.fillStyle = softInk;
    ctx.font = "26px " + sans;
    ctx.fillText("♪  " + input.metadata.trackName + (artists ? " · " + artists : ""), x, footerTop + 106, textWidth);
  }
  if (date) {
    ctx.fillStyle = softInk;
    ctx.font = "600 24px " + sans;
    ctx.fillText(date, x, bottom + 6, textWidth);
  }

  ctx.fillStyle = ink;
  ctx.font = "600 24px " + sans;
  const brand = "Untold Diaries";
  const brandWidth = ctx.measureText(brand).width;
  if (logo) ctx.drawImage(logo, right - brandWidth - 42, bottom - 20, 31, 31);
  ctx.textAlign = "right";
  ctx.fillText(brand, right, bottom + 6);
  ctx.textAlign = "left";

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("PNG export failed")), "image/png");
  });
}
