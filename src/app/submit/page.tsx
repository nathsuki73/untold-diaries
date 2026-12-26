"use client";

import { useState, useEffect, useLayoutEffect, useRef } from "react";
import Image from "next/image";
import FadeImage from "@/components/FadeImage";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, Music2, Send, Share2, X } from "lucide-react";
import Turnstile from "react-turnstile";
import SearchBar from "@/components/SearchBar";
import StoryAmbience from "@/components/StoryAmbience";
import StoryEnvelope from "@/components/StoryEnvelope";
import StoryLetter from "@/components/StoryLetter";
import { StoryViewIntro } from "@/components/StoryViewHeader";
import { pausePreview } from "@/lib/spotifyPreviewPlayer";
import { useTheme } from "@/lib/theme";
import { normalizeTag } from "@/lib/tagUtils";
import { MAX_STORY_LENGTH, parseStoryMessage, scanStoryTokens, type MessageCommand } from "@/lib/storyMessage";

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

const MAX_DRAFT_LENGTH = 5000;

type CommandSuggestion = {
  start: number;
  end: number;
  command: MessageCommand;
  left: number;
  top: number;
};

type TagSuggestion = { key: string; tag: string; count: number };
type TagMenu = { start: number; end: number; query: string; left: number; top: number };

function PreviewShareButton() {
  const [showNotice, setShowNotice] = useState(false);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setShowNotice((visible) => !visible)}
        onBlur={() => setShowNotice(false)}
        onKeyDown={(event) => {
          if (event.key === "Escape") setShowNotice(false);
        }}
        aria-expanded={showNotice}
        aria-controls={showNotice ? "preview-share-notice" : undefined}
        className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg border border-line bg-surface px-3 text-sm font-medium text-ink transition-colors hover:bg-surface-raised"
      >
        <Share2 size={16} aria-hidden="true" />
        Share
      </button>
      {showNotice && (
        <p
          id="preview-share-notice"
          role="alert"
          className="story-card-enter pointer-events-none absolute right-0 bottom-full z-10 mb-2 w-max max-w-[min(15rem,calc(100dvw-5rem))] rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink shadow-sm after:absolute after:right-8 after:-bottom-1 after:size-2 after:rotate-45 after:border-r after:border-b after:border-line after:bg-surface"
        >
          You can’t share a preview.
        </p>
      )}
    </div>
  );
}

