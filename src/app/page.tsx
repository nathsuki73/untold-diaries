import Image from "@/components/FadeImage";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight } from "lucide-react";
import Carousel from "@/components/carousel/Carousel";
import { randomSubmissions } from "@/lib/submissions";

export const dynamic = "force-dynamic";
export const metadata = { alternates: { canonical: "/" } };

async function Diaries() {
  try {
    const stories = await randomSubmissions(24);
    return stories.length ? <Carousel initialItems={stories} /> : <p>Be the first to leave a note.</p>;
  } catch {
    return <p role="status">Stories couldn’t load. Please try again later.</p>;
  }
}

function ShelfSkeleton() {
  return (
    <div role="status" aria-label="Loading stories" className="grid grid-flow-col grid-rows-2 gap-4 overflow-hidden">
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i} className="diary-card rounded-xl border border-line bg-surface p-5">
          <div className="skeleton h-7 w-1/2" />
          <div className="skeleton mt-6 h-4" />
          <div className="skeleton mt-2 h-4 w-4/5" />
          <div className="skeleton mt-16 h-10" />
        </div>
      ))}
    </div>
  );
}

export default function Home() {
  return (
    <main id="main" className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
      <section className="hero">
        <div>
          <h1 className="font-serif">
            No names. No judgements.<br />
            Just <em className="text-accent">untold truths</em>.
          </h1>
          <p className="mt-5 max-w-[32rem] text-base leading-7 text-muted lg:mt-7 lg:text-lg lg:leading-8">
            Share an anonymous note and pair it with a song, or read the letters other people have left behind.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/submit" className="diary-button">Share your story</Link>
            <Link href="/browse" className="diary-button secondary">Browse stories</Link>
          </div>
        </div>
        <Image src="/kit/hero-letter.webp" width={1000} height={800} priority sizes="(max-width: 760px) 280px, 480px" alt="" />
      </section>

      <section className="border-y border-line py-8 lg:py-12" aria-label="Featured stories">
        <div className="mb-5 flex items-center justify-between gap-2">
          <h2 className="font-serif text-2xl tracking-tight sm:text-4xl">From the diaries</h2>
          <Link href="/browse" className="inline-flex min-h-11 items-center gap-1 text-sm text-accent hover:text-ink sm:gap-3 sm:text-base">
            Browse all <ArrowRight size={17} aria-hidden="true" />
          </Link>
        </div>
        <Suspense fallback={<ShelfSkeleton />}><Diaries /></Suspense>
      </section>

      <section className="invitation">
        <Image src="/kit/journal.webp" width={210} height={190} alt="" />
        <div>
          <h2 className="font-serif text-4xl tracking-tight sm:text-5xl">What’s still <em className="text-accent">unsaid?</em></h2>
          <Link href="/submit" className="diary-button mt-6">Share your story <ArrowRight size={16} /></Link>
        </div>
        <Image src="/kit/paper-plane.webp" width={210} height={190} alt="" />
      </section>
    </main>
  );
}
