import QRCode from "qrcode";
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
  metadata?: TrackMetadata;
  destinationUrl: string;
};

const serif = 'Georgia, "Times New Roman", serif';
const sans = 'system-ui, "Segoe UI", sans-serif';
const ink = "#1b1c1a";
const muted = "#5d5f5a";
const accent = "#6248bd";
const line = "#e3e3de";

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

export async function generateStoryTemplate(input: StoryTemplateInput): Promise<Blob> {
  const { width, height } = STORY_IMAGE_FORMATS[input.format];
  const vertical = input.format === "vertical";
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");

  const paper = vertical
    ? { x: 94, y: 222, width: 828, height: 1350 }
    : { x: 48, y: 48, width: 984, height: 984 };
  const x = paper.x + 58;
  const innerWidth = paper.width - 116;
  const footer = paper.y + paper.height - 252;
  const signature = footer - 94;
  const messageY = paper.y + 238;

  ctx.fillStyle = vertical ? "#e9e3f7" : "#f1edfb";
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(paper.x, paper.y, paper.width, paper.height);
  ctx.fillStyle = accent;
  ctx.fillRect(paper.x, paper.y, paper.width, 8);
  ctx.font = "600 29px " + sans;
  ctx.fillText("Untold Diaries", x, paper.y + 71);
  ctx.fillStyle = ink;
  ctx.font = "italic 64px " + serif;
  ctx.fillText("To " + (input.recipient.trim() || "someone"), x, paper.y + 161, innerWidth);
  ctx.fillStyle = line;
  ctx.fillRect(x, paper.y + 185, innerWidth, 2);

  ctx.fillStyle = ink;
  drawExcerpt(ctx, input.message, x, messageY, innerWidth, signature - messageY - 18);
  ctx.fillStyle = muted;
  ctx.font = "italic 34px " + serif;
  ctx.fillText("From " + (input.sender?.trim() || "anonymous"), x, signature, innerWidth);

  if (input.metadata?.trackName) {
    const artists = input.metadata.trackArtists?.join(", ");
    ctx.font = "26px " + sans;
    ctx.fillText("♪  " + input.metadata.trackName + (artists ? " · " + artists : ""), x, signature + 44, innerWidth);
  }

  ctx.fillStyle = line;
  ctx.fillRect(x, footer - 8, innerWidth, 2);
  drawQr(ctx, input.destinationUrl, x - 10, footer + 12);
  ctx.fillStyle = accent;
  ctx.font = "600 27px " + sans;
  ctx.fillText("Scan to read the story", x + 210, footer + 103, innerWidth - 210);
  ctx.fillStyle = muted;
  ctx.font = "24px " + sans;
  ctx.fillText(new URL(input.destinationUrl).hostname, x + 210, footer + 143, innerWidth - 210);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("PNG export failed")), "image/png");
  });
}
