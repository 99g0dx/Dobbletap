import { Skeleton } from "../ui/skeleton";

export function StatCardSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="bg-white/[0.02] border border-white/[0.06] rounded-xl p-5"
        >
          <div className="flex items-center gap-2 mb-3">
            <Skeleton className="w-4 h-4 rounded bg-white/[0.06]" />
            <Skeleton className="h-3 w-20 bg-white/[0.06]" />
          </div>
          <Skeleton className="h-7 w-24 bg-white/[0.06]" />
        </div>
      ))}
    </div>
  );
}

export function MetricCardSkeleton({ count = 5 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="bg-white/[0.02] border border-white/[0.06] rounded-xl p-4"
        >
          <div className="flex items-center gap-2 mb-2">
            <Skeleton className="w-9 h-9 rounded-lg bg-white/[0.06]" />
            <Skeleton className="h-3 w-16 bg-white/[0.06]" />
          </div>
          <Skeleton className="h-6 w-20 bg-white/[0.06]" />
        </div>
      ))}
    </div>
  );
}

export function TableRowSkeleton({ rows = 5, cols = 3 }: { rows?: number; cols?: number }) {
  return (
    <>
      {Array.from({ length: rows }).map((_, i) => (
        <tr key={i} className="border-b border-white/[0.04]">
          {Array.from({ length: cols }).map((_, j) => (
            <td key={j} className="px-4 py-3.5">
              {j === 0 ? (
                <div className="flex items-center gap-3">
                  <Skeleton className="w-10 h-10 rounded-full bg-white/[0.06]" />
                  <div className="space-y-1.5">
                    <Skeleton className="h-4 w-28 bg-white/[0.06]" />
                    <Skeleton className="h-3 w-36 bg-white/[0.06]" />
                  </div>
                </div>
              ) : (
                <Skeleton className="h-4 w-20 bg-white/[0.06]" />
              )}
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}

export function UserCardSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="bg-white/[0.04] border border-white/[0.08] rounded-2xl overflow-hidden"
        >
          <div className="p-4">
            <div className="flex items-start gap-3">
              <Skeleton className="w-11 h-11 rounded-xl bg-white/[0.06]" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-24 bg-white/[0.06]" />
                <div className="flex gap-1.5">
                  <Skeleton className="h-4 w-14 rounded-md bg-white/[0.06]" />
                  <Skeleton className="h-4 w-12 rounded-md bg-white/[0.06]" />
                </div>
                <Skeleton className="h-3 w-32 bg-white/[0.06]" />
              </div>
            </div>
            <div className="flex gap-2 mt-3 pt-3 border-t border-white/[0.06]">
              <Skeleton className="h-3 w-14 bg-white/[0.06]" />
              <Skeleton className="h-3 w-20 bg-white/[0.06]" />
            </div>
          </div>
          <div className="flex border-t border-white/[0.06] bg-black/[0.2]">
            <Skeleton className="h-9 flex-1 bg-white/[0.03]" />
            <Skeleton className="h-9 flex-1 bg-white/[0.03]" />
            <Skeleton className="h-9 flex-1 bg-white/[0.03]" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function RecentSignupsSkeleton({ count = 5 }: { count?: number }) {
  return (
    <div className="space-y-1">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="flex items-center justify-between py-2.5 border-b border-white/[0.04] last:border-0"
        >
          <div className="flex items-center gap-3">
            <Skeleton className="w-7 h-7 rounded-full bg-white/[0.06]" />
            <div className="space-y-1.5">
              <Skeleton className="h-4 w-24 bg-white/[0.06]" />
              <Skeleton className="h-3 w-32 bg-white/[0.06]" />
            </div>
          </div>
          <Skeleton className="h-3 w-16 bg-white/[0.06]" />
        </div>
      ))}
    </div>
  );
}

export function WithdrawalListSkeleton({ count = 3 }: { count?: number }) {
  return (
    <ul className="space-y-4">
      {Array.from({ length: count }).map((_, i) => (
        <li
          key={i}
          className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="space-y-2 flex-1">
            <Skeleton className="h-5 w-28 bg-white/[0.06]" />
            <Skeleton className="h-4 w-40 bg-white/[0.06]" />
            <Skeleton className="h-3 w-48 bg-white/[0.06]" />
          </div>
          <Skeleton className="h-10 w-32 rounded-lg bg-white/[0.06]" />
        </li>
      ))}
    </ul>
  );
}

export function FormSkeleton() {
  return (
    <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-6 space-y-6">
      <Skeleton className="h-6 w-32 bg-white/[0.06]" />
      {Array.from({ length: 3 }).map((_, i) => (
        <div key={i} className="space-y-2">
          <Skeleton className="h-4 w-40 bg-white/[0.06]" />
          <Skeleton className="h-10 w-32 rounded-lg bg-white/[0.06]" />
          <Skeleton className="h-3 w-56 bg-white/[0.06]" />
        </div>
      ))}
      <div className="pt-6 border-t border-white/[0.06]">
        <Skeleton className="h-10 w-36 rounded-lg bg-white/[0.06]" />
      </div>
    </div>
  );
}

export function PageHeaderSkeleton() {
  return (
    <div className="space-y-2">
      <Skeleton className="h-8 w-48 bg-white/[0.06]" />
      <Skeleton className="h-4 w-72 bg-white/[0.06]" />
    </div>
  );
}
