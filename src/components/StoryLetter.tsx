import type { ReactNode } from "react";
import Link from "next/link";

type StoryLetterProps = {
  recipient: string;
  message: string;
  sender?: string | null;
  tags?: readonly string[];
  actions?: ReactNode;
  song?: ReactNode;
  preview?: boolean;
};

export default function StoryLetter({ recipient, message, sender, tags, actions, song, preview = false }: StoryLetterProps) {
  const signature = sender?.trim();
  const hasRecipient = Boolean(recipient.trim());
  const hasHeader = hasRecipient || Boolean(actions);
  const messageLength = message.trim().length;
  const messageSize = messageLength < 120
    ? "text-2xl leading-9 sm:text-3xl sm:leading-10"
    : messageLength < 600
      ? "text-lg leading-8 sm:text-xl sm:leading-9"
      : "text-lg leading-8 sm:leading-8";
  const RecipientHeading = preview ? "h2" : "h1";

  return (
    <article className="story-card-enter mt-6 rounded-2xl border border-line bg-surface p-6 sm:p-10">
      {hasHeader && (
        <header className="flex items-start justify-between gap-3 [&>div:first-child]:min-w-0">
          {hasRecipient && (
            <div>
              <p className="text-sm text-muted">To</p>
              <RecipientHeading
                id="story-title"
                className="mt-1 break-words font-serif text-xl tracking-[-0.02em] text-ink sm:text-2xl"
              >
                {recipient}
              </RecipientHeading>
            </div>
          )}
          {actions && <div className="ml-auto shrink-0">{actions}</div>}
        </header>
      )}

      <div className={`grid grid-cols-1 gap-8 ${hasHeader ? "mt-8" : ""} ${song ? "lg:grid-cols-[minmax(0,1fr)_minmax(280px,340px)] lg:items-start" : ""}`}>
        <div>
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
        {song}
      </div>

      {signature && (
        <p className="mt-6 text-right text-sm text-muted [overflow-wrap:anywhere]">From {signature}</p>
      )}
    </article>
  );
}
