export default function StoryLoading() {
  return (
    <main id="main" className="mx-auto w-full max-w-4xl px-4 pb-20 pt-10 sm:px-6 lg:px-8 lg:pt-14">
      <div role="status" aria-label="Loading story">
        <div className="flex h-11 items-center"><div className="skeleton h-4 w-24" /></div>
        <div className="mt-6 rounded-2xl border border-line bg-surface p-6 sm:p-10">
          <div className="flex items-start justify-between gap-3">
            <div className="skeleton h-10 w-1/3" />
            <div className="skeleton h-10 w-20" />
          </div>
          <div className="mt-8 space-y-4">
            <div className="skeleton h-5" />
            <div className="skeleton h-5 w-4/5" />
            <div className="skeleton h-5 w-1/2" />
          </div>
        </div>
      </div>
    </main>
  );
}
