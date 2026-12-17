import { CollectionSkeleton } from "@/components/skeletons";

// Shown the moment this page is tapped, while the server checks the session and loads the data
export default function Loading() {
  return <CollectionSkeleton />;
}
