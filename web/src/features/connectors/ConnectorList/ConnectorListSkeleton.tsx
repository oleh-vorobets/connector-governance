import { Skeleton, TableSkeleton } from '@/components/ui/Skeleton';

export function ConnectorListSkeleton() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-3">
        <Skeleton className="h-10 w-full sm:w-72" />
        <Skeleton className="h-10 w-72" />
      </div>
      <TableSkeleton columns={[30, 20, 11, 27, 12]} rows={10} />
    </div>
  );
}
