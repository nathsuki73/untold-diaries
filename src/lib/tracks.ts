export interface Submission {
  id: number;
  name?: string;
  message?: string;
  track?: string | null;
  track_name?: string | null;
  track_artists?: string[] | null;
  track_image?: string | null;
  tag?: string | null;
  tag_key?: string | null;
}

export interface SubmissionWithTrack extends Submission {
  trackName?: string;
  trackArtists?: string[];
  trackImage?: string;
}

export type TrackMetadata = Pick<SubmissionWithTrack, "trackName" | "trackArtists" | "trackImage">;

export function savedTrackInfo(item: Submission, fallback?: TrackMetadata): TrackMetadata {
  const artists = item.track_artists?.map((artist) => artist.trim()).filter(Boolean);
  return {
    trackName: item.track_name?.trim() || fallback?.trackName,
    trackArtists: artists?.length ? artists : fallback?.trackArtists,
    trackImage: item.track_image?.trim() || fallback?.trackImage,
  };
}

export function needsTrackInfo(item: Submission) {
  const { trackName, trackArtists, trackImage } = savedTrackInfo(item);
  return Boolean(item.track && (!trackName || !trackArtists?.length || !trackImage));
}

export async function fetchTrackInfo(trackId: string, signal?: AbortSignal): Promise<TrackMetadata> {
  try {
    const res = await fetch(`/api/spotify/get?id=${encodeURIComponent(trackId)}`, {
      cache: "no-store",
      signal,
    });
    if (!res.ok) return {};
    const data = await res.json();
    return {
      trackName: data.name,
      trackArtists: Array.isArray(data.artists) ? data.artists : [],
      trackImage: data.image,
    };
  } catch {
    return {};
  }
}

export async function withTrackInfo(
  items: Submission[]
): Promise<SubmissionWithTrack[]> {
  const lookups = new Map<string, Promise<TrackMetadata>>();
  return Promise.all(
    items.map(async (item) => {
      if (!item.track || !needsTrackInfo(item)) {
        return { ...item, ...savedTrackInfo(item) };
      }
      let lookup = lookups.get(item.track);
      if (!lookup) {
        lookup = fetchTrackInfo(item.track);
        lookups.set(item.track, lookup);
      }
      return { ...item, ...savedTrackInfo(item, await lookup) };
    })
  );
}
