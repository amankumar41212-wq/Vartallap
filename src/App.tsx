import React, { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { collection, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import {
  BellOff,
  MessageSquare,
  MessageSquarePlus,
  Moon,
  Search,
  Sun,
  User as UserIcon,
  Users,
} from 'lucide-react';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from './firebase';
import {
  ensureUserAccount,
  loadThemePreference,
  saveThemePreference,
} from './services/vartallapService';
import type { PublicProfile, UserChat } from './types/chat';
import { formatChatListTime } from './utils/formatTime';
import { AuthScreen } from './components/AuthScreen';
import { Avatar } from './components/Avatar';
import { ChatThread } from './components/ChatThread';
import { ErrorBoundary } from './components/ErrorBoundary';
import { NewChatModal } from './components/NewChatModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ProfileModal } from './components/ProfileModal';
import { PWAInstallButton } from './components/PWAInstallButton';

type ChatFilter = 'all' | 'unread' | 'archived';
type MobileTab = 'chats' | 'people' | 'profile';

function VartallapWorkspace() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const [chats, setChats] = useState<UserChat[]>([]);
  const [loadingChats, setLoadingChats] = useState(true);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filter, setFilter] = useState<ChatFilter>('all');
  const [mobileTab, setMobileTab] = useState<MobileTab>('chats');

  const [showNewChat, setShowNewChat] = useState(false);
  const [newChatInitialTab, setNewChatInitialTab] = useState<'direct' | 'group'>('direct');
  const [showProfile, setShowProfile] = useState(false);

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  const handleToggleDark = () => {
    setDarkMode((prev) => {
      const next = !prev;
      if (firebaseUser?.uid) {
        saveThemePreference(firebaseUser.uid, next ? 'dark' : 'light').catch(console.error);
      }
      return next;
    });
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setProfile(null);
        setChats([]);
        setActiveConvId(null);
        setAuthReady(true);
        return;
      }
      try {
        const [ensured, savedTheme] = await Promise.all([
          ensureUserAccount(user),
          loadThemePreference(user.uid),
        ]);
        setProfile(ensured);
        if (savedTheme) {
          setDarkMode(savedTheme === 'dark');
        }
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Unable to initialize profile.');
      } finally {
        setAuthReady(true);
      }
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!authReady || !firebaseUser?.uid) return;
    setLoadingChats(true);
    const uid = firebaseUser.uid;
    const path = `users/${uid}/chats`;
    const q = query(
      collection(db, 'users', uid, 'chats'),
      orderBy('lastMessageAt', 'desc'),
      limit(60)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setChats(snap.docs.map((d) => d.data() as UserChat));
        setLoadingChats(false);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, path)
    );
    return unsub;
  }, [authReady, firebaseUser?.uid]);

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Sign-in was cancelled or failed.'
      );
    }
  };

  const handleSignOut = async () => {
    setShowProfile(false);
    setActiveConvId(null);
    await signOut(auth);
  };

  const filteredChats = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return chats.filter((chat) => {
      if (filter === 'archived') {
        if (!chat.archived) return false;
      } else {
        if (chat.archived) return false;
        if (filter === 'unread' && chat.unreadCount === 0) return false;
      }
      if (!q) return true;
      return (
        chat.title.toLowerCase().includes(q) ||
        chat.peerHandle.toLowerCase().includes(q) ||
        chat.lastMessageText.toLowerCase().includes(q)
      );
    });
  }, [chats, filter, searchTerm]);

  const activeChat = useMemo(
    () => chats.find((c) => c.conversationId === activeConvId) || null,
    [chats, activeConvId]
  );

  const totalUnread = useMemo(
    () => chats.filter((c) => !c.archived).reduce((sum, c) => sum + c.unreadCount, 0),
    [chats]
  );

  if (!authReady || (firebaseUser && !profile && !authError)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="flex flex-col items-center gap-3">
          <img src="/icon.svg" alt="Vartallap" className="w-12 h-12 rounded-2xl animate-pulse" />
          <span className="font-display text-base font-semibold text-slate-700 dark:text-slate-300">
            Loading Vartallap
          </span>
        </div>
      </div>
    );
  }

  if (!firebaseUser || !profile) {
    return (
      <>
        <AuthScreen
          onSignIn={handleSignIn}
          error={authError}
          darkMode={darkMode}
          onToggleDark={handleToggleDark}
        />
        <OfflineIndicator />
      </>
    );
  }

  const openNewChat = (tab: 'direct' | 'group' = 'direct') => {
    setNewChatInitialTab(tab);
    setShowNewChat(true);
  };

  return (
    <div className="h-screen w-full flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 overflow-hidden">
      {/* Left Sidebar / Mobile Main View */}
      <aside
        className={`${
          activeChat ? 'hidden md:flex' : 'flex'
        } w-full md:w-[360px] lg:w-[390px] flex-col bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 shrink-0 h-full`}
      >
        {/* Top Header */}
        <header className="h-16 px-4 flex items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <img src="/icon.svg" alt="Vartallap" className="w-8 h-8 rounded-lg shrink-0" />
            <span className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white truncate">
              Vartallap
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <div className="hidden sm:block">
              <PWAInstallButton compact />
            </div>
            <button
              type="button"
              onClick={handleToggleDark}
              aria-label={darkMode ? 'Light mode' : 'Dark mode'}
              className="hidden md:flex min-w-[40px] min-h-[40px] rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 items-center justify-center transition-colors cursor-pointer"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => openNewChat('direct')}
              aria-label="New conversation"
              className="min-w-[44px] min-h-[44px] md:min-w-[40px] md:min-h-[40px] rounded-xl bg-teal-700 hover:bg-teal-800 text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <MessageSquarePlus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setShowProfile(true)}
              aria-label="Open profile"
              className="hidden md:flex min-w-[40px] min-h-[40px] rounded-full p-0.5 hover:ring-2 hover:ring-teal-700/40 transition cursor-pointer"
            >
              <Avatar src={profile.photoURL} name={profile.displayName} size="sm" />
            </button>
          </div>
        </header>

        {/* Mobile Tab Switch Content vs Desktop Always Chats */}
        {mobileTab === 'people' && !activeChat ? (
          <div className="flex-1 overflow-hidden pb-16 md:hidden">
            <NewChatModal
              currentUser={profile}
              isOpen={true}
              embedded={true}
              onClose={() => setMobileTab('chats')}
              onSelectConversation={(convId) => {
                setActiveConvId(convId);
                setMobileTab('chats');
              }}
            />
          </div>
        ) : mobileTab === 'profile' && !activeChat ? (
          <div className="flex-1 overflow-hidden pb-16 md:hidden">
            <ProfileModal
              profile={profile}
              email={firebaseUser.email || ''}
              isOpen={true}
              embedded={true}
              darkMode={darkMode}
              onToggleDark={handleToggleDark}
              onProfileUpdated={setProfile}
              onSignOut={handleSignOut}
              onClose={() => setMobileTab('chats')}
            />
          </div>
        ) : (
          <>
            {/* Search & Segmented Filter */}
            <div className="px-4 pt-3 pb-2.5 space-y-2.5 border-b border-slate-100 dark:border-slate-800/80 shrink-0">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search chats or @handle"
                  className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-10 pr-3.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-700"
                />
              </div>

              <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80">
                {(['all', 'unread', 'archived'] as ChatFilter[]).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setFilter(tab)}
                    className={`min-h-[34px] rounded-lg text-xs font-semibold capitalize transition-colors cursor-pointer whitespace-nowrap ${
                      filter === tab
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {tab}
                    {tab === 'unread' && totalUnread > 0 ? ` (${totalUnread})` : ''}
                  </button>
                ))}
              </div>
            </div>

            {/* Conversation List */}
            <div className="flex-1 overflow-y-auto subtle-scroll pb-20 md:pb-2 divide-y divide-slate-100 dark:divide-slate-800/70">
              {loadingChats ? (
                <div className="p-4 space-y-4">
                  {[1, 2, 3, 4].map((i) => (
                    <div key={i} className="flex items-center gap-3 animate-pulse">
                      <div className="w-11 h-11 rounded-full bg-slate-200 dark:bg-slate-800 shrink-0" />
                      <div className="flex-1 space-y-2">
                        <div className="h-3.5 w-32 rounded bg-slate-200 dark:bg-slate-800" />
                        <div className="h-3 w-48 rounded bg-slate-100 dark:bg-slate-800/60" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : filteredChats.length === 0 ? (
                <div className="px-6 py-14 text-center space-y-3">
                  <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                    {filter === 'archived'
                      ? 'No archived chats'
                      : filter === 'unread'
                        ? 'All caught up'
                        : 'No conversations yet'}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto leading-relaxed">
                    {filter === 'all'
                      ? 'Start a direct message or create a group with people on Vartallap.'
                      : 'Conversations matching this filter will appear here.'}
                  </p>
                  {filter === 'all' && (
                    <button
                      type="button"
                      onClick={() => openNewChat('direct')}
                      className="mt-2 inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium transition-colors cursor-pointer"
                    >
                      <MessageSquarePlus className="w-4 h-4" />
                      <span>Start a Chat</span>
                    </button>
                  )}
                </div>
              ) : (
                filteredChats.map((chat) => {
                  const isActive = chat.conversationId === activeConvId;
                  return (
                    <button
                      key={chat.conversationId}
                      type="button"
                      onClick={() => setActiveConvId(chat.conversationId)}
                      className={`w-full px-4 py-3.5 flex items-center gap-3.5 text-left transition-colors min-h-[68px] cursor-pointer ${
                        isActive
                          ? 'bg-teal-700/8 dark:bg-teal-500/10'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <Avatar
                        src={chat.peerPhoto}
                        name={chat.title || 'Conversation'}
                        size="md"
                        isGroup={chat.type === 'group'}
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                            {chat.title || 'Conversation'}
                          </span>
                          <span className="text-[11px] font-mono-tabular text-slate-400 dark:text-slate-500 shrink-0">
                            {formatChatListTime(chat.lastMessageAt)}
                          </span>
                        </div>
                        <div className="mt-0.5 flex items-center justify-between gap-2">
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                            {chat.lastMessageSenderId === profile.uid ? 'You: ' : ''}
                            {chat.lastMessageText || 'No messages yet'}
                          </p>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {chat.muted && (
                              <BellOff className="w-3.5 h-3.5 text-slate-400" />
                            )}
                            {chat.unreadCount > 0 && (
                              <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-teal-700 text-white text-[11px] font-mono-tabular font-semibold flex items-center justify-center">
                                {chat.unreadCount > 99 ? '99+' : chat.unreadCount}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </>
        )}

        {/* Mobile Bottom Thumb-Zone Navigation (hidden when active chat is open) */}
        <nav
          aria-label="Mobile navigation"
          className="md:hidden fixed bottom-0 left-0 right-0 z-30 h-16 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 grid grid-cols-3 items-center"
        >
          <button
            type="button"
            onClick={() => setMobileTab('chats')}
            className={`h-full flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
              mobileTab === 'chats'
                ? 'text-teal-700 dark:text-teal-400 font-semibold'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <MessageSquare className="w-5 h-5" />
            <span className="text-[11px]">
              Chats{totalUnread > 0 ? ` (${totalUnread})` : ''}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('people')}
            className={`h-full flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
              mobileTab === 'people'
                ? 'text-teal-700 dark:text-teal-400 font-semibold'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <Users className="w-5 h-5" />
            <span className="text-[11px]">People</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('profile')}
            className={`h-full flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
              mobileTab === 'profile'
                ? 'text-teal-700 dark:text-teal-400 font-semibold'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <UserIcon className="w-5 h-5" />
            <span className="text-[11px]">Profile</span>
          </button>
        </nav>
      </aside>

      {/* Main Conversation Pane */}
      <main
        className={`${
          activeChat ? 'flex' : 'hidden md:flex'
        } flex-1 flex-col min-w-0 h-full bg-slate-50 dark:bg-slate-950`}
      >
        {activeChat ? (
          <ChatThread
            currentUser={profile}
            chat={activeChat}
            onBackMobile={() => setActiveConvId(null)}
          />
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
            <div className="max-w-md space-y-5">
              <img
                src="/icon.svg"
                alt="Vartallap"
                className="w-16 h-16 rounded-2xl mx-auto shadow-sm"
              />
              <div className="space-y-2">
                <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                  Welcome to Vartallap
                </h1>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Select a conversation from the sidebar or start a new direct or group chat. Share your handle{' '}
                  <span className="font-medium text-teal-700 dark:text-teal-400">
                    @{profile.handle}
                  </span>{' '}
                  with friends so they can find you instantly.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => openNewChat('direct')}
                  className="min-h-[44px] px-5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium inline-flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <MessageSquarePlus className="w-4 h-4" />
                  <span>New Message</span>
                </button>
                <button
                  type="button"
                  onClick={() => openNewChat('group')}
                  className="min-h-[44px] px-5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-sm font-medium inline-flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <Users className="w-4 h-4" />
                  <span>New Group</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </main>

      <NewChatModal
        currentUser={profile}
        isOpen={showNewChat}
        initialTab={newChatInitialTab}
        onClose={() => setShowNewChat(false)}
        onSelectConversation={(convId) => setActiveConvId(convId)}
      />

      <ProfileModal
        profile={profile}
        email={firebaseUser.email || ''}
        isOpen={showProfile}
        darkMode={darkMode}
        onToggleDark={handleToggleDark}
        onProfileUpdated={setProfile}
        onSignOut={handleSignOut}
        onClose={() => setShowProfile(false)}
      />

      <OfflineIndicator />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <VartallapWorkspace />
    </ErrorBoundary>
  );
}
