/**
 * ZQ-178: instant tab chrome while the destination RSC/stream resolves.
 * Soft-nav previously left the old tab visible until ~1s+ TTFB finished.
 */
export default function MainLoading() {
  return (
    <div
      data-tab-loading="true"
      className="mx-auto flex min-h-[50vh] w-full max-w-md flex-col gap-3 px-4 py-6"
      aria-busy="true"
      aria-label="加载中"
    >
      <div className="h-5 w-28 animate-pulse rounded bg-muted" />
      <div className="h-24 w-full animate-pulse rounded-lg bg-muted" />
      <div className="h-24 w-full animate-pulse rounded-lg bg-muted" />
      <div className="h-24 w-full animate-pulse rounded-lg bg-muted" />
    </div>
  );
}
