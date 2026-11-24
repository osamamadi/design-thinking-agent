// Single import point for pages: real hooks backed by Firebase + /api/chat.
export { AuthProvider, useAuth } from "./auth";
export { useConversation, useConversations } from "./conversations";
export { useChat } from "./chat";
export { newId as newConversationId } from "@/lib/ids";
