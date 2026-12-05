import React, { useState } from 'react';
import { Users } from 'lucide-react';

interface AvatarProps {
  src?: string;
  name: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  isGroup?: boolean;
}

const SIZE_CLASSES = {
  sm: 'w-8 h-8 text-xs',
  md: 'w-11 h-11 text-sm',
  lg: 'w-12 h-12 text-base',
  xl: 'w-16 h-16 text-xl',
};

const PALETTES = [
  'bg-teal-700 text-white',
  'bg-slate-700 text-white',
  'bg-amber-700 text-white',
  'bg-emerald-700 text-white',
  'bg-sky-700 text-white',
  'bg-indigo-700 text-white',
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'V';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function getTone(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) | 0;
  }
  return PALETTES[Math.abs(hash) % PALETTES.length];
}

export const Avatar: React.FC<AvatarProps> = ({ src, name, size = 'md', isGroup = false }) => {
  const [imgFailed, setImgFailed] = useState(false);

  if (isGroup) {
    return (
      <div
        className={`${SIZE_CLASSES[size]} rounded-full bg-teal-700/10 dark:bg-teal-500/15 text-teal-800 dark:text-teal-300 border border-teal-700/15 dark:border-teal-400/20 flex items-center justify-center shrink-0 font-semibold`}
        aria-label={name}
      >
        <Users className={size === 'sm' ? 'w-4 h-4' : 'w-5 h-5'} />
      </div>
    );
  }

  if (src && !imgFailed) {
    return (
      <img
        src={src}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`${SIZE_CLASSES[size]} rounded-full object-cover shrink-0 bg-slate-200 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80`}
      />
    );
  }

  return (
    <div
      className={`${SIZE_CLASSES[size]} ${getTone(name)} rounded-full flex items-center justify-center shrink-0 font-semibold select-none`}
      aria-label={name}
    >
      {getInitials(name)}
    </div>
  );
};
