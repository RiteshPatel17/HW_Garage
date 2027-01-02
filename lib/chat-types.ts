// Chat messages, as the browser and the server both use them
import type { TradeCar } from "@/lib/trades";

export const MAX_MESSAGE = 1000; // private; both limits are also enforced in the database
export const MAX_POST = 500; // community

export type ChatCar = Omit<TradeCar, "id">;
export type ChatMessage = {
  id: string;
  mine: boolean;
  at: string;
  body: string | null;
  car?: ChatCar | null; // private chat only
  // community only
  username?: string;
  avatar?: string | null;
  hidden?: boolean; // yours, reported and waiting for an admin
};
export type ChatPage = { messages: ChatMessage[]; more: boolean }; // oldest first; more: there are earlier ones
export type CommunityPage = ChatPage & { me: { agreed: boolean; muted: boolean; muted_until: string | null; admin: boolean } };

// Sent when a chat was read, so the count in the menu is asked for again
export const CHAT_READ = "hw-chat-read";
