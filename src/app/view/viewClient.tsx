"use client";

import StoryLoading from "./loading";
import StoryViewHeader from "@/components/StoryViewHeader";
import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import StoryAmbience from "@/components/StoryAmbience";
import StoryLetter from "@/components/StoryLetter";
import StoryShareButton from "@/components/StoryShareButton";

type Submission = {
  id: number;
  name: string;
  message: string;
  from: string;
  track: string;
  tags?: string[];
};

type SpotifyEmbedController = {
  iframeElement?: HTMLIFrameElement;
  addListener: (event: string, handler: () => void) => void;
  play: () => void;
  destroy: () => void;
};

type SpotifyIframeApi = {
  createController: (
    element: HTMLElement,
    options: { width: number; height: number; uri: string },
    callback: (controller: SpotifyEmbedController) => void
  ) => void;
};

type SpotifyWindow = Window & {
  SpotifyIframeApi?: SpotifyIframeApi;
  onSpotifyIframeApiReady?: (api: SpotifyIframeApi) => void;
};

const COMPACT_SPOTIFY_HEIGHT = 152;

function createAutoplayEmbed(element: HTMLElement, trackId: string) {
  let disposed = false;
  let playbackStarted = false;
  let retriedOnReady = false;
  let controller: SpotifyEmbedController | null = null;
  const spotifyWindow = window as SpotifyWindow;
  const mount = document.createElement("div");
  mount.className = "h-full w-full";
  const target = document.createElement("div");
  mount.append(target);
  element.append(mount);

  const create = (api: SpotifyIframeApi) => {
    if (disposed) return;

    api.createController(
      target,
      {
        width: element.clientWidth,
        height: COMPACT_SPOTIFY_HEIGHT,
        uri: `spotify:track:${trackId}`,
      },
      (created) => {
        if (disposed) {
          created.destroy();
          return;
        }

        controller = created;
        const iframe = mount.querySelector("iframe") ?? created.iframeElement;
        if (iframe) {
          iframe.title = "Spotify player";
          iframe.setAttribute("loading", "eager");
          iframe.setAttribute(
            "allow",
            "autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
          );
        }

        created.addListener("playback_started", () => {
          playbackStarted = true;
        });
        created.addListener("ready", () => {
          if (disposed || playbackStarted || retriedOnReady) return;
          retriedOnReady = true;
          created.play();
        });
        if (!retriedOnReady && !playbackStarted) created.play();
      }
    );
  };

  const previous = spotifyWindow.onSpotifyIframeApiReady;
  const handler = (api: SpotifyIframeApi) => {
    previous?.(api);
    spotifyWindow.SpotifyIframeApi = api;
    create(api);
  };
  if (spotifyWindow.SpotifyIframeApi) {
    create(spotifyWindow.SpotifyIframeApi);
  } else {
    spotifyWindow.onSpotifyIframeApiReady = handler;
    const scriptId = "spotify-view-iframeapi-script";
    if (!document.getElementById("spotify-iframeapi-script") && !document.getElementById(scriptId)) {
      const script = document.createElement("script");
      script.id = scriptId;
      script.src = "https://open.spotify.com/embed/iframe-api/v1";
      script.async = true;
      document.head.appendChild(script);
    }
  }

  return () => {
    disposed = true;
    if (spotifyWindow.onSpotifyIframeApiReady === handler) {
      spotifyWindow.onSpotifyIframeApiReady = previous;
    }
    controller?.destroy();
    mount.remove();
  };
}

function StorySpotifyPlayer({ trackId }: { trackId: string }) {
  const playerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = playerRef.current;
    if (element) return createAutoplayEmbed(element, trackId);
  }, [trackId]);

  return (
    <div
      ref={playerRef}
      aria-label="Spotify player"
      className="w-full overflow-hidden rounded-xl [&_iframe]:block [&_iframe]:size-full! [&_iframe]:border-0"
      style={{ height: COMPACT_SPOTIFY_HEIGHT }}
    />
  );
}

function StatusPage({
  title,
  body,
  loading = false,
}: {
  title: string;
  body: string;
  loading?: boolean;
}) {
  return (
    <main
      id="main"
      className="mx-auto w-full max-w-2xl px-4 py-20 sm:px-6 lg:px-8"
    >
      <h1 className="font-serif text-3xl tracking-[-0.02em] text-ink">
        {title}
      </h1>
      <p
        role={loading ? "status" : undefined}
        className="mt-3 text-base leading-7 text-muted"
      >
        {body}
      </p>
      {!loading && (
        <Link
          href="/browse"
          className="mt-6 inline-flex min-h-11 items-center justify-center rounded-lg border border-line px-4 text-sm font-medium text-ink transition-colors hover:bg-surface-raised"
        >
          Browse stories
        </Link>
      )}
    </main>
  );
}

const ViewClient = () => {
  const searchParams = useSearchParams();
  const id = searchParams.get("id");

  const [submission, setSubmission] = useState<Submission | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;

    let cancelled = false;
    setLoading(true);
    fetch(`/api/submissions/${encodeURIComponent(id)}`)
      .then((res) => {
        if (!res.ok) throw new Error("Submission not found");
        return res.json();
      })
      .then((data) => {
        if (cancelled) return;
        setSubmission(data);
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err.message);
        setSubmission(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id]);

  if (!id) {
    return (
      <StatusPage
        title="No story selected"
        body="Open a story from the browse page to read it here."
      />
    );
  }

  if (loading) return <StoryLoading />;

  if (error) {
    return (
      <StatusPage
        title="Story not found"
        body="We couldn’t find that story. It may have been removed."
      />
    );
  }

  if (!submission) {
    return (
      <StatusPage
        title="Story not found"
        body="We couldn’t find that story. It may have been removed."
      />
    );
  }

  return (
    <main
      id="main"
      className="story-page relative isolate mx-auto w-full max-w-4xl px-4 pb-20 pt-10 sm:px-6 lg:px-8 lg:pt-14"
    >
      <StoryAmbience trackId={submission.track} seed={submission.id} />

      <div className="relative z-10">
        <StoryViewHeader />

        <StoryLetter
          recipient={submission.name}
          message={submission.message}
          sender={submission.from}
          tags={submission.tags}
          actions={(
            <StoryShareButton
              storyId={submission.id}
              recipient={submission.name}
              message={submission.message}
              sender={submission.from}
              track={submission.track}
            />
          )}
          song={submission.track ? <StorySpotifyPlayer trackId={submission.track} /> : undefined}
        />
      </div>
    </main>
  );
};

export default ViewClient;
