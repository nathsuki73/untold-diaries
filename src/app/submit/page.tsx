"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { ArrowLeft, Send } from "lucide-react";
import Turnstile from "react-turnstile";
import SearchBar from "@/components/SearchBar";
import CatYapper from "@/components/CatYapper";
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

type CommandSuggestion = {
  start: number;
  end: number;
  command: MessageCommand;
  left: number;
  top: number;
};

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
  const commandPattern = /\b(?:to|from):(?=\s|$)/giu;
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
  if (tagMatches.length !== 1) return null;

  const tagMatch = tagMatches[0];
  const tagStart = tagMatch.index! + tagMatch[0].indexOf("#");
  const tagEnd = tagStart + tagMatch[0].trimStart().length;
  const tag = normalizeTag(tagMatch[1]);
  const spans = [{ start: tagStart, end: tagEnd }];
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

  return tag && message
    ? { tag, message, to: metadata.to ?? "", from: metadata.from ?? "" }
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
  return "Write a message and add one group tag, like #SPC.";
}

export default function Submit() {
  const { theme } = useTheme();
  const [message, setMessage] = useState("");
  const [commandSuggestion, setCommandSuggestion] = useState<CommandSuggestion | null>(null);
  const [selectedTrack, setSelectedTrack] = useState<OptionType | null>(null);
  const [captcha, setCaptcha] = useState("");
  const [showVerification, setShowVerification] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const messageRef = useRef<HTMLTextAreaElement>(null);

  const updateCommandSuggestion = (value: string, caret: number) => {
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

  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (message.trim() || selectedTrack) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [message, selectedTrack]);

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
          tag: story.tag,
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

      window.location.href = `/view?id=${data.id}`;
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

    if (!captcha) {
      setSubmitError(null);
      setShowVerification(true);
      return;
    }

    await shareStory(captcha);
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

  return (
    <main
      id="main"
      className="mx-auto w-full max-w-3xl px-4 pb-20 pt-10 sm:px-6 lg:px-8 lg:pt-14"
    >
      <Link
        href="/"
        className="inline-flex min-h-11 items-center gap-2 text-sm text-muted transition-colors hover:text-ink"
      >
        <ArrowLeft size={16} aria-hidden="true" />
        Back home
      </Link>

      <h1 className="mt-6 font-serif text-3xl tracking-[-0.02em] text-ink sm:text-4xl">
        Share a story
      </h1>
      <p className="mt-3 max-w-prose text-base leading-7 text-muted">
        Leave an anonymous note and pair it with a song.
      </p>

      <form
        onSubmit={handleSubmit}
        className="mt-8 rounded-xl border border-line bg-surface p-5 sm:p-7"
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
                className="pointer-events-none absolute inset-x-px bottom-0 top-[9px] z-[1] overflow-hidden whitespace-pre-wrap break-words rounded-lg px-3 py-3 text-sm leading-6 text-transparent"
                style={{ transform: `translateY(-${messageRef.current?.scrollTop ?? 0}px)` }}
              >
                {renderMessageOverlay(message)}
              </div>
              <textarea
                ref={messageRef}
                id="message"
                name="message"
                rows={7}
                maxLength={5000}
                required
                placeholder="Write your note, then add #group-name"
                aria-autocomplete="list"
                aria-controls={commandSuggestion ? "message-command-list" : undefined}
                aria-expanded={Boolean(commandSuggestion)}
                aria-activedescendant={
                  commandSuggestion ? `message-command-${commandSuggestion.command}` : undefined
                }
                className="relative z-0 mt-2 w-full resize-y rounded-lg border border-line bg-surface-raised px-3 py-3 text-sm leading-6 text-ink caret-ink selection:bg-accent/20 selection:text-ink transition-colors placeholder:text-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30"
                value={message}
                onBlur={() => setCommandSuggestion(null)}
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
                  if (!commandSuggestion) return;
                  if (event.key === "Escape") {
                    event.preventDefault();
                    setCommandSuggestion(null);
                  } else if (event.key === "Enter" || event.key === "Tab") {
                    event.preventDefault();
                    insertMessageCommand(commandSuggestion.command);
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
            </div>
            <CatYapper text={message} />
          </div>

          <div>
            <label htmlFor="song" className="block text-sm font-medium text-ink">
              Song
            </label>
            <SearchBar setSelected={setSelectedTrack} />
          </div>

          {showVerification && !captcha && (
            <div className="pt-1">
              <Turnstile
                sitekey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY!}
                theme={theme}
                size="flexible"
                onVerify={(token) => {
                  setCaptcha(token);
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
          disabled={submitting}
          className="mt-6 inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-accent-strong px-5 text-sm font-medium text-on-accent transition-colors hover:bg-accent-hover disabled:cursor-wait disabled:opacity-60 sm:w-auto"
        >
          {submitting ? "Sharing…" : "Share story"}
          <Send size={16} aria-hidden="true" />
        </button>
      </form>
    </main>
  );
}
