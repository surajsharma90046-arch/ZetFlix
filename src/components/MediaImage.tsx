import { useState } from 'react';
import { Film, User } from 'lucide-react';

interface MediaImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackType?: 'video' | 'avatar' | 'banner';
}

export function MediaImage({ src, alt, className = '', fallbackType = 'video' }: MediaImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex items-center justify-center bg-gradient-to-br from-[#1f1f24] to-[#121216] text-neutral-500 ${className}`}
        aria-label={alt}
      >
        {fallbackType === 'avatar' ? <User className="w-5 h-5" /> : <Film className="w-6 h-6" />}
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
