"use client";

import { useEffect, useState } from "react";
import { Pause, Play } from "lucide-react";
import BrowseStoryCard from "@/components/BrowseStoryCard";
import { withTrackInfo, type Submission, type SubmissionWithTrack } from "@/lib/tracks";

type Song = Pick<SubmissionWithTrack, "trackArtists" | "trackName" | "trackImage">;

export default function Carousel({ initialItems }: { initialItems: Submission[] }) {
  const [paused, setPaused] = useState(false);
  const [songs, setSongs] = useState<Record<string, Song>>({});
  const rows = [0, 1].map(parity => initialItems.filter((_, i) => i % 2 === parity));

  useEffect(() => {
    let cancelled = false;
    const tracks = [...new Set(initialItems.map(item => item.track).filter((id): id is string => !!id))];
    async function loadSongs() {
      while (!cancelled && tracks.length) {
        const track = tracks.shift()!;
        const [{ trackName, trackArtists, trackImage }] = await withTrackInfo([{ id: 0, track }]);
        if (!cancelled) setSongs(previous => ({ ...previous, [track]: { trackName, trackArtists, trackImage } }));
      }
    }
    const timer = setTimeout(() => {
      for (let i = 0; i < 4; i++) void loadSongs();
    }, 0);
    return () => {
      clearTimeout(timer);
      cancelled = true;
    };
  }, [initialItems]);

  return (
    <div className="relative" role="region" aria-label="Story carousel">
      <button
        type="button"
        className="shelf-toggle absolute -top-16 right-32 grid size-11 place-items-center rounded-full text-muted hover:bg-surface-raised"
        aria-label={paused ? "Resume stories" : "Pause stories"}
        onClick={() => setPaused(!paused)}
      >
        {paused ? <Play size={16} /> : <Pause size={16} />}
      </button>
      <div className="story-carousel-viewport space-y-4 w-full" data-paused={paused}>
        {rows.map((row, index) => (
          <div key={index} className="shelf-row">
            <div className={`flex w-max ${index === 0 ? "animate-scroll-left" : "animate-scroll-right"}`}>
              {[...row, ...row].map((item, i) => {
                const song = item.track ? songs[item.track] : undefined;
                const duplicate = i >= row.length;
                return (
                  <div key={i} className="diary-card mr-4" data-copy={duplicate}>
                    <BrowseStoryCard story={{ ...item, ...song }} compact duplicate={duplicate} pending={!!item.track && !song} />
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
