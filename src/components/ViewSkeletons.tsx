import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

const BOARD_COLUMN_CARD_COUNTS = [3, 2, 1];

function TopicCardSkeleton() {
  return (
    <div className="flex flex-col gap-3 rounded-lg border p-3">
      <Skeleton className="h-4 w-4/5" />
      <Skeleton className="h-3 w-3/5" />
      <div className="flex items-center justify-between pt-1">
        <Skeleton className="size-6 rounded-full" />
        <Skeleton className="h-5 w-10 rounded-full" />
      </div>
    </div>
  );
}

/** Three board columns with card placeholders, used while topics load. */
export function BoardSkeleton() {
  return (
    <output
      aria-label="Loading board"
      className="grid flex-1 grid-cols-1 gap-4 overflow-hidden p-4 md:grid-cols-3"
    >
      {BOARD_COLUMN_CARD_COUNTS.map((cardCount, columnIndex) => (
        <div key={columnIndex} className="flex flex-col gap-3 rounded-xl border p-3">
          <div className="flex items-center justify-between pb-1">
            <Skeleton className="h-5 w-28" />
            <Skeleton className="h-5 w-6 rounded-full" />
          </div>
          {Array.from({ length: cardCount }, (_, cardIndex) => (
            <TopicCardSkeleton key={cardIndex} />
          ))}
        </div>
      ))}
    </output>
  );
}

/** Rows with an avatar or icon, a title and a meta line. Used by history, feedback and changelog lists. */
export function ListSkeleton({ rows = 5, className }: { rows?: number; className?: string }) {
  return (
    <output aria-label="Loading" className={cn('flex flex-col gap-3', className)}>
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="flex items-center gap-4 rounded-lg border p-4">
          <Skeleton className="size-10 shrink-0 rounded-lg" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-3 w-1/3" />
          </div>
          <Skeleton className="h-6 w-16 rounded-full" />
        </div>
      ))}
    </output>
  );
}

/** Stat tiles and two chart blocks, used while reports load. */
export function ReportsSkeleton() {
  return (
    <output aria-label="Loading reports" className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((tile) => (
          <div key={tile} className="flex flex-col gap-2 rounded-xl border p-4">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-7 w-16" />
          </div>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Skeleton className="h-64 rounded-xl" />
        <Skeleton className="h-64 rounded-xl" />
      </div>
    </output>
  );
}

/** Avatar rows for the participants list in the right sidebar. */
export function ParticipantsSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <output aria-label="Loading participants" className="flex flex-col gap-2 px-2">
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="flex items-center gap-2 py-1">
          <Skeleton className="size-6 rounded-full" />
          <Skeleton className="h-3 flex-1" />
          <Skeleton className="h-4 w-5 rounded-full" />
        </div>
      ))}
    </output>
  );
}

/** Label and input placeholders for a settings form. */
export function FormSkeleton({ fields = 3 }: { fields?: number }) {
  return (
    <output aria-label="Loading settings" className="flex flex-col gap-6">
      {Array.from({ length: fields }, (_, index) => (
        <div key={index} className="flex flex-col gap-2">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-3 w-2/3" />
        </div>
      ))}
    </output>
  );
}
