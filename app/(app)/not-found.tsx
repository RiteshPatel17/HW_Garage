import { EmptyState } from "@/components/ui";

// Shown inside the navbar layout, e.g. when a car was deleted or the link is wrong
export default function NotFound() {
  return (
    <EmptyState
      title="Car not found"
      text="It may have been deleted, or the link is wrong."
      href="/collection"
      cta="Back to collection"
    />
  );
}
