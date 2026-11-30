import { create } from 'zustand';

const dedupeMessages = (messages) => {
  const byIdentity = new Map();
  messages.forEach((message) => {
    const key = message.id || `${message.senderId}:${message.clientMessageId}`;
    byIdentity.set(key, message);
  });
  return [...byIdentity.values()].sort((a, b) => (a.sequence || 0) - (b.sequence || 0));
};

export const useChatStore = create((set) => ({
  messagesByConversation: {},
  cursorsByConversation: {},
  lastSequenceByConversation: {},
  pendingByConversation: {},
  failedByConversation: {},
  connection: 'offline',
  socketError: null,
  onlineUserIds: [],
  setConnection: (connection) => set({ connection }),
  setSocketError: (socketError) => set({ socketError }),
  setOnlineUserIds: (onlineUserIds) => set({ onlineUserIds: [...new Set((onlineUserIds || []).map(String))] }),
  updateOnlineUser: (userId, online) => set((state) => {
    const current = new Set(state.onlineUserIds.map(String));
    if (online) current.add(String(userId));
    else current.delete(String(userId));
    return { onlineUserIds: [...current] };
  }),
  setHistory: (conversationId, messages, nextCursor) => set((state) => {
    const merged = dedupeMessages([...(state.messagesByConversation[conversationId] || []), ...messages]);
    return {
      messagesByConversation: {
        ...state.messagesByConversation,
        [conversationId]: merged,
      },
      cursorsByConversation: { ...state.cursorsByConversation, [conversationId]: nextCursor },
      lastSequenceByConversation: {
        ...state.lastSequenceByConversation,
        [conversationId]: Math.max(0, ...merged.map((message) => message.sequence || 0)),
      },
    };
  }),
  mergeMessages: (conversationId, incoming) => set((state) => {
    const current = state.messagesByConversation[conversationId] || [];
    const merged = dedupeMessages([...current, ...incoming]);
    return {
      messagesByConversation: { ...state.messagesByConversation, [conversationId]: merged },
      lastSequenceByConversation: {
        ...state.lastSequenceByConversation,
        [conversationId]: Math.max(state.lastSequenceByConversation[conversationId] || 0, ...incoming.map((m) => m.sequence || 0)),
      },
    };
  }),
  prependMessages: (conversationId, incoming, nextCursor) => set((state) => ({
    messagesByConversation: {
      ...state.messagesByConversation,
      [conversationId]: dedupeMessages([...incoming, ...(state.messagesByConversation[conversationId] || [])]),
    },
    cursorsByConversation: { ...state.cursorsByConversation, [conversationId]: nextCursor },
  })),
  addPending: (conversationId, message) => set((state) => ({
    pendingByConversation: {
      ...state.pendingByConversation,
      [conversationId]: [...(state.pendingByConversation[conversationId] || []), message],
    },
  })),
  clearPending: (conversationId, clientMessageId) => set((state) => ({
    pendingByConversation: {
      ...state.pendingByConversation,
      [conversationId]: (state.pendingByConversation[conversationId] || []).filter((m) => m.clientMessageId !== clientMessageId),
    },
  })),
  markFailed: (conversationId, message) => set((state) => ({
    failedByConversation: {
      ...state.failedByConversation,
      [conversationId]: [...(state.failedByConversation[conversationId] || []).filter((item) => item.clientMessageId !== message.clientMessageId), message],
    },
  })),
  clearFailed: (conversationId, clientMessageId) => set((state) => ({
    failedByConversation: {
      ...state.failedByConversation,
      [conversationId]: (state.failedByConversation[conversationId] || []).filter((m) => m.clientMessageId !== clientMessageId),
    },
  })),
}));
