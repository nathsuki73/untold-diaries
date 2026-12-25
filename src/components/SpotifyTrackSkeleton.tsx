type SpotifyTrackSkeletonProps = {
  variant?: "player" | "result" | "compact-result" | "picker";
  expanded?: boolean;
  label?: string;
};

const artworkSizes = {
  player: "size-14",
  result: "size-11",
  "compact-result": "size-9",
  picker: "size-6",
};

export default function SpotifyTrackSkeleton({
  variant = "result",
  expanded = false,
  label = "Loading Spotify",
}: SpotifyTrackSkeletonProps) {
  const isPlayer = variant === "player";

  return (
    <div role="status" aria-label={label} className="h-full">
      <div
        aria-hidden="true"
        className={`flex h-full min-w-0 items-center gap-3 ${isPlayer ? "px-3" : ""}`}
      >
        <div className={`skeleton spotify-skeleton-part shrink-0 ${artworkSizes[variant]} ${expanded ? "@min-[420px]:size-[120px]" : ""}`} />
        <div className="min-w-0 flex-1 space-y-2">
          <div className="skeleton spotify-skeleton-part h-3 w-3/4 max-w-52" />
          <div className="skeleton spotify-skeleton-part h-2.5 w-2/5 max-w-32" />
          {expanded && (
            <div className="skeleton spotify-skeleton-part hidden h-1 w-full @min-[420px]:block" />
          )}
        </div>
        {isPlayer && <div className="skeleton spotify-skeleton-part size-11 shrink-0 rounded-full" />}
      </div>
    </div>
  );
}
