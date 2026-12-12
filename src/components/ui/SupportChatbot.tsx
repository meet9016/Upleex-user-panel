'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  Bot,
  Headset,
  MessageCircle,
  Send,
  X,
  User as UserIcon,
  Sparkles,
  Loader2,
  ChevronDown,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { io, Socket } from 'socket.io-client';
import { useAppSelector } from '@/redux/hooks';
import {
  supportChatService,
  SupportConversationItem,
  SupportMessageItem,
} from '@/services/supportChatService';
import { toast } from 'react-hot-toast';

const GUEST_SESSION_KEY = 'upleex_support_chat_session_id';
const GUEST_INFO_KEY = 'upleex_support_chat_guest_info';

const QUICK_PROMPTS = [
  { label: 'Rent a Product', text: 'How can I rent a product on Upleex?' },
  { label: 'Track My Order', text: 'I want to track my order status.' },
  { label: 'Request a Quote', text: 'How do I request a custom quote?' },
  { label: 'Become a Partner', text: 'How can I become a vendor partner?' },
  { label: 'Talk to Admin', text: 'I want to talk to an admin representative.', requestAdmin: true },
];

const formatTime = (dateStr?: string) => {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

const getOrCreateGuestSessionId = () => {
  if (typeof window === 'undefined') return '';
  let existing = localStorage.getItem(GUEST_SESSION_KEY);
  if (!existing) {
    existing = `guest_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(GUEST_SESSION_KEY, existing);
  }
  return existing;
};

export const SupportChatbot: React.FC = () => {
  const { user, isAuthenticated } = useAppSelector((state) => state.auth);
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<SupportMessageItem[]>([]);
  const [conversation, setConversation] = useState<SupportConversationItem | null>(null);
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [sessionId, setSessionId] = useState<string>('');
  const [showGuestForm, setShowGuestForm] = useState(false);
  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [guestEmail, setGuestEmail] = useState('');

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const guestSocketRef = useRef<Socket | null>(null);
  const isOpenRef = useRef(isOpen);

  useEffect(() => {
    isOpenRef.current = isOpen;
  }, [isOpen]);

  // Initialize sessionId & saved guest info
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const sid = getOrCreateGuestSessionId();
    setSessionId(sid);
    try {
      const savedGuest = localStorage.getItem(GUEST_INFO_KEY);
      if (savedGuest) {
        const parsed = JSON.parse(savedGuest);
        setGuestName(parsed.guestName || '');
        setGuestPhone(parsed.guestPhone || '');
        setGuestEmail(parsed.guestEmail || '');
      }
    } catch {
      // ignore malformed storage
    }
  }, []);

  const scrollToBottom = useCallback(() => {
    setTimeout(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  }, []);

  const fetchChatHistory = useCallback(
    async (markAsRead = false) => {
      if (!sessionId && !isAuthenticated) return;
      try {
        const res = await supportChatService.getMessages(sessionId, markAsRead);
        if (res?.success && res?.data) {
          setConversation(res.data.conversation);
          setMessages(res.data.messages || []);
          setUnreadCount(markAsRead ? 0 : res.data.conversation?.unreadByUser || 0);
        }
      } catch {
        // silent fail on background fetch
      }
    },
    [sessionId, isAuthenticated]
  );

  // Load initial unread count / history when session or auth is ready
  useEffect(() => {
    if (!sessionId && !isAuthenticated) return;
    fetchChatHistory(false);
  }, [sessionId, isAuthenticated, fetchChatHistory]);

  // Open chat -> initialize/fetch and mark read
  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    const loadOnOpen = async () => {
      setLoading(true);
      try {
        const res = await supportChatService.initChat({
          sessionId,
          guestName: guestName || undefined,
          guestEmail: guestEmail || undefined,
          guestPhone: guestPhone || undefined,
        });
        if (!active) return;
        if (res?.success && res?.data) {
          setConversation(res.data.conversation);
          setMessages(res.data.messages || []);
          if (res.data.conversation?.sessionId && !sessionId) {
            setSessionId(res.data.conversation.sessionId);
          }
          if ((res.data.conversation?.unreadByUser || 0) > 0) {
            await supportChatService.markRead(res.data.conversation?.sessionId || sessionId);
          }
          setUnreadCount(0);
          scrollToBottom();
        }
      } catch {
        // keep UI usable even if initial fetch fails
      } finally {
        if (active) setLoading(false);
      }
    };
    loadOnOpen();
    return () => {
      active = false;
    };
  }, [isOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
    }
  }, [messages.length, isOpen, scrollToBottom]);

  // Append incoming admin message safely without duplicates
  const handleIncomingAdminReply = useCallback(
    (payload: any) => {
      const incomingMsg: SupportMessageItem | undefined = payload?.message;
      const updatedConv: SupportConversationItem | undefined = payload?.conversation;

      if (updatedConv) {
        setConversation(updatedConv);
      }

      if (incomingMsg) {
        setMessages((prev) => {
          if (prev.some((m) => m._id === incomingMsg._id)) return prev;
          return [...prev, incomingMsg];
        });
      }

      if (isOpenRef.current) {
        setUnreadCount(0);
        supportChatService.markRead(updatedConv?.sessionId || sessionId).catch(() => {});
      } else {
        setUnreadCount((prev) => prev + 1);
      }
    },
    [sessionId]
  );

  // Listen to logged-in socket events forwarded from SocketHandler
  useEffect(() => {
    const onAdminReply = (e: Event) => {
      handleIncomingAdminReply((e as CustomEvent).detail);
    };
    const onStatusUpdated = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail?.conversation) {
        setConversation(detail.conversation);
      }
    };
    const onReconnect = () => {
      fetchChatHistory(isOpenRef.current);
    };

    window.addEventListener('support_chat_admin_reply', onAdminReply);
    window.addEventListener('support_chat_status_updated', onStatusUpdated);
    window.addEventListener('socket_reconnected', onReconnect);
    return () => {
      window.removeEventListener('support_chat_admin_reply', onAdminReply);
      window.removeEventListener('support_chat_status_updated', onStatusUpdated);
      window.removeEventListener('socket_reconnected', onReconnect);
    };
  }, [handleIncomingAdminReply, fetchChatHistory]);

  // Guest socket connection when not logged in and chat is open or conversation already exists
  useEffect(() => {
    if (isAuthenticated || !sessionId || (!isOpen && !conversation?._id)) {
      if (guestSocketRef.current) {
        guestSocketRef.current.disconnect();
        guestSocketRef.current = null;
      }
      return;
    }

    const socketUrl = process.env.NEXT_PUBLIC_SOCKET_URL;
    const socketPath = process.env.NEXT_PUBLIC_SOCKET_PATH;
    if (!socketUrl) return;

    const socket = io(socketUrl, {
      path: socketPath,
      transports: ['polling', 'websocket'],
      reconnection: true,
      withCredentials: true,
    });
    guestSocketRef.current = socket;

    const joinGuest = () => {
      socket.emit('join', { id: sessionId, type: 'chat_guest', sessionId });
    };

    socket.on('connect', joinGuest);
    socket.on('reconnect', joinGuest);
    socket.on('support_chat_admin_reply', handleIncomingAdminReply);
    socket.on('support_chat_status_updated', (payload: any) => {
      if (payload?.conversation) setConversation(payload.conversation);
    });

    return () => {
      socket.off('support_chat_admin_reply', handleIncomingAdminReply);
      socket.disconnect();
      guestSocketRef.current = null;
    };
  }, [isAuthenticated, sessionId, isOpen, conversation?._id, handleIncomingAdminReply]);

  const handleSaveGuestDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    if (typeof window !== 'undefined') {
      localStorage.setItem(
        GUEST_INFO_KEY,
        JSON.stringify({ guestName, guestPhone, guestEmail })
      );
    }
    try {
      const res = await supportChatService.initChat({
        sessionId,
        guestName: guestName || undefined,
        guestEmail: guestEmail || undefined,
        guestPhone: guestPhone || undefined,
      });
      if (res?.success && res?.data?.conversation) {
        setConversation(res.data.conversation);
      }
      setShowGuestForm(false);
      toast.success('Contact details saved');
    } catch {
      toast.error('Could not save details');
    }
  };

  const handleSend = async (customText?: string, requestAdmin = false) => {
    const text = (customText ?? inputText).trim();
    if (!text || sending) return;

    if (!customText) {
      setInputText('');
    }
    setSending(true);

    try {
      const res = await supportChatService.sendMessage({
        sessionId,
        message: text,
        guestName: guestName || undefined,
        guestEmail: guestEmail || undefined,
        guestPhone: guestPhone || undefined,
        requestAdmin,
      });

      if (res?.success && res?.data) {
        const { conversation: updatedConv, userMessage, botReply } = res.data;
        if (updatedConv) setConversation(updatedConv);
        setMessages((prev) => {
          const next = [...prev];
          if (userMessage && !next.some((m) => m._id === userMessage._id)) {
            next.push(userMessage);
          }
          if (botReply && !next.some((m) => m._id === botReply._id)) {
            next.push(botReply);
          }
          return next;
        });
        scrollToBottom();
      }
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Failed to send message');
      if (!customText) {
        setInputText(text);
      }
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const userNameDisplay =
    user?.full_name ||
    [user?.first_name, user?.last_name].filter(Boolean).join(' ').trim() ||
    user?.name ||
    guestName ||
    '';

  return (
    <>
      {/* Floating Chatbot Button (placed above Orders & Cart in QuickActions) */}
      <motion.div
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ delay: 0.25 }}
        whileHover={{ scale: 1.1 }}
        whileTap={{ scale: 0.95 }}
        className="relative"
      >
        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          className="flex items-center justify-center w-14 h-14 bg-gradient-to-r from-emerald-500 to-teal-600 text-white rounded-full shadow-lg hover:shadow-xl transition-all duration-300 group cursor-pointer border-none outline-none relative"
          title="Chat with Upleex Support"
          aria-label="Open Support Chatbot"
        >
          {isOpen ? (
            <X size={24} className="transition-transform" />
          ) : (
            <Bot size={25} className="group-hover:scale-110 transition-transform" />
          )}
          {!isOpen && unreadCount > 0 && (
            <span className="absolute -top-2 -right-2 bg-red-500 text-white text-xs w-6 h-6 rounded-full flex items-center justify-center font-bold animate-pulse">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
          {!isOpen && unreadCount === 0 && (
            <span className="absolute top-0.5 right-0.5 w-3 h-3 bg-green-300 border-2 border-emerald-600 rounded-full" />
          )}
        </button>
      </motion.div>

      {/* Chatbot Popup Window */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            transition={{ duration: 0.2 }}
            className="fixed bottom-24 lg:bottom-6 right-3 sm:right-20 lg:right-24 z-50 w-[calc(100vw-24px)] sm:w-[380px] h-[500px] max-h-[75vh] bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="bg-gradient-to-r from-indigo-600 via-blue-600 to-sky-500 text-white px-4 py-3.5 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center shrink-0">
                  {conversation?.mode === 'admin' ? (
                    <Headset size={20} className="text-white" />
                  ) : (
                    <Bot size={20} className="text-white" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h3 className="font-semibold text-sm truncate">Upleex Support</h3>
                    <span className="w-2 h-2 rounded-full bg-emerald-300 shrink-0" />
                  </div>
                  <p className="text-[11px] text-blue-100 truncate">
                    {conversation?.mode === 'admin'
                      ? 'Connected with Admin Support'
                      : 'Chatbot & Live Admin Help'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {conversation?.mode !== 'admin' && (
                  <button
                    type="button"
                    onClick={() =>
                      handleSend('I would like to talk to an admin.', true)
                    }
                    disabled={sending}
                    className="text-[11px] font-medium bg-white/20 hover:bg-white/30 px-2.5 py-1 rounded-full transition-colors cursor-pointer"
                    title="Connect directly with Admin"
                  >
                    Talk to Admin
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="p-1 rounded-full hover:bg-white/20 transition-colors cursor-pointer"
                  aria-label="Close chat"
                >
                  <ChevronDown size={18} />
                </button>
              </div>
            </div>

            {/* Identity / Guest info bar */}
            <div className="bg-slate-50 border-b border-slate-100 px-3.5 py-2 flex items-center justify-between text-xs shrink-0">
              {isAuthenticated ? (
                <div className="flex items-center gap-1.5 text-slate-600 truncate">
                  <UserIcon size={13} className="text-indigo-500 shrink-0" />
                  <span className="truncate">
                    Chatting as <strong className="text-slate-800">{userNameDisplay || 'User'}</strong>
                  </span>
                </div>
              ) : (
                <div className="flex items-center justify-between w-full gap-2">
                  <span className="text-slate-600 truncate">
                    {guestName ? `Guest: ${guestName}` : 'Chatting as Guest'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowGuestForm((v) => !v)}
                    className="text-indigo-600 hover:text-indigo-700 font-medium whitespace-nowrap cursor-pointer"
                  >
                    {showGuestForm ? 'Hide' : guestName ? 'Edit info' : '+ Add name/phone'}
                  </button>
                </div>
              )}
            </div>

            {/* Optional guest details form */}
            {!isAuthenticated && showGuestForm && (
              <form
                onSubmit={handleSaveGuestDetails}
                className="bg-indigo-50/60 border-b border-indigo-100 p-3 space-y-2 shrink-0"
              >
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="Your Name"
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-indigo-400"
                  />
                  <input
                    type="tel"
                    placeholder="Phone Number"
                    value={guestPhone}
                    onChange={(e) => setGuestPhone(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-indigo-400"
                  />
                </div>
                <div className="flex gap-2">
                  <input
                    type="email"
                    placeholder="Email (optional)"
                    value={guestEmail}
                    onChange={(e) => setGuestEmail(e.target.value)}
                    className="flex-1 px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-indigo-400"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 text-xs font-medium bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 cursor-pointer"
                  >
                    Save
                  </button>
                </div>
              </form>
            )}

            {/* Messages list */}
            <div className="relative flex-1 min-h-0 flex flex-col bg-[#F4F7FB]">
              <div
                className="pointer-events-none absolute inset-0 bg-repeat opacity-95"
                style={{
                  backgroundImage: "url('/images/chat-bg.jpg')",
                  backgroundSize: '320px auto',
                }}
              />
              <div className="relative z-10 flex-1 overflow-y-auto p-3.5 space-y-3">
              {loading ? (
                <div className="h-full flex flex-col items-center justify-center text-slate-400 gap-2">
                  <Loader2 size={22} className="animate-spin text-indigo-500" />
                  <span className="text-xs">Loading conversation...</span>
                </div>
              ) : (
                <>
                  {/* Default welcome message */}
                  <div className="flex items-start gap-2">
                    <div className="w-7 h-7 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center shrink-0 mt-0.5">
                      <Sparkles size={14} />
                    </div>
                    <div className="max-w-[82%] bg-white border border-slate-200/80 rounded-2xl rounded-tl-sm px-3.5 py-2.5 shadow-xs">
                      <p className="text-[11px] font-semibold text-indigo-600 mb-0.5">
                        Upleex Assistant
                      </p>
                      <p className="text-xs text-slate-700 leading-relaxed">
                        Hi{userNameDisplay ? ` ${userNameDisplay}` : ''}! Welcome to Upleex. Ask any
                        question below — your messages go directly to our admin team as well.
                      </p>
                    </div>
                  </div>

                  {messages.map((msg) => {
                    const isUser = msg.senderType === 'user';
                    const isAdmin = msg.senderType === 'admin';

                    if (isUser) {
                      return (
                        <div key={msg._id} className="flex justify-end">
                          <div className="max-w-[82%] bg-gradient-to-r from-indigo-600 to-blue-600 text-white rounded-2xl rounded-tr-sm px-3.5 py-2.5 shadow-xs">
                            <p className="text-xs whitespace-pre-wrap break-words leading-relaxed">
                              {msg.message}
                            </p>
                            <p className="text-[10px] text-blue-100 text-right mt-1">
                              {formatTime(msg.createdAt)}
                            </p>
                          </div>
                        </div>
                      );
                    }

                    return (
                      <div key={msg._id} className="flex items-start gap-2">
                        <div
                          className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                            isAdmin
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-indigo-100 text-indigo-600'
                          }`}
                        >
                          {isAdmin ? <Headset size={14} /> : <Bot size={14} />}
                        </div>
                        <div
                          className={`max-w-[82%] rounded-2xl rounded-tl-sm px-3.5 py-2.5 shadow-xs border ${
                            isAdmin
                              ? 'bg-emerald-50 border-emerald-200'
                              : 'bg-white border-slate-200/80'
                          }`}
                        >
                          <p
                            className={`text-[11px] font-semibold mb-0.5 ${
                              isAdmin ? 'text-emerald-700' : 'text-indigo-600'
                            }`}
                          >
                            {isAdmin ? msg.senderName || 'Admin Support' : 'Upleex Assistant'}
                          </p>
                          <p className="text-xs text-slate-700 whitespace-pre-wrap break-words leading-relaxed">
                            {msg.message}
                          </p>
                          <p className="text-[10px] text-slate-400 mt-1">
                            {formatTime(msg.createdAt)}
                          </p>
                        </div>
                      </div>
                    );
                  })}

                  {/* Quick reply chips when conversation is fresh or in bot mode */}
                  {messages.length < 4 && (
                    <div className="pt-1 flex flex-wrap gap-1.5">
                      {QUICK_PROMPTS.map((item) => (
                        <button
                          key={item.label}
                          type="button"
                          disabled={sending}
                          onClick={() => handleSend(item.text, !!item.requestAdmin)}
                          className="text-[11px] px-2.5 py-1.5 rounded-full bg-white border border-indigo-200 text-indigo-600 hover:bg-indigo-50 transition-colors cursor-pointer disabled:opacity-50"
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                  )}

                  {conversation?.status === 'resolved' && (
                    <div className="text-center py-1">
                      <span className="inline-block text-[11px] bg-slate-200/80 text-slate-600 px-3 py-1 rounded-full">
                        This conversation was marked resolved. Send a message to reopen.
                      </span>
                    </div>
                  )}
                  <div ref={messagesEndRef} />
                </>
              )}
              </div>
            </div>

            {/* Input area */}
            <div className="px-3 py-2 bg-white border-t border-slate-100 shrink-0">
              <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1 focus-within:border-indigo-400 focus-within:bg-white transition-colors min-h-[38px]">
                <textarea
                  rows={1}
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Type your message..."
                  className="flex-1 bg-transparent text-xs leading-5 py-1 text-slate-800 placeholder:text-slate-400 resize-none focus:outline-none max-h-20 overflow-y-auto"
                />
                <button
                  type="button"
                  onClick={() => handleSend()}
                  disabled={!inputText.trim() || sending}
                  className="w-7 h-7 rounded-lg bg-gradient-to-r from-indigo-600 to-blue-600 text-white flex items-center justify-center shrink-0 disabled:opacity-40 hover:opacity-95 transition-opacity cursor-pointer"
                  aria-label="Send message"
                >
                  {sending ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : (
                    <Send size={13} />
                  )}
                </button>
              </div>
              <div className="mt-1 flex items-center justify-between text-[10px] text-slate-400 px-0.5">
                <span className="flex items-center gap-1">
                  <MessageCircle size={10} /> Messages are shared with Upleex Admin
                </span>
                <span>Enter to send</span>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

export default SupportChatbot;
