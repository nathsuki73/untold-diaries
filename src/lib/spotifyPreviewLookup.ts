import spotifyPreviewFinder from "spotify-preview-finder";
import { getTrackById, type TrackInfo } from "@/lib/spotify";

const PREVIEW_TTL_MS = 24 * 60 * 60 * 1000;
const NO_PREVIEW_TTL_MS = 5 * 60 * 1000;

const previewCache = new Map<
  string,
  { previewUrl: string | null; expires: number }
>();

function isSpotifyPreviewUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname === "p.scdn.co";
  } catch {
    return false;
  }
}

async function findPreviewUrl(track: TrackInfo) {
  const result = track.artists[0]
    ? await spotifyPreviewFinder(track.name, track.artists[0], 5)
    : await spotifyPreviewFinder(track.name, 5);

  const match = result.results?.find((candidate) => candidate.trackId === track.id);
  return (
    match?.previewUrls?.find((previewUrl) => isSpotifyPreviewUrl(previewUrl)) ??
    null
  );
}

export async function getTrackPreviewInfo(trackId: string) {
  const track = await getTrackById(trackId);
  if (!track || track.previewUrl) return track;

  const cached = previewCache.get(trackId);
  if (cached && cached.expires > Date.now()) {
    return { ...track, previewUrl: cached.previewUrl };
  }

  try {
    const previewUrl = await findPreviewUrl(track);
    previewCache.set(trackId, {
      previewUrl,
      expires: Date.now() + (previewUrl ? PREVIEW_TTL_MS : NO_PREVIEW_TTL_MS),
    });
    return { ...track, previewUrl };
  } catch (error) {
    console.error("Spotify preview lookup failed:", error);
    previewCache.set(trackId, {
      previewUrl: null,
      expires: Date.now() + NO_PREVIEW_TTL_MS,
    });
    return track;
  }
}
