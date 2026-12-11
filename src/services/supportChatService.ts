import { api } from '../utils/axiosInstance';
import endPointApi from '../utils/endPointApi';

export interface SupportMessageItem {
  _id: string;
  conversationId: string;
  senderType: 'user' | 'bot' | 'admin';
  senderId?: string | null;
  senderName?: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface SupportConversationItem {
  _id: string;
  sessionId: string;
  userId?: string | null;
  displayName: string;
  email?: string;
  phone?: string;
  status: 'open' | 'resolved';
  mode: 'bot' | 'admin';
  lastMessage: string;
  lastMessageBy: 'user' | 'bot' | 'admin';
  lastMessageAt: string;
  unreadByAdmin: number;
  unreadByUser: number;
}

class SupportChatService {
  async initChat(payload: {
    sessionId?: string;
    guestName?: string;
    guestEmail?: string;
    guestPhone?: string;
  }) {
    const res = await api.post(endPointApi.supportChatInit, payload);
    return res.data;
  }

  async getMessages(sessionId?: string, markRead = false) {
    const params = new URLSearchParams();
    if (sessionId) params.append('sessionId', sessionId);
    if (markRead) params.append('markRead', 'true');
    const query = params.toString();
    const url = query ? `${endPointApi.supportChatMessages}?${query}` : endPointApi.supportChatMessages;
    const res = await api.get(url);
    return res.data;
  }

  async sendMessage(payload: {
    sessionId?: string;
    message: string;
    guestName?: string;
    guestEmail?: string;
    guestPhone?: string;
    requestAdmin?: boolean;
  }) {
    const res = await api.post(endPointApi.supportChatSend, payload);
    return res.data;
  }

  async markRead(sessionId?: string) {
    const res = await api.post(endPointApi.supportChatMarkRead, { sessionId });
    return res.data;
  }
}

export const supportChatService = new SupportChatService();
