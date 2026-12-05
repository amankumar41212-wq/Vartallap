import React, { useState } from 'react';
import { Archive, Bell, BellOff, Check, Edit2, X } from 'lucide-react';
import {
  LIMITS,
  renameGroupConversation,
  toggleArchiveChat,
  toggleMuteChat,
} from '../services/vartallapService';
import type { Conversation, ConversationMember, UserChat } from '../types/chat';
import { Avatar } from './Avatar';

interface ChatInfoDrawerProps {
  currentUserId: string;
  chat: UserChat;
  conversation: Conversation | null;
  members: ConversationMember[];
  isOpen: boolean;
  onClose: () => void;
}

export const ChatInfoDrawer: React.FC<ChatInfoDrawerProps> = ({
  currentUserId,
  chat,
  conversation,
  members,
  isOpen,
  onClose,
}) => {
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(conversation?.title || chat.title);
  const [saving, setSaving] = useState(false);

  if (!isOpen) return null;

  const isGroup = chat.type === 'group';
  const myMember = members.find((m) => m.uid === currentUserId);
  const isAdmin = myMember?.role === 'admin';
  const displayTitle = conversation?.title || chat.title || 'Conversation';

  const handleRename = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!titleDraft.trim() || saving) return;
    setSaving(true);
    try {
      await renameGroupConversation(currentUserId, chat.conversationId, titleDraft);
      setEditingTitle(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/40 backdrop-blur-xs">
      <div className="w-full max-w-sm h-full bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 flex flex-col shadow-xl">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            {isGroup ? 'Group Details' : 'Contact Details'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close details"
            className="min-w-[44px] min-h-[44px] rounded-xl text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          <div className="flex flex-col items-center text-center">
            <Avatar
              src={chat.peerPhoto}
              name={displayTitle}
              size="xl"
              isGroup={isGroup}
            />

            {editingTitle ? (
              <form onSubmit={handleRename} className="mt-4 w-full flex items-center gap-2">
                <input
                  type="text"
                  maxLength={LIMITS.TITLE_MAX}
                  value={titleDraft}
                  onChange={(e) => setTitleDraft(e.target.value)}
                  className="flex-1 min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-700"
                  autoFocus
                />
                <button
                  type="submit"
                  disabled={saving}
                  className="min-w-[40px] min-h-[40px] rounded-xl bg-teal-700 text-white flex items-center justify-center cursor-pointer"
                  aria-label="Save name"
                >
                  <Check className="w-4 h-4" />
                </button>
              </form>
            ) : (
              <div className="mt-4 flex items-center gap-2">
                <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  {displayTitle}
                </h3>
                {isGroup && isAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      setTitleDraft(displayTitle);
                      setEditingTitle(true);
                    }}
                    aria-label="Rename group"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            )}

            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {isGroup
                ? `${members.length} members`
                : chat.peerHandle
                  ? `@${chat.peerHandle}`
                  : 'Direct conversation'}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => toggleMuteChat(currentUserId, chat.conversationId, !chat.muted)}
              className="min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-800 px-3 py-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center gap-2 cursor-pointer"
            >
              {chat.muted ? <Bell className="w-4 h-4" /> : <BellOff className="w-4 h-4" />}
              <span>{chat.muted ? 'Unmute' : 'Mute'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                toggleArchiveChat(currentUserId, chat.conversationId, !chat.archived);
                onClose();
              }}
              className="min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-800 px-3 py-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center gap-2 cursor-pointer"
            >
              <Archive className="w-4 h-4" />
              <span>{chat.archived ? 'Unarchive' : 'Archive'}</span>
            </button>
          </div>

          <div className="space-y-3">
            <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Participants ({members.length})
            </h4>
            <div className="divide-y divide-slate-100 dark:divide-slate-800/80 border-t border-b border-slate-100 dark:border-slate-800/80">
              {members.map((member) => (
                <div key={member.uid} className="py-3 flex items-center gap-3">
                  <Avatar src={member.photoURL} name={member.displayName} size="sm" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-medium text-slate-900 dark:text-white truncate">
                        {member.displayName}
                        {member.uid === currentUserId ? ' (You)' : ''}
                      </span>
                    </div>
                    <span className="text-xs text-slate-500 dark:text-slate-400 truncate block">
                      @{member.handle}
                      {isGroup && member.role === 'admin' ? ' · Admin' : ''}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
