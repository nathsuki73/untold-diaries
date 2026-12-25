import { normalizeTag } from "./tagUtils";

export const MAX_STORY_LENGTH = 1000;
export const STORY_LENGTH_ERROR = `Keep your message to ${MAX_STORY_LENGTH} characters or fewer.`;

export function countStoryCharacters(message: string) {
  return Array.from(message).length;
}

export type MessageCommand = "to" | "from";

type StoryToken = { start: number; end: number } & (
  | { kind: "command"; command: MessageCommand; name: string; unclosedQuote: boolean }
  | { kind: "tag"; label: string }
);

export function scanStoryTokens(value: string): StoryToken[] {
  const tokens: StoryToken[] = [];
  const tokenPattern = /(?:^|\s)(?:(to|from):|#([\p{L}\p{N}_-]{1,60})(?=\s|$))/giu;
  // A name stays on the command's line and cannot begin with another command.
  const namePattern = /[^\S\r\n\u2028\u2029]*(?!(?:to|from):)(?:"([^"\r\n\u2028\u2029]*)"|(?!")([^\s#]+)|("[^"\r\n\u2028\u2029]*))/iy;

  for (let match = tokenPattern.exec(value); match; match = tokenPattern.exec(value)) {
    const start = tokenPattern.lastIndex - match[0].trimStart().length;
    if (match[2]) {
      tokens.push({ kind: "tag", start, end: tokenPattern.lastIndex, label: match[2] });
      continue;
    }

    namePattern.lastIndex = tokenPattern.lastIndex;
    const name = namePattern.exec(value);
    if (name) tokenPattern.lastIndex = namePattern.lastIndex;
    tokens.push({
      kind: "command",
      command: match[1].toLowerCase() as MessageCommand,
      start,
      end: tokenPattern.lastIndex,
      name: (name?.[1] ?? name?.[2] ?? "").trim(),
      unclosedQuote: Boolean(name?.[3]),
    });
  }
  return tokens;
}

export function parseStoryMessage(value: string, tokens = scanStoryTokens(value)) {
  const messageParts: string[] = [];
  let end = 0;
  for (const token of tokens) {
    messageParts.push(value.slice(end, token.start));
    end = token.end;
  }
  messageParts.push(value.slice(end));
  const message = messageParts.join(" ").replace(/\s+/g, " ").trim();
  const messageLength = countStoryCharacters(message);

  const counts = { to: 0, from: 0 };
  for (const token of tokens) {
    if (token.kind !== "command") continue;
    if (++counts[token.command] > 1) {
      return { ok: false, messageLength, duplicate: true, commandStart: token.start, error: `Use only one ${token.command}: command.` } as const;
    }
  }

  const names = { to: "", from: "" };
  const tags = new Map<string, string>();
  for (const token of tokens) {
    if (token.kind === "command") {
      if (token.unclosedQuote) {
        return { ok: false, messageLength, commandStart: token.start, error: `Close the quotation marks after ${token.command}:.` } as const;
      }
      if (!token.name.replace(/\p{Cf}/gu, "").trim()) {
        return { ok: false, messageLength, commandStart: token.start, error: `Add a value after ${token.command}: or remove the command.` } as const;
      }
      if (token.name.length > 100) {
        return { ok: false, messageLength, commandStart: token.start, error: `Keep the value after ${token.command}: to 100 characters or fewer.` } as const;
      }
      names[token.command] = token.name;
    } else {
      const tag = normalizeTag(token.label);
      if (tag) tags.set(tag.toLowerCase(), tag);
    }
  }

  if (messageLength > MAX_STORY_LENGTH) {
    return { ok: false, messageLength, limitExceeded: true, error: STORY_LENGTH_ERROR } as const;
  }
  if (!message.replace(/\p{Cf}/gu, "").trim()) {
    return { ok: false, messageLength, error: "Write a message." } as const;
  }
  return { ok: true, messageLength, story: { ...names, message, tags: [...tags.values()] } } as const;
}
