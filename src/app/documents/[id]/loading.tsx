import { Skeleton } from '@/components/ui/skeleton';

export default function Loading() {
  return (
    <div className="min-h-screen bg-background" aria-busy="true" aria-label="Loading document">
      <div className="flex h-14 items-center gap-3 border-b border-border bg-card px-4 sm:px-6">
        <Skeleton className="h-8 w-28" />
        <Skeleton className="mx-auto h-4 w-40" />
        <Skeleton className="h-8 w-20" />
      </div>
      <div className="border-b border-border bg-card">
        <div className="mx-auto flex h-11 max-w-5xl items-center gap-2 px-4 sm:px-6">
          {Array.from({ length: 10 }).map((_, index) => (
            <Skeleton key={index} className="h-7 w-7" />
          ))}
        </div>
      </div>
      <div className="mx-auto w-full max-w-[860px] px-3 pb-24 pt-6 sm:px-6 sm:pt-8">
        <div className="rounded-xl border border-border/70 bg-card px-6 py-10 shadow-paper sm:px-14 sm:py-12">
          <Skeleton className="h-10 w-2/3" />
          <Skeleton className="mt-3 h-3.5 w-56" />
          <div className="mt-8 space-y-3">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-11/12" />
            <Skeleton className="h-4 w-4/5" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-2/3" />
          </div>
        </div>
      </div>
    </div>
  );
}
