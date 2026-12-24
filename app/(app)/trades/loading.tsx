import { Bar, HeaderSkeleton } from "@/components/skeletons";

export default function Loading() {
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <HeaderSkeleton />
      <Bar className="h-64 w-full rounded-2xl" />
      <Bar className="h-64 w-full rounded-2xl" />
    </div>
  );
}
