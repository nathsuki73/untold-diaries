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

  return (
    <article className={`story-card-enter mt-6 rounded-2xl border border-line bg-surface p-6 sm:p-10 ${song ? "max-[359px]:-mx-3" : ""}`}>
      {hasHeader && (
        <header className="flex items-start justify-between gap-3 [&>div:first-child]:min-w-0">
          {hasRecipient && (
            <div>
              <p className="text-sm text-muted">To</p>
              <h2
                id="story-title"
                className="mt-1 break-words font-serif text-xl tracking-[-0.02em] text-ink sm:text-2xl"
              >
                {recipient}
              </h2>
            </div>
          )}
          {actions && <div className="ml-auto shrink-0">{actions}</div>}
        </header>
      )}

      <div className={hasHeader ? "mt-8" : undefined}>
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

      {song && <div className="mt-4 max-[399px]:-mx-4 sm:mt-6">{song}</div>}

      {signature && (
        <p className="mt-6 text-right text-sm text-muted [overflow-wrap:anywhere]">From {signature}</p>
      )}
    </article>
  );
}
