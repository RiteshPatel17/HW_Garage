// What people can open without an account (checked in lib/supabase/proxy.ts)
export const GUEST_HEADER = "x-hw-guest";

// Everything not listed here sends visitors to the landing page
const GUEST_PAGES = ["/dashboard", "/collection", "/wishlist", "/friends", "/trades", "/news", "/cars/new"];
// The car lists on Add a car. Scanning and toy number lookups stay for signed-in users: they cost more to run.
const GUEST_API = /^\/api\/catalog\/(years|\d{4})$/;

export const guestCanOpen = (path: string) => GUEST_PAGES.includes(path) || GUEST_API.test(path);
