import { NextRequest, NextResponse } from "next/server";
import { createSubmission, listSubmissions } from "@/lib/submissions";
import { resolveTag, TagStorageUnavailableError } from "@/lib/tags";
import { normalizeTag, tagKey } from "@/lib/tagUtils";
import { verifyTurnstile } from "@/lib/turnstile";
import { isValidTrackId } from "@/lib/spotify";
import { countStoryCharacters, MAX_STORY_LENGTH, STORY_LENGTH_ERROR } from "@/lib/storyMessage";

const MAX_NAME_LENGTH = 100;

// GET /api/submissions?page=1&page_size=12&tag=LSPU — newest first, one page
// at a time, optionally limited to one group.
export async function GET(req: NextRequest) {
  const params = req.nextUrl.searchParams;
  const page = Math.max(1, parseInt(params.get("page") ?? "1", 10) || 1);
  const pageSize = Math.min(
    50,
    Math.max(1, parseInt(params.get("page_size") ?? "12", 10) || 12)
  );
  const rawTag = params.get("tag");
  const tag = rawTag ? normalizeTag(rawTag) : null;
  if (rawTag && !tag)
    return NextResponse.json({ error: "Invalid group tag" }, { status: 400 });

  try {
    return NextResponse.json(await listSubmissions(page, pageSize, tag));
  } catch (err) {
    console.error("Failed to list submissions:", err);
    return NextResponse.json({ error: "Failed to load stories" }, { status: 500 });
  }
}

// POST /api/submissions — saves a new story after checking the captcha.
export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  if (!body || typeof body !== "object" || Array.isArray(body))
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  if ([body.name, body.from].some((value) => value != null && typeof value !== "string"))
    return NextResponse.json({ error: "Use one recipient and one sender at most." }, { status: 400 });

  const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");
  const name = text(body.name);
  const message = text(body.message);
  const from = text(body.from);
  const track = text(body.track);
  const captcha = text(body.captcha);
  const rawTags = Array.isArray(body.tags) ? body.tags : body.tag ? [body.tag] : [];
  const tags = [...new Map(rawTags.map((value) => {
    const tag = normalizeTag(value);
    return [tag?.toLowerCase() ?? "", tag];
  }).filter((entry): entry is [string, string] => Boolean(entry[0] && entry[1]))).values()];
  if (rawTags.some((value) => typeof value !== "string" || (text(value) && !normalizeTag(value))))
    return NextResponse.json({ error: "Use valid group tags." }, { status: 400 });

  if (!message)
    return NextResponse.json(
      { error: "Please add a message." },
      { status: 400 }
    );
  if (name.length > MAX_NAME_LENGTH || from.length > MAX_NAME_LENGTH)
    return NextResponse.json(
      { error: `Names can be at most ${MAX_NAME_LENGTH} characters.` },
      { status: 400 }
    );
  if (countStoryCharacters(message) > MAX_STORY_LENGTH)
    return NextResponse.json(
      { error: STORY_LENGTH_ERROR },
      { status: 400 }
    );
  if (!track)
    return NextResponse.json({ error: "Choose a song for your story." }, { status: 400 });
  if (!isValidTrackId(track))
    return NextResponse.json({ error: "Invalid song." }, { status: 400 });
  if (!captcha || !(await verifyTurnstile(captcha)))
    return NextResponse.json(
      { error: "Captcha verification failed. Please try again." },
      { status: 403 }
    );

  try {
    const resolvedTags = await Promise.all(tags.map((tag) => resolveTag(tag, tagKey(tag))));
    const id = await createSubmission({
      name,
      message,
      from: from || null,
      track,
      trackName: text(body.trackName) || null,
      trackArtists: Array.isArray(body.trackArtists) ? body.trackArtists.filter((value): value is string => typeof value === "string").map((value) => value.trim()).filter(Boolean) : [],
      trackImage: text(body.trackImage) || null,
      tags: resolvedTags,
    });
    return NextResponse.json({ id, tags: resolvedTags.map((tag) => tag.tag) });
  } catch (err) {
    console.error("Failed to save submission:", err);
    if (err instanceof TagStorageUnavailableError)
      return NextResponse.json(
        { error: "Group tags aren’t available yet. Please try again later." },
        { status: 503 }
      );
    return NextResponse.json(
      { error: "Couldn't save your story. Please try again." },
      { status: 500 }
    );
  }
}
