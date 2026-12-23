import { NextResponse } from "next/server";
import { getTrackPreviewInfo } from "@/lib/spotifyPreviewLookup";
import { isValidTrackId } from "@/lib/spotify";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const trackId = new URL(req.url).searchParams.get("id");

  if (!trackId)
    return NextResponse.json({ error: "Missing track ID" }, { status: 400 });

  if (!isValidTrackId(trackId))
    return NextResponse.json({ error: "Invalid track ID" }, { status: 400 });

  const track = await getTrackPreviewInfo(trackId);
  if (!track)
    return NextResponse.json(
      { error: "Failed to fetch track" },
      { status: 502 }
    );

  return NextResponse.json(track, {
    headers: {
      "Cache-Control": "public, max-age=300, stale-while-revalidate=86400",
    },
  });
}
