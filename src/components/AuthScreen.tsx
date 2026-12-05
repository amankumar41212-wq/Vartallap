import React, { useState } from 'react';
import { MessageSquare, Moon, ShieldCheck, Smartphone, Sun, Users } from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';

interface AuthScreenProps {
  onSignIn: () => Promise<void>;
  error: string | null;
  darkMode: boolean;
  onToggleDark: () => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  onSignIn,
  error,
  darkMode,
  onToggleDark,
}) => {
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    setLoading(true);
    try {
      await onSignIn();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <header className="w-full max-w-6xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
        <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
          <img
            src="/icon.svg"
            alt="Vartallap logo"
            className="w-8 h-8 rounded-lg shrink-0"
          />
          <span className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            Vartallap
          </span>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <PWAInstallButton compact />
          <button
            onClick={onToggleDark}
            type="button"
            aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            className="min-w-[44px] min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-6 py-10">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-7 space-y-6">
            <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 dark:text-white leading-[1.1] text-balance">
              Simple, clean conversations across app and web.
            </h1>
            <p className="text-base sm:text-lg text-slate-600 dark:text-slate-400 max-w-xl leading-relaxed">
              Vartallap keeps direct messages and small group chats fast, focused, and distraction-free on every screen—whether in your browser or installed as an app.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-4 border-t border-slate-200 dark:border-slate-800">
              <div className="space-y-1.5">
                <MessageSquare className="w-5 h-5 text-teal-700 dark:text-teal-400" />
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Instant Sync
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Real-time messages, replies, edits, and unread counts across devices.
                </p>
              </div>
              <div className="space-y-1.5">
                <Users className="w-5 h-5 text-teal-700 dark:text-teal-400" />
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Direct &amp; Groups
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Find contacts by @handle or browse the directory to start chatting.
                </p>
              </div>
              <div className="space-y-1.5">
                <Smartphone className="w-5 h-5 text-teal-700 dark:text-teal-400" />
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  App + Web Ready
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Install directly to your phone or desktop home screen in one tap.
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-7 sm:p-8 shadow-sm">
              <div className="flex items-center gap-3">
                <img
                  src="/icon.svg"
                  alt="Vartallap"
                  className="w-11 h-11 rounded-xl shrink-0"
                />
                <div>
                  <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                    Sign in to Vartallap
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Pick up your chats on phone or desktop
                  </p>
                </div>
              </div>

              {error && (
                <div className="mt-5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 px-4 py-3 text-xs text-rose-700 dark:text-rose-300">
                  {error}
                </div>
              )}

              <button
                onClick={handleLogin}
                disabled={loading}
                type="button"
                className="mt-6 w-full min-h-[48px] rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white font-medium text-sm px-5 py-3 flex items-center justify-center gap-3 transition-colors cursor-pointer"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27c3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10c5.35 0 9.25-3.67 9.25-9.09c0-1.15-.15-1.81-.15-1.81Z"
                  />
                </svg>
                <span>{loading ? 'Signing in...' : 'Continue with Google'}</span>
              </button>

              <div className="mt-5 pt-5 border-t border-slate-100 dark:border-slate-800 flex items-start gap-2.5 text-xs text-slate-500 dark:text-slate-400">
                <ShieldCheck className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0 mt-0.5" />
                <span>
                  Your email remains private and is never shown in the public people directory.
                </span>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
