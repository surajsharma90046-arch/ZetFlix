interface VerifiedBadgeProps {
  verified?: boolean;
  size?: 'xs' | 'sm' | 'md';
  showLabel?: boolean;
  className?: string;
}

export function VerifiedBadge({
  verified,
  size = 'sm',
  showLabel = false,
  className = '',
}: VerifiedBadgeProps) {
  if (!verified) return null;

  const iconSize =
    size === 'xs' ? 'w-3.5 h-3.5' : size === 'md' ? 'w-5 h-5' : 'w-4 h-4';

  return (
    <span
      className={`inline-flex items-center gap-1 shrink-0 align-middle ${className}`}
      title="ZetFlix Verified"
      aria-label="ZetFlix Verified"
    >
      <svg
        viewBox="0 0 24 24"
        className={`${iconSize} shrink-0`}
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="10.5" fill="#1d9bf0" />
        <path
          d="M9.6 15.6L6.4 12.4l1.4-1.4 1.8 1.8 5.2-5.2 1.4 1.4-6.6 6.6z"
          fill="#ffffff"
        />
      </svg>
      {showLabel && (
        <span className="text-[11px] font-semibold text-sky-400 whitespace-nowrap">
          ZetFlix Verified
        </span>
      )}
    </span>
  );
}
