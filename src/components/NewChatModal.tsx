import React, { useEffect, useMemo, useState } from 'react';
import { AtSign, Check, Search, UserPlus, Users, X } from 'lucide-react';
import {
  createGroupChat,
  fetchDirectoryProfiles,
  lookupProfileByHandle,
  normalizeHandle,
  startDirectChat,
} from '../services/vartallapService';
import type { PublicProfile } from '../types/chat';
import { Avatar } from './Avatar';

interface NewChatModalProps {
  currentUser: PublicProfile;
  isOpen: boolean;
  initialTab?: 'direct' | 'group';
  embedded?: boolean;
  onClose: () => void;
  onSelectConversation: (conversationId: string) => void;
}

export const NewChatModal: React.FC<NewChatModalProps> = ({
  currentUser,
  isOpen,
  initialTab = 'direct',
  embedded = false,
  onClose,
  onSelectConversation,
}) => {
  const [mode, setMode] = useState<'direct' | 'group'>(initialTab);
  const [directory, setDirectory] = useState<PublicProfile[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [handleResult, setHandleResult] = useState<PublicProfile | null>(null);
  const [searchingHandle, setSearchingHandle] = useState(false);
  const [selectedPeers, setSelectedPeers] = useState<PublicProfile[]>([]);
  const [groupTitle, setGroupTitle] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setMode(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (!isOpen && !embedded) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetchDirectoryProfiles(currentUser.uid)
      .then((profiles) => {
        if (!cancelled) setDirectory(profiles);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Unable to load directory.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, embedded, currentUser.uid]);

  const handleExactLookup = async () => {
    const clean = normalizeHandle(searchQuery);
    if (clean.length < 3) {
      setHandleResult(null);
      return;
    }
    setSearchingHandle(true);
    setError(null);
    try {
      const found = await lookupProfileByHandle(clean);
      if (found && found.uid !== currentUser.uid) {
        setHandleResult(found);
      } else {
        setHandleResult(null);
        setError(found?.uid === currentUser.uid ? 'That is your own handle.' : `No user found for @${clean}.`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lookup failed.');
    } finally {
      setSearchingHandle(false);
    }
  };

  const filteredDirectory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase().replace(/^@/, '');
    const list = [...directory];
    if (handleResult && !list.some((p) => p.uid === handleResult.uid)) {
      list.unshift(handleResult);
    }
    if (!q) return list;
    return list.filter(
      (p) =>
        p.displayName.toLowerCase().includes(q) ||
        p.handle.toLowerCase().includes(q)
    );
  }, [directory, handleResult, searchQuery]);

  const togglePeer = (peer: PublicProfile) => {
    setSelectedPeers((prev) =>
      prev.some((p) => p.uid === peer.uid)
        ? prev.filter((p) => p.uid !== peer.uid)
        : [...prev, peer]
    );
  };

  const handleDirectSelect = async (peer: PublicProfile) => {
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const convId = await startDirectChat(currentUser, peer);
      onSelectConversation(convId);
      if (!embedded) onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start chat.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const convId = await createGroupChat(currentUser, groupTitle, selectedPeers);
      setGroupTitle('');
      setSelectedPeers([]);
      onSelectConversation(convId);
      if (!embedded) onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create group.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen && !embedded) return null;

  const content = (
    <div className={`flex flex-col ${embedded ? 'h-full' : 'max-h-[85vh]'}`}>
      {!embedded && (
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            New Conversation
          </h2>
          <button
            onClick={onClose}
            type="button"
            aria-label="Close"
            className="min-w-[44px] min-h-[44px] rounded-xl text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      )}

      <div className="px-5 pt-4 pb-3 space-y-3 border-b border-slate-100 dark:border-slate-800/80">
        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80">
          <button
            type="button"
            onClick={() => setMode('direct')}
            className={`min-h-[40px] rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
              mode === 'direct'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <UserPlus className="w-4 h-4" />
            <span>Direct Message</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('group')}
            className={`min-h-[40px] rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
              mode === 'group'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>New Group</span>
          </button>
        </div>

        {mode === 'group' && (
          <input
            type="text"
            value={groupTitle}
            onChange={(e) => setGroupTitle(e.target.value)}
            maxLength={80}
            placeholder="Group name (e.g. Weekend Plan)"
            className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-700"
          />
        )}

        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && searchQuery.trim()) {
                  e.preventDefault();
                  handleExactLookup();
                }
              }}
              placeholder="Search name or exact @handle"
              className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-10 pr-3.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-700"
            />
          </div>
          {searchQuery.trim().length >= 3 && (
            <button
              type="button"
              onClick={handleExactLookup}
              disabled={searchingHandle}
              className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-teal-700 dark:text-teal-400 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <AtSign className="w-3.5 h-3.5" />
              <span>{searchingHandle ? 'Finding...' : 'Find Handle'}</span>
            </button>
          )}
        </div>

        {error && (
          <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>
        )}
      </div>

      <div className="flex-1 overflow-y-auto subtle-scroll divide-y divide-slate-100 dark:divide-slate-800/80">
        {loading ? (
          <div className="p-6 space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="flex items-center gap-3 animate-pulse">
                <div className="w-11 h-11 rounded-full bg-slate-200 dark:bg-slate-800 shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="h-3.5 w-32 rounded bg-slate-200 dark:bg-slate-800" />
                  <div className="h-3 w-48 rounded bg-slate-100 dark:bg-slate-800/60" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredDirectory.length === 0 ? (
          <div className="px-6 py-12 text-center space-y-2">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              No people found
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto">
              Ask a friend for their exact @handle (for example, @{currentUser.handle}) and tap Find Handle.
            </p>
          </div>
        ) : (
          filteredDirectory.map((person) => {
            const isSelected = selectedPeers.some((p) => p.uid === person.uid);
            return (
              <button
                key={person.uid}
                type="button"
                disabled={submitting}
                onClick={() =>
                  mode === 'direct' ? handleDirectSelect(person) : togglePeer(person)
                }
                className="w-full px-5 py-3.5 flex items-center gap-3.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors min-h-[64px] cursor-pointer"
              >
                <Avatar src={person.photoURL} name={person.displayName} size="md" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {person.displayName}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      @{person.handle}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    {person.bio || 'Available on Vartallap'}
                  </p>
                </div>
                {mode === 'group' && (
                  <div
                    className={`w-6 h-6 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                      isSelected
                        ? 'bg-teal-700 border-teal-700 text-white'
                        : 'border-slate-300 dark:border-slate-600'
                    }`}
                  >
                    {isSelected && <Check className="w-3.5 h-3.5" />}
                  </div>
                )}
              </button>
            );
          })
        )}
      </div>

      {mode === 'group' && (
        <form
          onSubmit={handleCreateGroup}
          className="p-4 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-3"
        >
          <span className="text-xs text-slate-600 dark:text-slate-400 font-mono-tabular">
            {selectedPeers.length} selected
          </span>
          <button
            type="submit"
            disabled={submitting || selectedPeers.length === 0 || !groupTitle.trim()}
            className="min-h-[44px] px-5 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white text-sm font-medium transition-colors whitespace-nowrap cursor-pointer"
          >
            {submitting ? 'Creating...' : 'Create Group'}
          </button>
        </form>
      )}
    </div>
  );

  if (embedded) return content;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-sm sm:p-4">
      <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden">
        {content}
      </div>
    </div>
  );
};
