import { useEffect, useState } from 'react';
import { Film } from 'lucide-react';

interface MediaImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackType?: 'video' | 'avatar' | 'banner';
}

const AVATAR_COLORS = [
  'bg-red-600',
  'bg-sky-600',
  'bg-emerald-600',
  'bg-amber-600',
  'bg-indigo-600',
  'bg-rose-600',
  'bg-violet-600',
];

export function getInitials(name: string): string {
  const words = (name || '')
    .trim()
    .split(/\s+/)
    .map((w) => w.replace(/[^a-zA-Z0-9\u0900-\u097F]/g, ''))
    .filter(Boolean);
  if (words.length === 0) return 'ZF';
  if (words.length === 1) {
    const w = words[0];
    return w.length >= 2 ? (w[0] + w[1]).toUpperCase() : w[0].toUpperCase();
  }
  return (words[0][0] + words[words.length - 1][0]).toUpperCase();
}

function getAvatarBg(name: string): string {
  const clean = (name || 'ZetFlix').trim();
  let hash = 0;
  for (let i = 0; i < clean.length; i += 1) {
    hash = (hash * 31 + clean.charCodeAt(i)) >>> 0;
  }
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}

function inferInitialsFontSize(className: string): string {
  if (/(^|\s)(w-20|w-24|h-20|h-24)(\s|$)/.test(className)) return 'text-xl sm:text-2xl';
  if (/(^|\s)(w-14|w-16|h-14|h-16)(\s|$)/.test(className)) return 'text-base sm:text-lg';
  if (/(^|\s)(w-10|w-11|w-12|h-10|h-11|h-12)(\s|$)/.test(className)) return 'text-sm';
  if (/(^|\s)(w-6|w-7|h-6|h-7)(\s|$)/.test(className)) return 'text-[10px]';
  return 'text-xs';
}

export function MediaImage({ src, alt, className = '', fallbackType = 'video' }: MediaImageProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    if (fallbackType === 'banner') {
      return (
        <div
          className={`bg-black ${className}`}
          aria-label={alt}
        />
      );
    }
    if (fallbackType === 'avatar') {
      const initials = getInitials(alt);
      const bgColor = getAvatarBg(alt);
      const fontSize = inferInitialsFontSize(className);
      return (
        <div
          className={`flex items-center justify-center font-extrabold text-white select-none ${bgColor} ${fontSize} ${className}`}
          aria-label={alt}
        >
          <span className="leading-none tracking-tight">{initials}</span>
        </div>
      );
    }
    return (
      <div
        className={`flex items-center justify-center bg-gradient-to-br from-[#1f1f24] to-[#121216] text-neutral-500 ${className}`}
        aria-label={alt}
      >
        <Film className="w-6 h-6" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
