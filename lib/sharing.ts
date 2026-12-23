// What a user lets friends see (profiles columns, migrations/007_friend_garage.sql). All off by default.
export const SHARE_KEYS = ["share_listed", "share_wishlist", "share_collection"] as const;
export type ShareKey = (typeof SHARE_KEYS)[number];
export type Sharing = Record<ShareKey, boolean>;
