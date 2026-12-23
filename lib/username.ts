// @username rules. The database checks the same rules (migrations/005_usernames.sql); these give
// instant feedback while typing.

export const USERNAME_MIN = 3;
export const USERNAME_MAX = 20;
export const USERNAME_CHANGE_DAYS = 30;

const RESERVED = new Set([
  "admin", "administrator", "mod", "moderator", "support", "help", "staff", "team", "official", "system",
  "root", "owner", "hwgarage", "hw_garage", "hotwheels", "hot_wheels", "mattel", "null", "undefined",
  "me", "you", "everyone", "profile", "settings", "dashboard", "collection", "wishlist", "news", "trade",
  "trades", "chat", "chats", "community", "api", "auth", "login", "signin", "signup", "privacy", "terms",
]);
const RUDE = /(fuck|shit|bitch|cunt|nigg|fagg|rape|porn|nazi|hitler|whore|slut|asshole|retard)/;

// What the user typed -> how it's stored: lowercase, spaces and dashes become _, other characters dropped
export const normalizeUsername = (raw: string) =>
  raw.trim().toLowerCase().replace(/^@/, "").replace(/[\s-]+/g, "_").replace(/[^a-z0-9_]/g, "").slice(0, USERNAME_MAX);

export type UsernameProblem = "format" | "reserved" | "rude" | "taken" | "missing" | `wait:${string}`;

export function usernameProblem(name: string): UsernameProblem | null {
  if (!/^[a-z0-9_]{3,20}$/.test(name)) return "format";
  if (RESERVED.has(name)) return "reserved";
  if (RUDE.test(name)) return "rude";
  return null;
}

export function usernameMessage(problem: UsernameProblem, name = ""): string {
  if (problem === "format")
    return name.length < USERNAME_MIN
      ? `At least ${USERNAME_MIN} characters.`
      : `Use ${USERNAME_MIN}–${USERNAME_MAX} letters, numbers or _.`;
  if (problem === "reserved") return "That name is reserved. Try another.";
  if (problem === "rude") return "Please pick a different name.";
  if (problem === "taken") return `@${name} is taken. Try another.`;
  if (problem === "missing") return "Your profile isn't ready yet. Sign out and back in, then try again.";
  const when = new Date(problem.slice(5));
  return `You can change your username again on ${when.toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" })}.`;
}

// A few names to offer, from the person's Google name: "Ritesh Patel" -> ritesh_patel, ritesh, riteshp…
export function usernameIdeas(fullName: string | null | undefined): string[] {
  const parts = (fullName ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
  const [first = "collector", last = ""] = parts;
  const n = () => String(10 + Math.floor(Math.random() * 90));
  const ideas = [
    last && `${first}_${last}`,
    first,
    last && `${first}${last[0]}`,
    `${first}_garage`,
    `${first}${n()}`,
    `${first}_hw${n()}`,
  ]
    .filter((s): s is string => !!s)
    .map(normalizeUsername)
    .filter((s) => usernameProblem(s) === null);
  return [...new Set(ideas)];
}
