"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Check, Copy, Download, RectangleVertical, Square, X } from "lucide-react";
import { getStoryUrl } from "@/lib/siteUrl";
import { generateStoryTemplate, STORY_IMAGE_FORMATS, type StoryImageFormat } from "@/lib/storyTemplate";
import type { TrackMetadata } from "@/lib/tracks";

type StoryShareModalProps = {
  open: boolean;
  onClose: () => void;
  storyId: number;
  recipient: string;
  message: string;
  sender?: string | null;
  createdAt?: string | null;
  metadata?: TrackMetadata;
};

export default function StoryShareModal({ open, onClose, ...story }: StoryShareModalProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId();

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={title}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-xl overflow-y-auto rounded-2xl border border-line bg-surface text-ink shadow-2xl backdrop:bg-black/55"
    >
      <div className="p-4 sm:p-6">
        <header className="mb-4 flex items-center justify-between gap-4">
          <h2 id={title} className="font-serif text-3xl leading-none">Share story</h2>
          <button type="button" onClick={onClose} aria-label="Close share dialog" className="grid size-11 shrink-0 place-items-center rounded-full text-muted hover:bg-surface-raised hover:text-ink">
            <X size={20} aria-hidden="true" />
          </button>
        </header>
        {open && <ShareImageOptions {...story} />}
      </div>
    </dialog>
  );
}

function ShareImageOptions({ storyId, recipient, message, sender, createdAt, metadata }: Omit<StoryShareModalProps, "open" | "onClose">) {
  const [format, setFormat] = useState<StoryImageFormat>("vertical");
  const [preview, setPreview] = useState<{ format: StoryImageFormat; url: string } | null>(null);
  const [failedFormat, setFailedFormat] = useState<StoryImageFormat | null>(null);
  const [copyState, setCopyState] = useState<"idle" | "copied" | "manual">("idle");
  const destinationUrl = getStoryUrl(storyId);
  const image = preview?.format === format ? preview.url : null;
  const dimensions = STORY_IMAGE_FORMATS[format];

  useEffect(() => {
    let active = true;
    let url: string | undefined;
    void generateStoryTemplate({ format, recipient, message, sender, createdAt, metadata, destinationUrl })
      .then((blob) => {
        if (!active) return;
        url = URL.createObjectURL(blob);
        setPreview({ format, url });
      })
      .catch(() => { if (active) setFailedFormat(format); });

    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [format, recipient, message, sender, createdAt, metadata, destinationUrl]);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(destinationUrl);
      setCopyState("copied");
    } catch {
      setCopyState("manual");
    }
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:items-start">
      <div className="flex h-[clamp(10rem,calc(100dvh-21rem),28rem)] min-w-0 items-center justify-center rounded-xl border border-line bg-surface-raised p-2 sm:h-[clamp(10rem,calc(100dvh-10rem),27rem)]" aria-busy={!image && failedFormat !== format}>
        {image ? (
          // The preview is a local blob and is downloaded at its original resolution.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} width={dimensions.width} height={dimensions.height} alt={dimensions.label + " story image with a QR code"} className="h-full w-full object-contain" />
        ) : (
          <p role="status" className="text-center text-sm text-muted">{failedFormat === format ? "Image unavailable. Try the other format." : "Preparing image…"}</p>
        )}
      </div>

      <div className="grid min-w-0 gap-4">
        <fieldset className="min-w-0">
          <legend className="mb-2 text-sm font-medium">Image format</legend>
          <div className="grid grid-cols-2 gap-2">
            {(Object.keys(STORY_IMAGE_FORMATS) as StoryImageFormat[]).map((option) => {
              const details = STORY_IMAGE_FORMATS[option];
              const Icon = option === "vertical" ? RectangleVertical : Square;
              return (
                <label key={option} className="relative flex cursor-pointer items-center gap-2 rounded-lg border border-line p-2 text-sm has-checked:border-accent has-checked:bg-accent-weak has-focus-visible:outline-2 has-focus-visible:outline-accent">
                  <input
                    type="radio"
                    name="story-image-format"
                    className="sr-only"
                    checked={format === option}
                    onChange={() => {
                      setPreview(null);
                      setFailedFormat(null);
                      setFormat(option);
                    }}
                  />
                  <Icon size={17} className="shrink-0 text-accent" aria-hidden="true" />
                  <span>{details.label}<span className="block text-xs text-muted">{details.ratio}</span></span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <div className="grid gap-2 min-[400px]:grid-cols-2 sm:grid-cols-1">
          {image ? (
            <a href={image} download={"untold-diaries-" + storyId + "-" + format + ".png"} className="flex min-h-11 items-center justify-center gap-2 rounded-lg bg-accent-strong px-2 text-center text-sm font-medium text-on-accent hover:bg-accent-hover">
              <Download size={17} aria-hidden="true" /> Download image
            </a>
          ) : (
            <button disabled type="button" className="flex min-h-11 items-center justify-center gap-2 rounded-lg bg-surface-raised px-2 text-sm text-muted">
              <Download size={17} aria-hidden="true" /> Download image
            </button>
          )}
          <button type="button" onClick={copyLink} className="flex min-h-11 items-center justify-center gap-2 rounded-lg border border-line-strong px-2 text-sm font-medium hover:bg-surface-raised">
            {copyState === "copied" ? <Check size={17} aria-hidden="true" /> : <Copy size={17} aria-hidden="true" />}
            {copyState === "copied" ? "Link copied" : "Copy link"}
          </button>
        </div>
        {copyState === "copied" && <span className="sr-only" role="status">Story link copied.</span>}
        {copyState === "manual" && (
          <label className="text-sm text-muted">
            Select and copy the story link
            <input readOnly value={destinationUrl} onFocus={(event) => event.currentTarget.select()} className="mt-1 w-full rounded-lg border border-line bg-surface-raised p-2 text-ink" />
          </label>
        )}
      </div>
    </div>
  );
}
