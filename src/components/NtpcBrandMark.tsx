interface NtpcBrandMarkProps {
  compact?: boolean;
}

export function SafetyHardHatIcon({ className = 'w-11 h-9' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Helmet dome */}
      <path
        d="M12 30C12 16.5 21 8 33.5 8C46 8 53 16.5 53 28.5L56 30.5C57.5 31.5 56.8 34 54.5 34.8C43.5 38.5 24 39.5 10.5 36.2C7.5 35.4 6.8 31.8 9.6 30.6L12 30Z"
        fill="#FFC107"
        stroke="#E09F00"
        strokeWidth="2"
      />
      {/* Top center ridge */}
      <path
        d="M27 8.8C29.5 7.5 35 7.5 37.5 8.8L39.5 25.5C35.5 26.5 29.5 26.5 25.5 25.5L27 8.8Z"
        fill="#FFD54F"
      />
      {/* Side highlight ribs */}
      <path
        d="M21 14C18.5 18 17.5 23 17.5 28"
        stroke="#FFF3C4"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <path
        d="M44 13.5C46.5 17.5 47.5 22 47.8 27"
        stroke="#F59E0B"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      {/* Front brim curve */}
      <path
        d="M8.5 33.5C21 38.2 42 37.5 55.5 32.8"
        stroke="#D97706"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function NtpcLogoBadge({ compact = false }: NtpcBrandMarkProps) {
  return (
    <div
      className={`inline-flex flex-col items-center justify-center bg-white border-[2.5px] border-[#0B4DA2] shadow-sm ${
        compact ? 'rounded-xl px-3 py-1' : 'rounded-2xl px-6 py-2'
      }`}
    >
      <span
        className={`font-bold text-[#0B4DA2] leading-tight tracking-wide ${
          compact ? 'text-[11px]' : 'text-lg sm:text-xl'
        }`}
      >
        एनटीपीसी
      </span>
      <span
        className={`font-display font-extrabold text-[#0B4DA2] leading-none tracking-tight ${
          compact ? 'text-base' : 'text-3xl sm:text-4xl'
        }`}
      >
        NTPC
      </span>
    </div>
  );
}

export function SafetyTrackWordmark({ size = 'lg' }: { size?: 'md' | 'lg' }) {
  return (
    <div className="inline-flex items-center gap-1.5">
      <SafetyHardHatIcon
        className={size === 'lg' ? 'w-12 h-9 sm:w-14 sm:h-10 -rotate-6 shrink-0' : 'w-8 h-6 -rotate-6 shrink-0'}
      />
      <span
        className={`font-display italic font-extrabold tracking-tight leading-none ${
          size === 'lg' ? 'text-3xl sm:text-4xl' : 'text-xl'
        }`}
      >
        <span className="text-[#0B4DA2]">Safety</span>
        <span className="text-[#139B38]">Track</span>
      </span>
    </div>
  );
}
