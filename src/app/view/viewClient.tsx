"use client";

import StoryLoading from "./loading";
import StoryViewHeader from "@/components/StoryViewHeader";
import { useState, useEffect } from "react";
import StorySpotifyPlayer from "@/components/StorySpotifyPlayer";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import StoryAmbience from "@/components/StoryAmbience";
import StoryLetter from "@/components/StoryLetter";
import StoryShareButton from "@/components/StoryShareButton";
import type { SubmissionDetails } from "@/lib/submissions";
import { fetchTrackInfo, needsTrackInfo, savedTrackInfo, type TrackMetadata } from "@/lib/tracks";

type Submission = SubmissionDetails & TrackMetadata;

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

    const request = new AbortController();
    const { signal } = request;
    setLoading(true);
    fetch(`/api/submissions/${encodeURIComponent(id)}`, { signal })
      .then((res) => {
        if (!res.ok) throw new Error("Submission not found");
        return res.json();
      })
      .then((data: SubmissionDetails) => {
        if (signal.aborted) return;
        setSubmission({ ...data, ...savedTrackInfo(data) });
        setError(null);

        if (data.track && needsTrackInfo(data)) {
          void fetchTrackInfo(data.track, signal).then((fallback) => {
            if (!signal.aborted) {
              setSubmission({ ...data, ...savedTrackInfo(data, fallback) });
            }
          });
        }
      })
      .catch((err) => {
        if (signal.aborted) return;
        setError(err.message);
        setSubmission(null);
      })
      .finally(() => {
        if (!signal.aborted) setLoading(false);
      });

    return () => request.abort();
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
      <StoryAmbience artworkUrl={submission.trackImage} seed={submission.track || submission.id} />

      <div className="relative z-10">
        <StoryViewHeader />

        <StoryLetter
          createdAt={submission.created_at}
          recipient={submission.name}
          artworkUrl={submission.trackImage}
          message={submission.message}
          sender={submission.from}
          tags={submission.tags}
          actions={(
            <StoryShareButton
              storyId={submission.id}
              recipient={submission.name}
              message={submission.message}
              sender={submission.from}
              createdAt={submission.created_at}
              metadata={submission}
            />
          )}
          song={submission.track ? <StorySpotifyPlayer trackId={submission.track} metadata={submission} /> : undefined}
        />
      </div>
    </main>
  );
};

export default ViewClient;
