import React, { useEffect, useRef, useState } from 'react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
} from 'firebase/firestore';
import {
  ArrowLeft,
  Check,
  Edit3,
  Info,
  Reply,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  deleteMessage,
  editMessage,
  LIMITS,
  markChatRead,
  sendMessage,
} from '../services/vartallapService';
import type {
  Conversation,
  ConversationMember,
  Message,
  PublicProfile,
  UserChat,
} from '../types/chat';
import {
  formatDateDivider,
  formatMessageTime,
  isSameCalendarDay,
} from '../utils/formatTime';
import { Avatar } from './Avatar';
import { ChatInfoDrawer } from './ChatInfoDrawer';

interface ChatThreadProps {
  currentUser: PublicProfile;
  chat: UserChat;
  onBackMobile: () => void;
}

export const ChatThread: React.FC<ChatThreadProps> = ({
  currentUser,
  chat,
  onBackMobile,
}) => {
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [members, setMembers] = useState<ConversationMember[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(true);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [editingMsg, setEditingMsg] = useState<Message | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [showInfo, setShowInfo] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

  const bottomRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const convId = chat.conversationId;

  // Mark unread messages read when opening or receiving in active chat
  useEffect(() => {
    if (chat.unreadCount > 0) {
      markChatRead(currentUser.uid, convId).catch(console.error);
    }
  }, [convId, chat.unreadCount, currentUser.uid]);

  // Listen to canonical conversation metadata
  useEffect(() => {
    const path = `conversations/${convId}`;
    const unsub = onSnapshot(
      doc(db, 'conversations', convId),
      (snap) => {
        if (snap.exists()) {
          setConversation(snap.data() as Conversation);
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, path)
    );
    return unsub;
  }, [convId]);

  // Listen to conversation members
  useEffect(() => {
    const path = `conversations/${convId}/members`;
    const q = query(collection(db, 'conversations', convId, 'members'), limit(50));
    const unsub = onSnapshot(
      q,
      (snap) => {
        setMembers(snap.docs.map((d) => d.data() as ConversationMember));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, path)
    );
    return unsub;
  }, [convId]);

  // Listen to recent messages (descending + reversed for bottom-up timeline)
  useEffect(() => {
    setLoadingMessages(true);
    setReplyTo(null);
    setEditingMsg(null);
    setSendError(null);
    const path = `conversations/${convId}/messages`;
    const q = query(
      collection(db, 'conversations', convId, 'messages'),
      orderBy('createdAt', 'desc'),
      limit(100)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const items = snap.docs.map((d) => d.data() as Message).reverse();
        setMessages(items);
        setLoadingMessages(false);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, path)
    );
    return unsub;
  }, [convId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, convId]);

  const handleSend = async () => {
    const text = draft.trim();
    if (!text || sending) return;
    setSending(true);
    setSendError(null);
    const pendingReply = replyTo;
    setDraft('');
    setReplyTo(null);
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
    try {
      await sendMessage(
        convId,
        currentUser,
        text,
        members,
        pendingReply
          ? {
              id: pendingReply.id,
              text: pendingReply.text,
              senderName: pendingReply.senderName,
            }
          : null
      );
    } catch (err) {
      setDraft(text);
      setSendError(err instanceof Error ? err.message : 'Message failed to send.');
    } finally {
      setSending(false);
      textareaRef.current?.focus();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMsg || !editDraft.trim()) return;
    const target = editingMsg;
    setEditingMsg(null);
    await editMessage(convId, target.id, editDraft);
  };

  const displayTitle =
    (chat.type === 'group' ? conversation?.title : '') || chat.title || 'Conversation';
  const subtitle =
    chat.type === 'group'
      ? `${members.length || conversation?.memberCount || 2} members`
      : chat.peerHandle
        ? `@${chat.peerHandle}`
        : 'Direct message';

  return (
    <div className="flex flex-col h-full bg-slate-50 dark:bg-slate-950">
      {/* Top Chat Header */}
      <header className="h-16 px-3 sm:px-5 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onBackMobile}
            aria-label="Back to chats"
            className="md:hidden min-w-[44px] min-h-[44px] -ml-1 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          <Avatar
            src={chat.peerPhoto}
            name={displayTitle}
            size="md"
            isGroup={chat.type === 'group'}
          />
          <div className="min-w-0">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white truncate">
              {displayTitle}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {subtitle}
              {chat.muted ? ' · Muted' : ''}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowInfo(true)}
          aria-label="Conversation info"
          className="min-w-[44px] min-h-[44px] rounded-xl text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer shrink-0"
        >
          <Info className="w-5 h-5" />
        </button>
      </header>

      {/* Message Timeline */}
      <div className="flex-1 overflow-y-auto subtle-scroll px-3 sm:px-6 py-4 space-y-2">
        {loadingMessages ? (
          <div className="space-y-4 py-6">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className={`flex ${i % 2 === 0 ? 'justify-end' : 'justify-start'}`}
              >
                <div className="h-12 w-52 rounded-2xl bg-slate-200/70 dark:bg-slate-800/70 animate-pulse" />
              </div>
            ))}
          </div>
        ) : messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-6 py-12">
            <Avatar
              src={chat.peerPhoto}
              name={displayTitle}
              size="xl"
              isGroup={chat.type === 'group'}
            />
            <h3 className="mt-4 font-display text-lg font-bold text-slate-900 dark:text-white">
              {displayTitle}
            </h3>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400 max-w-xs">
              Say hello to start your conversation on Vartallap.
            </p>
          </div>
        ) : (
          messages.map((msg, index) => {
            const prev = index > 0 ? messages[index - 1] : null;
            const showDate =
              !prev || !isSameCalendarDay(prev.createdAt, msg.createdAt);
            const isMine = msg.senderId === currentUser.uid;
            const showSenderName =
              chat.type === 'group' &&
              !isMine &&
              (!prev || prev.senderId !== msg.senderId || showDate);

            return (
              <React.Fragment key={msg.id}>
                {showDate && (
                  <div className="py-3 flex items-center justify-center">
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      {formatDateDivider(msg.createdAt)}
                    </span>
                  </div>
                )}

                <div
                  className={`group flex items-end gap-2 ${
                    isMine ? 'justify-end' : 'justify-start'
                  }`}
                >
                  {!isMine && chat.type === 'group' && (
                    <div className="w-8 shrink-0">
                      {showSenderName && (
                        <Avatar
                          src={msg.senderPhoto}
                          name={msg.senderName}
                          size="sm"
                        />
                      )}
                    </div>
                  )}

                  <div
                    className={`flex flex-col max-w-[82%] sm:max-w-[70%] ${
                      isMine ? 'items-end' : 'items-start'
                    }`}
                  >
                    {showSenderName && (
                      <span className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1 px-1">
                        {msg.senderName}
                      </span>
                    )}

                    <div className="flex items-center gap-1.5">
                      {isMine && !msg.deleted && editingMsg?.id !== msg.id && (
                        <div className="opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity flex items-center gap-0.5">
                          <button
                            type="button"
                            onClick={() => setReplyTo(msg)}
                            aria-label="Reply"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                          >
                            <Reply className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingMsg(msg);
                              setEditDraft(msg.text);
                            }}
                            aria-label="Edit message"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteMessage(convId, msg.id)}
                            aria-label="Delete message"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}

                      {editingMsg?.id === msg.id ? (
                        <form
                          onSubmit={handleSaveEdit}
                          className="flex items-center gap-2 bg-white dark:bg-slate-900 border border-teal-600 rounded-2xl px-3 py-2 shadow-sm"
                        >
                          <input
                            type="text"
                            maxLength={LIMITS.MESSAGE_TEXT_MAX}
                            value={editDraft}
                            onChange={(e) => setEditDraft(e.target.value)}
                            className="bg-transparent text-sm text-slate-900 dark:text-white focus:outline-none min-w-[180px]"
                            autoFocus
                          />
                          <button
                            type="submit"
                            aria-label="Save edit"
                            className="p-1.5 rounded-lg bg-teal-700 text-white cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingMsg(null)}
                            aria-label="Cancel edit"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </form>
                      ) : (
                        <div
                          className={`rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed break-words whitespace-pre-wrap ${
                            msg.deleted
                              ? 'bg-slate-100 dark:bg-slate-900 text-slate-400 dark:text-slate-500 italic border border-slate-200 dark:border-slate-800'
                              : isMine
                                ? 'bg-teal-700 text-white rounded-br-sm'
                                : 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-200/90 dark:border-slate-800 rounded-bl-sm'
                          }`}
                        >
                          {msg.replyToPreview && !msg.deleted && (
                            <div
                              className={`mb-1.5 pb-1.5 border-b text-xs truncate ${
                                isMine
                                  ? 'border-white/20 text-teal-100'
                                  : 'border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400'
                              }`}
                            >
                              {msg.replyToPreview}
                            </div>
                          )}

                          <span>{msg.text}</span>

                          <div
                            className={`mt-1 flex items-center justify-end gap-1.5 text-[11px] font-mono-tabular ${
                              msg.deleted
                                ? 'text-slate-400 dark:text-slate-500'
                                : isMine
                                  ? 'text-teal-100/90'
                                  : 'text-slate-400 dark:text-slate-500'
                            }`}
                          >
                            {msg.edited && !msg.deleted && <span>Edited ·</span>}
                            <span>{formatMessageTime(msg.createdAt)}</span>
                          </div>
                        </div>
                      )}

                      {!isMine && !msg.deleted && (
                        <button
                          type="button"
                          onClick={() => setReplyTo(msg)}
                          aria-label="Reply"
                          className="opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                        >
                          <Reply className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </React.Fragment>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* Composer */}
      <div className="bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 px-3 sm:px-5 py-3 shrink-0">
        {sendError && (
          <p className="mb-2 text-xs text-rose-600 dark:text-rose-400">{sendError}</p>
        )}

        {replyTo && (
          <div className="mb-2.5 flex items-center justify-between gap-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 px-3.5 py-2">
            <div className="min-w-0">
              <span className="text-xs font-semibold text-teal-700 dark:text-teal-400 block">
                Replying to {replyTo.senderName}
              </span>
              <span className="text-xs text-slate-600 dark:text-slate-300 truncate block">
                {replyTo.text}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setReplyTo(null)}
              aria-label="Cancel reply"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <div className="flex items-end gap-2.5">
          <textarea
            ref={textareaRef}
            rows={1}
            maxLength={LIMITS.MESSAGE_TEXT_MAX}
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              e.target.style.height = 'auto';
              e.target.style.height = `${Math.min(e.target.scrollHeight, 128)}px`;
            }}
            onKeyDown={handleKeyDown}
            placeholder="Write a message..."
            className="flex-1 min-h-[44px] max-h-32 resize-none rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-4 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-700"
          />
          <button
            type="button"
            onClick={handleSend}
            disabled={!draft.trim() || sending}
            aria-label="Send message"
            className="min-w-[44px] min-h-[44px] rounded-2xl bg-teal-700 hover:bg-teal-800 disabled:opacity-40 text-white flex items-center justify-center transition-colors shrink-0 cursor-pointer"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </div>

      <ChatInfoDrawer
        currentUserId={currentUser.uid}
        chat={chat}
        conversation={conversation}
        members={members}
        isOpen={showInfo}
        onClose={() => setShowInfo(false)}
      />
    </div>
  );
};
