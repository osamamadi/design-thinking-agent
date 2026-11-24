// Single import point for pages: real hooks backed by Firebase + /api/chat.
// (During the parallel phase the ui-designer had a mock stub here; this file replaces it.)
export { AuthProvider, useAuth } from "./auth";
export { useConversation, useConversations } from "./conversations";
export { useChat } from "./chat";
export { newId as newConversationId } from "@/lib/ids";
