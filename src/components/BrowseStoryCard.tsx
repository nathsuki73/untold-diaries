/* eslint-disable @next/next/no-img-element */

import { formatStoryDate } from "@/lib/storyDate";
import Link from "next/link";
import { Music2 } from "lucide-react";
import { countStoryCharacters } from "@/lib/storyMessage";
import SpotifyTrackSkeleton from "./SpotifyTrackSkeleton";

const MAX_UNCLAMPED_MESSAGE_LENGTH = 180;

export type BrowseStory = {
  id: number;
  name?: string;
  message?: string;
  from?: string | null;
  created_at?: string | null;
  createdAt?: string | null;
  submitted_at?: string | null;
  date?: string | null;
  track?: string | null;
  trackName?: string;
  trackArtists?: string[];
  trackPreviewUrl?: string | null;
  trackUrl?: string;
  trackImage?: string;
  tag?: string | null;
  tag_key?: string | null;
  tags?: string[];
};

export default function BrowseStoryCard({
  story,
  compact = false,
  pending = false,
  duplicate = false,
}: {
  story: BrowseStory;
  compact?: boolean;
  pending?: boolean;
  duplicate?: boolean;
}) {
  const recipient = story.name?.trim() || "";
  const message = story.message?.trim();
  const length = message ? countStoryCharacters(message) : 0;
  const longMessage = length > MAX_UNCLAMPED_MESSAGE_LENGTH;
  const messageSize = compact ? "text-lg" : length <= 60 ? "text-[1.65rem]" : "text-xl";
  const messageClamp = compact ? "line-clamp-2" : longMessage ? "line-clamp-4" : "";
  const sender = story.from?.trim();
  const rawDate =
    story.created_at ??
    story.createdAt ??
    story.submitted_at ??
    story.date ??
    null;
  const date = formatStoryDate(rawDate);
  const tags = story.tags?.length ? story.tags : story.tag?.trim() ? [story.tag.trim()] : [];

  const hasTrack = Boolean(story.track);
  const hasTrackInfo = Boolean(story.trackName);
  const artists = story.trackArtists?.filter(Boolean).join(", ") || "";
  const songTitle = hasTrackInfo
    ? story.trackName || "Song unavailable"
    : hasTrack
    ? "Song unavailable"
    : "A note, on its own";
  const songArtist = artists || (hasTrackInfo
    ? "Artist unavailable"
    : hasTrack
    ? "Spotify details aren’t available"
    : "Just a letter");

  return (
    <article className={`group relative flex h-full flex-col rounded-xl border border-line bg-surface ${compact ? "min-h-[15rem] p-4" : "min-h-[16rem] min-w-0 p-5 sm:p-6"} transition-[border-color,background-color,transform] duration-150 ease-out hover:border-line-strong hover:bg-surface-raised focus-within:border-accent active:scale-[0.995]`}>
      <Link
        tabIndex={duplicate ? -1 : undefined}
        href={`/view?id=${story.id}`}
        aria-label={recipient ? `Read story for ${recipient}` : "Read anonymous story"}
        className="absolute inset-0 z-0 rounded-xl"
      />

      <div className="pointer-events-none relative z-10 flex min-h-0 flex-1 flex-col">
        {(recipient || date) && (
          <header className={`@container flex items-start gap-3 text-muted ${compact ? "mb-2" : "mb-4"}`}>
            {recipient && (
              <h2 className="line-clamp-2 min-w-0 text-[13px] leading-4 [overflow-wrap:anywhere] @min-[18rem]:leading-5">
                {recipient}
              </h2>
            )}
            {date && rawDate && (
              <time dateTime={rawDate} className="ml-auto w-20 shrink-0 text-right text-[11px] leading-4 tabular-nums @min-[18rem]:w-auto @min-[18rem]:leading-5">
                {date}
              </time>
            )}
          </header>
        )}

        {message && (
          <p className={`font-serif font-semibold leading-[1.3] [overflow-wrap:anywhere] text-ink ${compact ? "mb-1" : "mb-3"} ${messageSize} ${messageClamp}`}>
            {message}
          </p>
        )}

        {sender && (
          <p className={`text-[13px] leading-5 text-muted [overflow-wrap:anywhere] ${compact ? "mb-1 truncate" : "mb-4"}`}>
            — {sender}
          </p>
        )}

        {tags.length > 0 && (
          <p className={`flex flex-wrap gap-x-2 gap-y-0.5 text-xs leading-5 text-muted [overflow-wrap:anywhere] ${compact ? "mb-2 max-h-5 overflow-hidden" : "mb-3"}`}>
            {tags.map((tag) => compact ? (
              <span key={tag}>#{tag}</span>
            ) : (
              <Link
                key={tag}
                href={{ pathname: "/submit", query: { tag } }}
                className="pointer-events-auto min-w-0 max-w-full rounded-sm hover:text-accent hover:underline focus-visible:text-accent focus-visible:underline"
              >
                #{tag}
              </Link>
            ))}
          </p>
        )}

        <div className="mt-auto shrink-0 border-t border-line pt-3">
          {pending && hasTrack ? <SpotifyTrackSkeleton variant={compact ? "compact-result" : "result"} /> : (
          <div className="flex items-center gap-3">
            {!hasTrack ? (
              <img src={`/kit/${["irises", "open-window", "still-water", "high-tide"][story.id % 4]}.webp`} alt="" loading="lazy" className="size-10 rounded-md object-cover" />
            ) : story.trackImage ? (
              <img
                src={story.trackImage}
                alt={`Album art for ${songTitle}`}
                loading="lazy"
                decoding="async"
                className={`${compact ? "h-9 w-9" : "h-11 w-11"} shrink-0 rounded-md border border-line object-cover`}
              />
            ) : (
              <span
                aria-hidden="true"
                className={`inline-flex ${compact ? "h-9 w-9" : "h-11 w-11"} shrink-0 items-center justify-center rounded-md border border-line bg-surface-raised text-muted`}
              >
                <Music2 size={18} />
              </span>
            )}
            <div className="min-w-0 flex-1">
              <p
                className="truncate text-[13px] font-bold text-ink"
                title={songTitle}
              >
                {songTitle}
              </p>
              <p className="mt-0.5 truncate text-xs text-muted" title={songArtist}>
                {songArtist}
              </p>
            </div>
          </div>)}
        </div>

      </div>
    </article>
  );
}
