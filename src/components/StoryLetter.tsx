"use client";

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { formatStoryDate } from "@/lib/storyDate";
import Link from "next/link";
import { loadArtwork, sampleCover } from "@/lib/coverPalette";

type StoryLetterProps = {
  createdAt?: string | null;
  recipient: string;
  message: string;
  sender?: string | null;
  tags?: readonly string[];
  actions?: ReactNode;
  song?: ReactNode;
  preview?: boolean;
  artworkUrl?: string;
};

export default function StoryLetter({ createdAt, recipient, message, sender, tags, actions, song, preview = false, artworkUrl }: StoryLetterProps) {
  const [tint, setTint] = useState<{ url: string; color: string }>();
  useEffect(() => {
    if (!artworkUrl) return;
    let active = true;
    void loadArtwork(artworkUrl).then((artwork) => {
      const palette = sampleCover(artwork);
      if (active && palette) setTint({ url: artworkUrl, color: palette.primary });
    }).catch(() => { /* Use the site surface when artwork cannot be sampled. */ });
    return () => { active = false; };
  }, [artworkUrl]);

  const color = tint?.url === artworkUrl ? tint?.color : undefined;
  const date = formatStoryDate(createdAt);
  const signature = sender?.trim();
  const hasRecipient = Boolean(recipient.trim());
  const hasHeader = hasRecipient || Boolean(actions);
  const messageLength = message.trim().length;
  const messageSize = messageLength < 120
    ? "text-2xl leading-9 sm:text-3xl sm:leading-10"
    : messageLength < 600
      ? "text-lg leading-8 sm:text-xl sm:leading-9"
      : "text-lg leading-8 sm:leading-8";

  return (
    <article data-cover-tint={color ? "true" : undefined} style={color ? { "--letter-color": color } as CSSProperties : undefined} className="story-letter story-card-enter mt-6 rounded-2xl border border-line bg-surface p-4 min-[390px]:p-5 sm:p-8 lg:p-10">
      {date && createdAt && <time className="mb-3 block text-xs text-muted" dateTime={createdAt}>{date}</time>}
      {hasHeader && (
        <header className="flex items-start justify-between gap-3">
          {hasRecipient && (
            <h2 id="story-title" className="story-text-enter min-w-0 [overflow-wrap:anywhere] font-serif text-lg leading-6 tracking-[-0.02em] text-ink sm:text-xl sm:leading-7">
              {recipient}
            </h2>
          )}
          {actions && <div className="ml-auto shrink-0">{actions}</div>}
        </header>
      )}

      <div className={`story-text-enter ${hasHeader ? "mt-5 sm:mt-8" : ""}`}>
        <p className={`whitespace-pre-wrap break-words font-serif text-ink ${messageSize}`}>{message}</p>

        {tags?.length ? (
          <p className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-sm text-muted [overflow-wrap:anywhere]">
            {tags.map((tag) => preview ? (
              <span key={tag} className="min-w-0 max-w-full">#{tag}</span>
            ) : (
              <Link key={tag} href={{ pathname: "/submit", query: { tag } }} className="min-w-0 max-w-full hover:text-accent hover:underline">
                #{tag}
              </Link>
            ))}
          </p>
        ) : null}
      </div>

      {signature && (
        <p className="story-text-enter mt-4 text-left text-sm leading-6 text-muted [overflow-wrap:anywhere] sm:mt-5">
          — {signature}
        </p>
      )}

      {song && <div className="mt-5 max-[360px]:-mx-2.5 sm:mt-6">{song}</div>}
    </article>
  );
}
