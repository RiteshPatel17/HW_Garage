// Chat messages, as the browser and the server both use them
import type { TradeCar } from "@/lib/trades";

export const MAX_MESSAGE = 1000; // also enforced in the database

export type ChatCar = Omit<TradeCar, "id">;
export type ChatMessage = { id: string; mine: boolean; at: string; body: string | null; car: ChatCar | null };
export type ChatPage = { messages: ChatMessage[]; more: boolean }; // oldest first; more: there are earlier ones

// Sent when a chat was read, so the count in the menu is asked for again
export const CHAT_READ = "hw-chat-read";
