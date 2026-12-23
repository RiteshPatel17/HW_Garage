import { Bar } from "@/components/skeletons";

export default function Loading() {
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Bar className="h-9 w-40" />
      <Bar className="h-44 w-full rounded-2xl" />
      <Bar className="h-40 w-full rounded-2xl" />
    </div>
  );
}
