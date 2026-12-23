"use client";

import { useState, useEffect, useRef } from "react";
import Image from "next/image";
import FadeImage from "@/components/FadeImage";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Send } from "lucide-react";
import Turnstile from "react-turnstile";
import SearchBar from "@/components/SearchBar";
import { useTheme } from "@/lib/theme";
import { normalizeTag } from "@/lib/tagUtils";

type Artist = {
  name: string;
};

type Track = {
  id: string;
  name: string;
  artists: Artist[];
  image: string;
};

type OptionType = {
  value: string;
  label: string;
  track: Track;
};

type MessageCommand = "to" | "from";
const MAX_MESSAGE_LENGTH = 5000;

type CommandSuggestion = {
  start: number;
  end: number;
  command: MessageCommand;
  left: number;
  top: number;
};

type TagSuggestion = { key: string; tag: string; count: number };
type TagMenu = { start: number; end: number; query: string; left: number; top: number };

function getCommandSuggestion(value: string, caret: number): Omit<CommandSuggestion, "left" | "top"> | null {
  const beforeCaret = value.slice(0, caret);
  const token = beforeCaret.match(/(?:^|\s)(\S+)$/)?.[1]?.toLowerCase();
  const command = token && (["to", "from"] as const).find((candidate) => candidate.startsWith(token));
  if (!command) return null;

  const existingCommands = [...value.matchAll(/(?:^|\s)(to|from):(?:"[^"\r\n]*"|[^\s#]*)/giu)];
  if (existingCommands.some((match) => match[1].toLowerCase() === command)) return null;

  return {
    start: caret - token.length,
    end: caret,
    command,
  };
}

function removeDuplicateCommands(value: string, caret: number) {
  const seen = new Set<string>();
  const duplicateSpans: Array<{ start: number; end: number }> = [];

  for (const match of value.matchAll(/(?:^|\s)(to|from):(?:(?:\s+)(?:"[^"\r\n]*"|[^\s#]+)|[^\s#]*)/giu)) {
    const command = match[1].toLowerCase();
    if (seen.has(command)) {
      duplicateSpans.push({
        start: match.index! + match[0].indexOf(match[1]),
        end: match.index! + match[0].length,
      });
    } else {
      seen.add(command);
    }
  }

  let nextValue = value;
  let nextCaret = caret;
  for (const span of duplicateSpans.reverse()) {
    if (span.start < caret) {
      nextCaret -= Math.min(caret, span.end) - span.start;
    }
    nextValue = `${nextValue.slice(0, span.start)}${nextValue.slice(span.end)}`;
  }

  return { value: nextValue, caret: nextCaret };
}

function getCaretPosition(textarea: HTMLTextAreaElement, index: number) {
  const mirror = document.createElement("div");
  const marker = document.createElement("span");
  const style = window.getComputedStyle(textarea);
  const textareaRect = textarea.getBoundingClientRect();
  const copiedStyles = [
    "boxSizing", "width", "fontFamily", "fontSize", "fontStyle", "fontWeight",
    "fontStretch", "letterSpacing", "lineHeight", "textTransform", "textIndent",
    "paddingTop", "paddingRight", "paddingBottom", "paddingLeft", "borderTopWidth",
    "borderRightWidth", "borderBottomWidth", "borderLeftWidth", "tabSize",
  ] as const;

  mirror.style.position = "fixed";
  mirror.style.left = `${textareaRect.left}px`;
  mirror.style.top = `${textareaRect.top}px`;
  mirror.style.visibility = "hidden";
  mirror.style.whiteSpace = "pre-wrap";
  mirror.style.overflowWrap = "break-word";
  mirror.style.overflow = "hidden";
  for (const property of copiedStyles) {
    mirror.style[property] = style[property];
  }
  mirror.textContent = textarea.value.slice(0, index);
  marker.textContent = "\u200b";
  mirror.appendChild(marker);
  document.body.appendChild(mirror);

  const markerRect = marker.getBoundingClientRect();
  const position = {
    left: Math.min(markerRect.left, window.innerWidth - 220),
    top: Math.min(markerRect.bottom - textarea.scrollTop + 4, window.innerHeight - 100),
  };
  mirror.remove();
  return position;
}

function renderMessageOverlay(value: string) {
  const commandPattern = /\b(?:to|from):(?=\s|$)|#[\p{L}\p{N}_-]{1,60}(?=\s|$)/giu;
  const pieces: React.ReactNode[] = [];
  let lastIndex = 0;

  for (const match of value.matchAll(commandPattern)) {
    const index = match.index!;
    if (index > lastIndex) pieces.push(value.slice(lastIndex, index));
    pieces.push(
      <span
        key={`${index}-${match[0]}`}
        className="rounded-[4px] bg-accent/10 text-transparent outline outline-1 outline-accent/60"
      >
        {match[0]}
      </span>
    );
    lastIndex = index + match[0].length;
  }

  if (lastIndex < value.length) pieces.push(value.slice(lastIndex));
  return pieces;
}

function readStoryCommands(value: string) {
  const tagMatches = [...value.matchAll(/(?:^|\s)#([\p{L}\p{N}_-]{1,60})(?=\s|$)/gu)];
  const tags = [...new Map(tagMatches.map((match) => {
    const tag = normalizeTag(match[1]);
    return [tag?.toLowerCase() ?? "", tag];
  }).filter((entry): entry is [string, string] => Boolean(entry[0] && entry[1]))).values()];
  const spans = tagMatches.map((match) => {
    const start = match.index! + match[0].indexOf("#");
    return { start, end: start + match[0].trimStart().length };
  });
  const metadata: { to?: string; from?: string } = {};

  const commandMatches = [...value.matchAll(/(?:^|\s)(to|from):\s*(?:"([^"\r\n]{1,100})"|([^\s#]+))/giu)];
  const commandCounts = commandMatches.reduce<Record<MessageCommand, number>>(
    (counts, match) => {
      const command = match[1].toLowerCase() as MessageCommand;
      counts[command] += 1;
      return counts;
    },
    { to: 0, from: 0 }
  );
  if (commandCounts.to > 1 || commandCounts.from > 1) return null;

  for (const match of commandMatches) {
    const start = match.index! + match[0].indexOf(match[1]);
    const end = match.index! + match[0].length;
    const command = match[1].toLowerCase() as MessageCommand;
    metadata[command] = (match[2] ?? match[3] ?? "").trim();
    spans.push({ start, end });
  }

  let message = value;
  for (const span of spans.sort((left, right) => right.start - left.start)) {
    message = `${message.slice(0, span.start)} ${message.slice(span.end)}`;
  }
  message = message.replace(/\s+/g, " ").trim();

  return message
    ? { tags, message, to: metadata.to ?? "", from: metadata.from ?? "" }
    : null;
}

function getMessageValidationError(value: string) {
  const commands = [...value.matchAll(/(?:^|\s)(to|from):\s*(?:"[^"\r\n]*"|[^\s#]+)/giu)];
  const counts = commands.reduce<Record<MessageCommand, number>>(
    (result, match) => {
      result[match[1].toLowerCase() as MessageCommand] += 1;
      return result;
    },
    { to: 0, from: 0 }
  );
  if (counts.to > 1 || counts.from > 1) {
    return "Use only one to: command and one from: command.";
  }
  return "Write a message.";
}

export default function Submit() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const tag = normalizeTag(new URLSearchParams(window.location.search).get("tag"));
    if (tag) {
      if (/^[\p{L}\p{N}_-]+$/u.test(tag)) setMessage(`#${tag} `);
      else setLinkedTag(tag);
    }
    setReady(true);
  }, []);
  const { theme } = useTheme();
  const [message, setMessage] = useState("");
  const [linkedTag, setLinkedTag] = useState<string | null>(null);
  const [commandSuggestion, setCommandSuggestion] = useState<CommandSuggestion | null>(null);
  const [tagMenu, setTagMenu] = useState<TagMenu | null>(null);
  const [tagSuggestions, setTagSuggestions] = useState<TagSuggestion[]>([]);
  const [selectedTrack, setSelectedTrack] = useState<OptionType | null>(null);
  const [showVerification, setShowVerification] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const messageRef = useRef<HTMLTextAreaElement>(null);

  const updateCommandSuggestion = (value: string, caret: number) => {
    const beforeCaret = value.slice(0, caret);
    const tagMatch = beforeCaret.match(/(?:^|\s)(#[\p{L}\p{N}_-]{0,60})$/u);
    if (tagMatch && messageRef.current) {
      const start = caret - tagMatch[1].length;
      const position = getCaretPosition(messageRef.current, start);
      setCommandSuggestion(null);
      setTagMenu({ start, end: caret, query: tagMatch[1].slice(1), ...position });
      return;
    }

    setTagMenu(null);
    const suggestion = getCommandSuggestion(value, caret);
    if (!suggestion || !messageRef.current) {
      setCommandSuggestion(null);
      return;
    }

    setCommandSuggestion({
      ...suggestion,
      ...getCaretPosition(messageRef.current, suggestion.start),
    });
  };

  const tagQuery = tagMenu?.query;
  useEffect(() => {
    if (tagQuery === undefined) {
      setTagSuggestions([]);
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const params = new URLSearchParams({ limit: "8", q: tagQuery });
        const response = await fetch(`/api/tags?${params}`);
        const data = await response.json();
        if (!cancelled) setTagSuggestions(Array.isArray(data.tags) ? data.tags : []);
      } catch {
        if (!cancelled) setTagSuggestions([]);
      }
    }, 120);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [tagQuery]);


  const shareStory = async (captchaToken: string) => {
    if (submitting) return;

    const story = readStoryCommands(message);
    if (!story) {
      setSubmitError(getMessageValidationError(message));
      document.getElementById("message")?.focus();
      return;
    }
    if (story.to.length > 100 || story.from.length > 100) {
      setSubmitError("Names in to: and from: commands can be up to 100 characters.");
      document.getElementById("message")?.focus();
      return;
    }

    setShowVerification(false);
    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await fetch("/api/submissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: story.to,
          message: story.message,
          from: story.from,
          tags: linkedTag && !story.tags.some(tag => tag.toLowerCase() === linkedTag.toLowerCase())
            ? [...story.tags, linkedTag]
            : story.tags,
          captcha: captchaToken,
          track: selectedTrack ? selectedTrack.track.id : null,
        }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok || !data.id) {
        setSubmitError(
          data.error || "Couldn’t share your story. Please try again."
        );
        setSubmitting(false);
        return;
      }

      router.replace(`/view?id=${data.id}`);
    } catch {
      setSubmitError("Couldn’t reach the server. Please try again.");
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;

    if (!readStoryCommands(message)) {
      setSubmitError(getMessageValidationError(message));
      document.getElementById("message")?.focus();
      return;
    }

    setSubmitError(null);
    setShowVerification(true);
  };

  const insertMessageCommand = (command: MessageCommand) => {
    if (!commandSuggestion) return;

    const before = message.slice(0, commandSuggestion.start);
    const after = message.slice(commandSuggestion.end);
    const separator = after && /^\s/.test(after) ? "" : " ";
    const insertion = `${command}:${separator}`;
    const nextMessage = `${before}${insertion}${after}`;
    const nextCaret = before.length + insertion.length;

    setMessage(nextMessage);
    setCommandSuggestion(null);
    requestAnimationFrame(() => {
      messageRef.current?.focus();
      messageRef.current?.setSelectionRange(nextCaret, nextCaret);
    });
  };

  const insertTag = (tag: string) => {
    if (!tagMenu) return;
    const before = message.slice(0, tagMenu.start);
    const after = message.slice(tagMenu.end);
    const insertion = `#${tag} `;
    const nextMessage = `${before}${insertion}${after}`;
    const nextCaret = before.length + insertion.length;
    setMessage(nextMessage);
    setTagMenu(null);
    requestAnimationFrame(() => {
      messageRef.current?.focus();
      messageRef.current?.setSelectionRange(nextCaret, nextCaret);
    });
  };

  if (submitting) return (
    <main id="main" className="grid min-h-[65dvh] place-items-center text-center">
      <div role="status">
        <div className="delivery">
          <Image src="/kit/sealed-letter.webp" width={140} height={120} alt="" priority />
          <Image src="/kit/paper-plane.webp" width={105} height={95} alt="" priority />
        </div>
        <p className="font-serif text-3xl">Sharing your story…</p>
      </div>
    </main>
  );

  return (
    <main
      id="main"
      className="mx-auto w-full max-w-3xl px-4 pb-20 pt-10 sm:px-6 lg:px-8 lg:pt-14"
    >
      <header className="page-intro">
        <div>
          <h1>Share a <em>story</em></h1>
          <p>Your note will be public. Leave out private details.</p>
        </div>
        <div className="writing-set">
          <FadeImage src="/kit/ink-bottle.webp" width={74} height={80} alt="" />
          <FadeImage src="/kit/quill.webp" width={114} height={120} alt="" />
        </div>
      </header>

      <form
        onSubmit={handleSubmit}
        className="story-form mt-6 rounded-2xl border border-line bg-surface p-5 sm:p-7"
      >
        <div className="space-y-5">
          <div>
            <label
              htmlFor="message"
              className="block text-sm font-medium text-ink"
            >
              Message
            </label>
            <div className="relative">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-px bottom-0 top-[9px] z-[1] overflow-hidden whitespace-pre-wrap break-words rounded-lg px-3 py-3 text-base leading-6 text-transparent"
                style={{ transform: `translateY(-${messageRef.current?.scrollTop ?? 0}px)` }}
              >
                {renderMessageOverlay(message)}
              </div>
              <textarea
                ref={messageRef}
                id="message"
                disabled={!ready}
                rows={7}
                maxLength={MAX_MESSAGE_LENGTH}
                required
                placeholder="Write your note. Add #tags to group it (optional)."
                aria-autocomplete="list"
                aria-controls={commandSuggestion ? "message-command-list" : tagMenu ? "message-tag-list" : undefined}
                aria-activedescendant={
                  commandSuggestion
                    ? `message-command-${commandSuggestion.command}`
                    : tagMenu && tagSuggestions.length
                      ? `message-tag-${tagSuggestions[0].key}`
                      : undefined
                }
                className="relative z-0 mt-2 w-full resize-y rounded-lg border border-line bg-surface-raised px-3 py-3 text-base leading-6 text-ink caret-ink selection:bg-accent/20 selection:text-ink transition-colors placeholder:text-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30"
                value={message}
                onBlur={() => {
                  setCommandSuggestion(null);
                  setTagMenu(null);
                }}
                onChange={(event) => {
                  const normalized = removeDuplicateCommands(
                    event.target.value,
                    event.currentTarget.selectionStart
                  );
                  const nextMessage = normalized.value;
                  setMessage(nextMessage);
                  updateCommandSuggestion(nextMessage, normalized.caret);
                  if (nextMessage !== event.target.value) {
                    requestAnimationFrame(() => {
                      messageRef.current?.setSelectionRange(normalized.caret, normalized.caret);
                    });
                  }
                }}
                onScroll={(event) => {
                  const textarea = event.currentTarget;
                  const overlay = textarea.parentElement?.querySelector<HTMLElement>("[aria-hidden='true']");
                  if (overlay) overlay.style.transform = `translateY(-${textarea.scrollTop}px)`;
                  if (commandSuggestion) {
                    updateCommandSuggestion(textarea.value, textarea.selectionStart);
                  }
                }}
                onKeyDown={(event) => {
                  if (!commandSuggestion && !tagMenu) return;
                  if (event.key === "Escape") {
                    event.preventDefault();
                    setCommandSuggestion(null);
                    setTagMenu(null);
                  } else if (commandSuggestion && (event.key === "Enter" || event.key === "Tab")) {
                    event.preventDefault();
                    insertMessageCommand(commandSuggestion.command);
                  } else if (tagMenu && (event.key === "Enter" || event.key === "Tab")) {
                    event.preventDefault();
                    const exactMatch = tagSuggestions.find(
                      (suggestion) => suggestion.tag.toLowerCase() === tagMenu.query.toLowerCase()
                    );
                    insertTag(exactMatch?.tag ?? tagMenu.query);
                  }
                }}
              />
              {commandSuggestion && (
                <div
                  id="message-command-list"
                  role="listbox"
                  aria-label="Message commands"
                  className="fixed z-50 w-52 overflow-hidden rounded-xl border border-line bg-surface p-1 shadow-lg"
                  style={{ left: commandSuggestion.left, top: commandSuggestion.top }}
                >
                <button
                  id={`message-command-${commandSuggestion.command}`}
                  type="button"
                  role="option"
                  aria-selected="true"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => insertMessageCommand(commandSuggestion.command)}
                  className="flex min-h-11 w-full items-center justify-between gap-4 rounded-lg border border-accent/30 bg-accent/5 px-3 text-left text-sm text-ink transition-colors hover:border-accent/50 hover:bg-surface-raised focus-visible:border-accent/50 focus-visible:bg-surface-raised focus-visible:outline-none"
                >
                  <span className="font-medium">{commandSuggestion.command}:</span>
                  <span className="text-xs text-muted">
                    {commandSuggestion.command === "to" ? "Recipient" : "Sender"}
                  </span>
                </button>
                </div>
              )}
              {tagMenu && (
                <div
                  id="message-tag-list"
                  role="listbox"
                  aria-label={tagMenu.query ? "Matching tags" : "Popular tags"}
                  className="fixed z-50 w-64 overflow-hidden rounded-xl border border-line bg-surface p-1 shadow-lg"
                  style={{ left: tagMenu.left, top: tagMenu.top }}
                >
                  {tagSuggestions.map((suggestion, index) => (
                    <button
                      id={`message-tag-${suggestion.key}`}
                      key={suggestion.key}
                      type="button"
                      role="option"
                      aria-selected={index === 0}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => insertTag(suggestion.tag)}
                      className="flex min-h-10 w-full items-center justify-between gap-3 rounded-lg px-3 text-left text-sm text-ink hover:bg-surface-raised focus-visible:outline focus-visible:outline-1 focus-visible:outline-accent"
                    >
                      <span className="truncate">#{suggestion.tag}</span>
                      <span className="shrink-0 text-xs tabular-nums text-muted">
                        {suggestion.count}
                      </span>
                    </button>
                  ))}
                  {tagMenu.query && normalizeTag(tagMenu.query) && !tagSuggestions.some(
                    (suggestion) => suggestion.tag.toLowerCase() === tagMenu.query.toLowerCase()
                  ) && (
                    <button
                      type="button"
                      role="option"
                      aria-selected={tagSuggestions.length === 0}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => insertTag(tagMenu.query)}
                      className="flex min-h-10 w-full items-center rounded-lg px-3 text-left text-sm text-ink hover:bg-surface-raised focus-visible:outline focus-visible:outline-1 focus-visible:outline-accent"
                    >
                      Create #{tagMenu.query}
                    </button>
                  )}
                  {!tagSuggestions.length && !tagMenu.query && (
                    <p className="px-3 py-2 text-sm text-muted">No tags yet</p>
                  )}
                </div>
              )}
            </div>
            {linkedTag && (
              <button type="button" onClick={() => setLinkedTag(null)} className="mt-2 text-sm text-muted">
                #{linkedTag} <span aria-label="Remove tag">×</span>
              </button>
            )}
            <p className="mt-1 text-right text-xs text-muted" aria-live="polite">
              {message.length} / {MAX_MESSAGE_LENGTH} characters
            </p>
          </div>

          <div>
            <label htmlFor="song" className="block text-sm font-medium text-ink">
              Song
            </label>
            <SearchBar setSelected={setSelectedTrack} />
          </div>

          {showVerification && (
            <div className="pt-1">
              <Turnstile
                sitekey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY!}
                theme={theme}
                size="flexible"
                onVerify={(token) => {
                  void shareStory(token);
                }}
              />
            </div>
          )}
        </div>

        {submitError && (
          <p
            role="alert"
            className="mt-6 rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger"
          >
            {submitError}
          </p>
        )}

        <button
          type="submit"
          disabled={!ready}
          className="mt-6 inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-accent-strong px-5 text-sm font-medium text-on-accent transition-colors hover:bg-accent-hover disabled:cursor-wait disabled:opacity-60 sm:w-auto"
        >
          Share story
          <Send size={16} aria-hidden="true" />
        </button>
        <p className="mt-4 text-xs leading-5 text-muted">
          By sharing, you agree to the <Link className="underline" href="/terms">Terms</Link>. See our <Link className="underline" href="/privacy">Privacy Policy</Link>.
        </p>
      </form>
    </main>
  );
}