function getCommandSuggestion(value: string, caret: number, tokens: ReturnType<typeof scanStoryTokens>): Omit<CommandSuggestion, "left" | "top"> | null {
  const beforeCaret = value.slice(0, caret);
  const token = beforeCaret.match(/(?:^|\s)(\S+)$/)?.[1]?.toLowerCase();
  const command = token && (["to", "from"] as const).find((candidate) => candidate.startsWith(token));
  if (!command) return null;

  if (tokens.some((item) => item.kind === "command" && item.command === command)) return null;

  return {
    start: caret - token.length,
    end: caret,
    command,
  };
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

function renderMessageOverlay(value: string, tokens: ReturnType<typeof scanStoryTokens>) {
  const pieces: React.ReactNode[] = [];
  let lastIndex = 0;

  for (const token of tokens) {
    const end = token.kind === "command" ? token.start + token.command.length + 1 : token.end;
    if (token.start > lastIndex) pieces.push(value.slice(lastIndex, token.start));
    pieces.push(
      <span
        key={token.start}
        data-command-start={token.kind === "command" ? token.start : undefined}
        className="rounded-[4px] bg-accent/10 text-transparent outline outline-1 outline-accent/60"
      >
        {value.slice(token.start, end)}
      </span>
    );
    lastIndex = end;
  }

  if (lastIndex < value.length) pieces.push(value.slice(lastIndex));
  return pieces;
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
  const [previewing, setPreviewing] = useState(false);
  const [showVerification, setShowVerification] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [validationAttempted, setValidationAttempted] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const messageRef = useRef<HTMLTextAreaElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const commandErrorRef = useRef<HTMLParagraphElement>(null);
  const previewBannerRef = useRef<HTMLElement>(null);
  const previewButtonRef = useRef<HTMLButtonElement>(null);
  const submittingRef = useRef(false);

  const tokens = scanStoryTokens(message);
  const draft = parseStoryMessage(message, tokens);
  const draftTags = draft.ok ? draft.story.tags : [];
  const tags = linkedTag && !draftTags.some((tag) => tag.toLowerCase() === linkedTag.toLowerCase())
    ? [...draftTags, linkedTag]
    : draftTags;
  const overLimit = draft.messageLength > MAX_STORY_LENGTH;
  const messageError = !draft.ok && (validationAttempted || "duplicate" in draft || "limitExceeded" in draft) ? draft.error : null;
  const commandErrorStart = messageError && !draft.ok && "commandStart" in draft ? draft.commandStart : undefined;
  const songError = validationAttempted && draft.ok && !selectedTrack ? "Choose a song for your story." : null;

  useLayoutEffect(() => {
    const textarea = messageRef.current;
    const overlay = overlayRef.current;
    const overlayText = overlay?.firstElementChild;
    if (!textarea || !overlay || !(overlayText instanceof HTMLElement)) return;

    const bubble = commandErrorRef.current;
    const command = overlay.querySelector(`[data-command-start="${commandErrorStart}"]`);
    const editor = textarea.parentElement;
    const updatePosition = () => {
      overlay.style.width = `${textarea.clientWidth}px`;
      overlay.style.height = `${textarea.clientHeight}px`;
      overlayText.style.transform = `translateY(-${textarea.scrollTop}px)`;
      if (!bubble || !editor || !command) return;

      const anchor = command.getClientRects()[0];
      const field = overlay.getBoundingClientRect();
      if (!anchor || anchor.top < field.top || anchor.bottom > field.bottom) {
        bubble.dataset.placement = "detached";
        bubble.style.removeProperty("left");
        bubble.style.removeProperty("top");
        return;
      }

      const bounds = editor.getBoundingClientRect();
      const gap = 9;
      const center = (anchor.left + anchor.right) / 2 - bounds.left;
      const left = Math.max(0, Math.min(center - bubble.offsetWidth / 2, bounds.width - bubble.offsetWidth));
      const above = anchor.top - bubble.offsetHeight - gap >= 4;
      const top = above ? anchor.top - bubble.offsetHeight - gap : anchor.bottom + gap;
      bubble.dataset.placement = above ? "above" : "below";
      bubble.style.left = `${left}px`;
      bubble.style.top = `${top - bounds.top}px`;
      bubble.style.setProperty("--arrow-left", `${Math.max(9, Math.min(center - left, bubble.offsetWidth - 9))}px`);
    };

    updatePosition();
    const observer = new ResizeObserver(updatePosition);
    observer.observe(textarea);
    textarea.addEventListener("scroll", updatePosition, { passive: true });
    if (bubble) {
      window.addEventListener("scroll", updatePosition, { passive: true });
      window.addEventListener("resize", updatePosition);
    }
    return () => {
      observer.disconnect();
      textarea.removeEventListener("scroll", updatePosition);
      window.removeEventListener("scroll", updatePosition);
      window.removeEventListener("resize", updatePosition);
    };
  }, [message, messageError, commandErrorStart, submitting]);

  const changeMessage = (value: string) => {
    setMessage(value);
    setShowVerification(false);
    setSubmitError(null);
  };

  const updateCommandSuggestion = (value: string, caret: number) => {
    const nextTokens = scanStoryTokens(value);
    if (nextTokens.some((token) => token.kind === "command" && caret > token.start && caret <= token.end)) {
      setCommandSuggestion(null);
      setTagMenu(null);
      return;
    }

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
    const suggestion = getCommandSuggestion(value, caret, nextTokens);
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


  const validateDraft = () => {
    setValidationAttempted(true);
    if (!draft.ok || !selectedTrack) {
      setShowVerification(false);
      if (draft.ok) {
        document.getElementById("song")?.focus();
      } else {
        const textarea = messageRef.current;
        textarea?.focus({ preventScroll: true });
        textarea?.scrollIntoView({ block: "center", behavior: "instant" });
      }
      return null;
    }
    return { story: draft.story, trackId: selectedTrack.track.id };
  };

  const shareStory = async (captchaToken: string) => {
    if (!showVerification || submittingRef.current) return;
    const submission = validateDraft();
    if (!submission) return;
    const { story, trackId } = submission;

    submittingRef.current = true;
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
          tags,
          captcha: captchaToken,
          track: trackId,
          trackName: submission.track.name,
          trackArtists: submission.track.artists.map((artist) => artist.name),
          trackImage: submission.track.image,
        }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok || !data.id) {
        setSubmitError(
          data.error || "Couldn’t share your story. Please try again."
        );
        submittingRef.current = false;
        setSubmitting(false);
        return;
      }

      router.replace(`/view?id=${data.id}`);
    } catch {
      setSubmitError("Couldn’t reach the server. Please try again.");
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submittingRef.current) return;
    setSubmitError(null);
    if (!validateDraft()) return;
    setShowVerification(true);
  };

  const openPreview = () => {
    if (!draft.ok) {
      validateDraft();
      return;
    }
    setCommandSuggestion(null);
    setTagMenu(null);
    setShowVerification(false);
    pausePreview();
    setPreviewing(true);
    requestAnimationFrame(() => {
      previewBannerRef.current?.focus({ preventScroll: true });
      window.scrollTo({ top: 0, behavior: "instant" });
    });
  };

  const closePreview = () => {
    setPreviewing(false);
    requestAnimationFrame(() => previewButtonRef.current?.focus());
  };

  const insertMessageCommand = (command: MessageCommand) => {
    if (!commandSuggestion) return;

    const before = message.slice(0, commandSuggestion.start);
    const after = message.slice(commandSuggestion.end);
    const separator = after && /^\s/.test(after) ? "" : " ";
    const insertion = `${command}:${separator}`;
    const nextMessage = `${before}${insertion}${after}`;
    const nextCaret = before.length + insertion.length;

    changeMessage(nextMessage);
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
    changeMessage(nextMessage);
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

  const track = selectedTrack?.track;

  const composer = (
    <main
      id="main"
      className={`relative isolate mx-auto w-full px-4 pb-20 pt-10 sm:px-6 lg:px-8 lg:pt-14 ${previewing ? "story-page max-w-4xl" : "max-w-3xl"}`}
    >
      <StoryAmbience trackId={track?.id} artworkUrl={track?.image} seed="story-preview" active={previewing} />
      <header className="page-intro relative z-10">
        {previewing ? (
          <StoryViewIntro />
        ) : (
          <div>
            <h1>Share a <em>story</em></h1>
            <p>Your note will be public. Leave out private details.</p>
          </div>
        )}
        <div aria-hidden="true" className="grid shrink-0 place-items-center">
          <div className={`writing-set col-start-1 row-start-1 transition-opacity duration-300 motion-reduce:transition-none ${previewing ? "opacity-0" : "opacity-100"}`}>
            <FadeImage src="/kit/ink-bottle.webp" width={74} height={80} alt="" />
            <FadeImage src="/kit/quill.webp" width={114} height={120} alt="" />
          </div>
          <div className={`col-start-1 row-start-1 transition-opacity duration-300 motion-reduce:transition-none ${previewing ? "opacity-100" : "opacity-0"}`}>
            <StoryEnvelope />
          </div>
        </div>
      </header>

      {previewing && draft.ok && (
        <div className="relative z-10">
          <StoryLetter
            preview
            recipient={draft.story.to}
            sender={draft.story.from}
            message={draft.story.message}
            tags={tags}
            actions={<PreviewShareButton />}
            song={track ? (
              <div className="story-song-enter flex min-w-0 items-center gap-3 rounded-xl border border-line bg-surface-raised p-3 sm:gap-4 sm:p-4">
                {track.image ? (
                  <Image src={track.image} width={56} height={56} alt="" unoptimized className="size-14 shrink-0 rounded-md object-cover" />
                ) : (
                  <span aria-hidden="true" className="grid size-14 shrink-0 place-items-center rounded-md border border-line text-muted">
                    <Music2 size={22} />
                  </span>
                )}
                <div className="min-w-0 [overflow-wrap:anywhere]">
                  <p className="font-medium text-ink">{track.name}</p>
                  {track.artists.length > 0 && (
                    <p className="mt-1 text-sm text-muted">{track.artists.map(({ name }) => name).join(", ")}</p>
                  )}
                </div>
              </div>
            ) : undefined}
          />
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        noValidate
        hidden={previewing}
        className="story-form relative z-10 mt-6 rounded-2xl border border-line bg-surface p-5 sm:p-7"
      >
        <div className="space-y-5">
          <div>
            <label
              htmlFor="message"
              className="block text-sm font-medium text-ink"
            >
              Message
            </label>
            <div className="relative mt-2">
              <div
                ref={overlayRef}
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-px top-px z-[1] overflow-hidden rounded-lg text-transparent"
              >
                <div className="whitespace-pre-wrap break-words px-3 py-3 text-base leading-6">
                  {renderMessageOverlay(message, tokens)}
                </div>
              </div>
              <textarea
                ref={messageRef}
                id="message"
                disabled={!ready}
                rows={7}
                maxLength={MAX_DRAFT_LENGTH}
                required
                placeholder="Write your note. Add #tags to group it (optional)."
                aria-invalid={messageError ? true : undefined}
                aria-describedby={messageError ? "message-error" : undefined}
                aria-autocomplete="list"
                aria-controls={commandSuggestion ? "message-command-list" : tagMenu ? "message-tag-list" : undefined}
                aria-activedescendant={
                  commandSuggestion
                    ? `message-command-${commandSuggestion.command}`
                    : tagMenu && tagSuggestions.length
                      ? `message-tag-${tagSuggestions[0].key}`
                      : undefined
                }
                className="relative z-0 block w-full resize-y rounded-lg border border-line bg-surface-raised px-3 py-3 text-base leading-6 text-ink caret-ink selection:bg-accent/20 selection:text-ink transition-colors placeholder:text-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30"
                value={message}
                onBlur={() => {
                  setCommandSuggestion(null);
                  setTagMenu(null);
                }}
                onChange={(event) => {
                  const { value, selectionStart } = event.currentTarget;
                  changeMessage(value);
                  updateCommandSuggestion(value, selectionStart);
                }}
                onScroll={(event) => {
                  const textarea = event.currentTarget;
                  if (commandSuggestion || tagMenu) {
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
              {commandErrorStart !== undefined && (
                <p
                  key={messageError}
                  ref={commandErrorRef}
                  id="message-error"
                  role="alert"
                  className="command-error-bubble motion-safe:animate-[story-reveal_180ms_ease-out_both]"
                >
                  {messageError}
                </p>
              )}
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
            <p className={`mt-1 text-right text-xs ${overLimit ? "text-danger" : "text-muted"}`} aria-live="polite">
              {draft.messageLength} / {MAX_STORY_LENGTH} characters
            </p>
            {messageError && commandErrorStart === undefined && (
              <p id="message-error" role="alert" className="mt-1 text-sm text-danger">{messageError}</p>
            )}
          </div>

          <div>
            <label htmlFor="song" className="block text-sm font-medium text-ink">
              Song
            </label>
            <SearchBar
              invalid={Boolean(songError)}
              setSelected={(option) => {
                setSelectedTrack(option);
                setShowVerification(false);
                setSubmitError(null);
              }}
            />
            {songError && (
              <p id="song-error" role="alert" className="mt-1 text-sm text-danger">{songError}</p>
            )}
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

        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="submit"
            disabled={!ready}
            className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-accent-strong px-5 text-sm font-medium text-on-accent transition-colors hover:bg-accent-hover disabled:cursor-wait disabled:opacity-60 sm:flex-none"
          >
            Share story
            <Send size={16} aria-hidden="true" />
          </button>
          <button
            ref={previewButtonRef}
            type="button"
            onClick={openPreview}
            disabled={!ready}
            className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-lg border border-line px-5 text-sm font-medium text-ink transition-colors hover:bg-surface-raised disabled:cursor-wait disabled:opacity-60 sm:flex-none"
          >
            Preview
            <Eye size={16} aria-hidden="true" />
          </button>
        </div>
        <p className="mt-4 text-xs leading-5 text-muted">
          By sharing, you agree to the <Link className="underline" href="/terms">Terms</Link>. See our <Link className="underline" href="/privacy">Privacy Policy</Link>.
        </p>
      </form>
    </main>
  );

  return (
    <>
      {previewing && (
        <aside
          ref={previewBannerRef}
          tabIndex={-1}
          aria-label="Story preview"
          aria-describedby="story-preview-note"
          className="story-card-enter relative z-10 w-full bg-accent-strong text-xs text-on-accent outline-none sm:text-sm"
        >
          <div className="mx-auto grid w-full max-w-6xl grid-cols-[2.75rem_minmax(0,1fr)_2.75rem] items-center gap-x-1 px-1 py-1 sm:gap-x-2 sm:px-6 lg:px-8">
            <div className="col-start-2 row-start-1 flex items-center justify-center gap-x-1 whitespace-nowrap text-center sm:gap-x-2">
              <p id="story-preview-note"><span className="max-[360px]:hidden">This is a </span><span className="max-[360px]:capitalize">preview.</span></p>
              <button
                type="button"
                onClick={closePreview}
                className="inline-flex min-h-9 items-center rounded-sm font-medium underline underline-offset-2 hover:no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current"
              >
                Go back to editing
              </button>
            </div>
            <button
              type="button"
              onClick={closePreview}
              aria-label="Close preview"
              className="col-start-3 row-start-1 grid size-11 place-items-center rounded-md hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>
        </aside>
      )}
      {composer}
    </>
  );
}
