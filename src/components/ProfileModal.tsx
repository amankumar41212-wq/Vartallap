import React, { useState } from 'react';
import { Check, Copy, LogOut, Moon, Sun, X } from 'lucide-react';
import { LIMITS, normalizeHandle, updateUserProfile } from '../services/vartallapService';
import type { PublicProfile } from '../types/chat';
import { Avatar } from './Avatar';
import { PWAInstallButton } from './PWAInstallButton';

interface ProfileModalProps {
  profile: PublicProfile;
  email: string;
  isOpen: boolean;
  embedded?: boolean;
  darkMode: boolean;
  onToggleDark: () => void;
  onProfileUpdated: (updated: PublicProfile) => void;
  onSignOut: () => Promise<void>;
  onClose: () => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  profile,
  email,
  isOpen,
  embedded = false,
  darkMode,
  onToggleDark,
  onProfileUpdated,
  onSignOut,
  onClose,
}) => {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [handle, setHandle] = useState(profile.handle);
  const [bio, setBio] = useState(profile.bio);
  const [discoverable, setDiscoverable] = useState(profile.discoverable);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  React.useEffect(() => {
    setDisplayName(profile.displayName);
    setHandle(profile.handle);
    setBio(profile.bio);
    setDiscoverable(profile.discoverable);
    setFeedback(null);
  }, [profile, isOpen]);

  if (!isOpen && !embedded) return null;

  const handleCopy = () => {
    navigator.clipboard?.writeText(`@${profile.handle}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const updated = await updateUserProfile(profile, {
        displayName,
        handle,
        bio,
        discoverable,
      });
      onProfileUpdated(updated);
      setHandle(updated.handle);
      setFeedback({ type: 'ok', text: 'Profile saved.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to save profile.',
      });
    } finally {
      setSaving(false);
    }
  };

  const content = (
    <div className="flex flex-col h-full overflow-y-auto subtle-scroll">
      {!embedded && (
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Your Profile
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="min-w-[44px] min-h-[44px] rounded-xl text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      )}

      <div className="p-5 space-y-6">
        <div className="flex items-center gap-4">
          <Avatar src={profile.photoURL} name={profile.displayName} size="xl" />
          <div className="min-w-0 flex-1">
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white truncate">
              {profile.displayName}
            </h3>
            <button
              type="button"
              onClick={handleCopy}
              className="mt-1 inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
            >
              <span>@{profile.handle}</span>
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span className="text-slate-400 dark:text-slate-500">
                {copied ? 'Copied' : 'Copy handle'}
              </span>
            </button>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate">
              {email} · Private
            </p>
          </div>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Display Name
            </label>
            <input
              type="text"
              required
              maxLength={LIMITS.DISPLAY_NAME_MAX}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-700"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Username Handle
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-slate-400">@</span>
              <input
                type="text"
                required
                minLength={LIMITS.HANDLE_MIN}
                maxLength={LIMITS.HANDLE_MAX}
                value={handle}
                onChange={(e) => setHandle(normalizeHandle(e.target.value))}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 pl-8 pr-3.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-700"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Status Bio
            </label>
            <input
              type="text"
              maxLength={LIMITS.BIO_MAX}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="A short line about you"
              className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-700"
            />
          </div>

          <label className="flex items-center justify-between gap-4 py-2 cursor-pointer">
            <div>
              <span className="block text-sm font-medium text-slate-900 dark:text-white">
                Show in People Directory
              </span>
              <span className="block text-xs text-slate-500 dark:text-slate-400">
                Allow others to find you without typing your exact @handle
              </span>
            </div>
            <input
              type="checkbox"
              checked={discoverable}
              onChange={(e) => setDiscoverable(e.target.checked)}
              className="w-5 h-5 accent-teal-700 rounded cursor-pointer"
            />
          </label>

          {feedback && (
            <p
              className={`text-xs ${
                feedback.type === 'ok'
                  ? 'text-teal-700 dark:text-teal-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {feedback.text}
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-[44px] rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-sm font-medium transition-colors cursor-pointer"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </form>

        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm font-medium text-slate-800 dark:text-slate-200">
              Appearance
            </span>
            <button
              type="button"
              onClick={onToggleDark}
              className="min-h-[40px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 flex items-center gap-2 cursor-pointer"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              <span>{darkMode ? 'Light Mode' : 'Dark Mode'}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <PWAInstallButton />
            <button
              type="button"
              onClick={onSignOut}
              className="min-h-[44px] px-4 rounded-xl border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-sm font-medium inline-flex items-center gap-2 transition-colors cursor-pointer ml-auto"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  if (embedded) return content;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-sm sm:p-4">
      <div className="w-full sm:max-w-md max-h-[88vh] rounded-t-3xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden">
        {content}
      </div>
    </div>
  );
};
