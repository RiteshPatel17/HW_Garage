import { EmptyState, Logo } from "@/components/ui";

// Any URL that doesn't match a page
export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="mx-auto flex h-16 w-full max-w-6xl items-center px-4 sm:px-6">
        <Logo href="/" />
      </header>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-12">
        <EmptyState title="Page not found" text="That page doesn't exist." href="/" cta="Go to your garage" />
      </main>
    </div>
  );
}
