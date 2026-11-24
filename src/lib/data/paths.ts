// Phase 1 Firestore layout (temporary; Phase 2 moves to teams/projects). Only change it here.

export interface ConversationRef {
  uid: string;
  conversationId: string;
}

export const paths = {
  users: () => "users",
  user: (uid: string) => `users/${uid}`,
  conversations: (uid: string) => `users/${uid}/conversations`,
  conversation: ({ uid, conversationId }: ConversationRef) =>
    `users/${uid}/conversations/${conversationId}`,
  messages: (ref: ConversationRef) => `${paths.conversation(ref)}/messages`,
  message: (ref: ConversationRef, messageId: string) => `${paths.messages(ref)}/${messageId}`,
};
