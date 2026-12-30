import { Bar } from "@/components/skeletons";

export default function Loading() {
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Bar className="h-11 w-48" />
      <Bar className="h-[60dvh] w-full rounded-2xl" />
    </div>
  );
}
