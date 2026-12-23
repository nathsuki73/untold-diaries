"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import StoryAmbience from "@/components/StoryAmbience";
import StoryShareButton from "@/components/StoryShareButton";
import StorySongPreview from "@/components/StorySongPreview";

type Submission = {
  id: number;
  name: string;
  message: string;
  from: string;
  track: string;
};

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

  if (loading) {
    return (
      <StatusPage
        title="Loading story"
        body="Just a moment…"
        loading
      />
    );
  }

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
      className="relative isolate mx-auto w-full max-w-4xl px-4 pb-20 pt-10 sm:px-6 lg:px-8 lg:pt-14"
    >
      <StoryAmbience trackId={submission.track} seed={submission.id} />

      <div className="relative z-10">
        <Link
          href="/browse"
          className="inline-flex min-h-11 items-center gap-2 text-sm text-muted transition-colors hover:text-ink"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          All stories
        </Link>

        <article className="mt-6 rounded-xl border border-line bg-surface p-6 sm:p-10">
          <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              {submission.name?.trim() ? (
                <>
                  <p className="text-sm text-muted">A note for</p>
                  <h1
                    id="story-title"
                    className="mt-1 break-words font-serif text-3xl tracking-[-0.02em] text-ink sm:text-4xl"
                  >
                    {submission.name}
                  </h1>
                </>
              ) : (
                <h1 id="story-title" className="font-serif text-3xl tracking-[-0.02em] text-ink sm:text-4xl">
                  An untold note
                </h1>
              )}
              <p className="mt-3 text-sm leading-6 text-muted">
                {submission.track
                  ? "A note shared through Untold Diaries, paired with a song."
                  : "A note shared through Untold Diaries."}
              </p>
            </div>

            <StoryShareButton
              storyId={submission.id}
              recipient={submission.name}
              message={submission.message}
              sender={submission.from}
              track={submission.track}
            />
          </header>

          <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(280px,340px)] lg:items-start">
            <div>
              <p className="whitespace-pre-wrap break-words font-serif text-lg leading-8 text-ink">
                {submission.message}
              </p>

              {submission.from && (
                <p className="mt-6 text-sm text-muted">
                  From{" "}
                  <span className="font-medium text-ink">
                    {submission.from}
                  </span>
                </p>
              )}
            </div>

            {submission.track && (
              <StorySongPreview trackId={submission.track} />
            )}
          </div>
        </article>
      </div>
    </main>
  );
};

export default ViewClient;
