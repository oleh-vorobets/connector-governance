import { Skeleton, TableSkeleton } from '@/components/ui/Skeleton';

export function ComputerListSkeleton() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4">
        <Skeleton className="h-10 w-full max-w-md" />
        <Skeleton className="h-10 w-full max-w-xs" />
      </div>
      <TableSkeleton columns={[25, 21, 14, 14, 15, 11]} />
    </div>
  );
}
