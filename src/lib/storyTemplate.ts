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
  for (const size of [52, 46, 40, 36, 32]) {
    ctx.font = size + "px " + serif;
    const spacing = Math.ceil(size * 1.32);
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

function drawQr(ctx: CanvasRenderingContext2D, url: string, x: number, y: number) {
  const { modules } = QRCode.create(url, { errorCorrectionLevel: "M" });
  const quietZone = 4;
  const scale = Math.floor(204 / (modules.size + quietZone * 2));
  const size = (modules.size + quietZone * 2) * scale;
  const inset = Math.floor((204 - size) / 2);

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(x, y, 204, 204);
  ctx.fillStyle = "#12151f";
  for (let row = 0; row < modules.size; row++) {
    for (let col = 0; col < modules.size; col++) {
      if (modules.get(row, col)) {
        ctx.fillRect(x + inset + (col + quietZone) * scale, y + inset + (row + quietZone) * scale, scale, scale);
      }
    }
  }
}

function dateLabel(value?: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.valueOf())) return "";
  const day = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" }).format(date);
  const time = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", hour12: true }).format(date);
  return day.toUpperCase() + " AT " + time.replace(/\s/g, "").toUpperCase();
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
  const messageY = titleY + (input.recipient.trim() ? 116 : 0);
  const bottom = vertical ? 1660 : 978;
  const footerTop = bottom - 240;
  const ink = "#faf7f2";
  const softInk = "#e7e1ea";

  ctx.fillStyle = ink;
  ctx.font = `700 ${vertical ? 81 : 70}px ${serif}`;
  if (input.recipient.trim()) ctx.fillText(input.recipient.trim(), x, titleY, contentWidth);
  drawExcerpt(ctx, input.message, x, messageY, contentWidth, footerTop - messageY - 54);

  ctx.fillStyle = "rgba(255,255,255,.42)";
  ctx.fillRect(x, footerTop - 42, contentWidth, 2);
  drawQr(ctx, input.destinationUrl, right - 204, footerTop + 4);

  const textWidth = contentWidth - 230;
  ctx.fillStyle = ink;
  ctx.font = "600 32px " + sans;
  ctx.fillText("— From " + (input.sender?.trim() || "anonymous"), x, footerTop + 56, textWidth);
  if (input.metadata?.trackName) {
    const artists = input.metadata.trackArtists?.join(", ");
    ctx.fillStyle = softInk;
    ctx.font = "26px " + sans;
    ctx.fillText("♪  " + input.metadata.trackName + (artists ? " · " + artists : ""), x, footerTop + 106, textWidth);
  }
  const date = dateLabel(input.createdAt);
  if (date) {
    ctx.fillStyle = softInk;
    ctx.font = "600 24px " + sans;
    ctx.fillText(date, x, bottom + 6, textWidth);
  }

  ctx.fillStyle = ink;
  ctx.font = "600 24px " + sans;
  const brand = "Untol Stories";
  const brandWidth = ctx.measureText(brand).width;
  if (logo) ctx.drawImage(logo, right - brandWidth - 40, bottom - 20, 27, 27);
  ctx.textAlign = "right";
  ctx.fillText(brand, right, bottom + 6);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("PNG export failed")), "image/png");
  });
}
