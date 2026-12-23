export default function StoryLoading() {
  return (
    <main id="main" className="mx-auto max-w-4xl px-4 py-16 sm:px-8">
      <div role="status" aria-label="Loading story" className="rounded-2xl border border-line bg-surface p-6 sm:p-10">
        <div className="skeleton mb-10 h-10 w-1/3" />
        <div className="skeleton mb-4 h-5" />
        <div className="skeleton mb-4 h-5 w-4/5" />
        <div className="skeleton h-5 w-1/2" />
      </div>
    </main>
  );
}
