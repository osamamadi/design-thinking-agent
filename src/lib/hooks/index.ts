// STUB (UI track). Re-exports mock hooks so the UI runs without Firebase.
// At merge the developer's real src/lib/hooks/index.ts replaces this file entirely;
// the exported names and signatures (see src/lib/types.ts) must stay identical:
//   AuthProvider, useAuth, useConversations, useConversation(id), useChat(conversationId)
export { AuthProvider, useAuth } from "@/lib/mock/auth";
export { useConversations, useConversation } from "@/lib/mock/conversations";
export { useChat } from "@/lib/mock/chat";
