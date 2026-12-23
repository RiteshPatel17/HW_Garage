import { EmptyState } from "@/components/ui";

// Not friends, or no such user: the page doesn't say which
export default function GarageNotFound() {
  return (
    <EmptyState
      title="You can't see this garage"
      text="You can only open the garages of your friends. Check the username, or send them a friend request."
      href="/friends"
      cta="Back to friends"
    />
  );
}
