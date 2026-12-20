import { iconFor } from '@/lib/format';

type IconProps = { className?: string };

export function WeatherIcon({ code, isDay = true, className }: { code: number; isDay?: boolean; className?: string }) {
  const key = iconFor(code, isDay);

  if (key === 'sun') {
    return (
      <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
        <circle cx="32" cy="32" r="12" fill="#FBBF24" />
        <g stroke="#FBBF24" strokeWidth="4.5" strokeLinecap="round">
          <line x1="32" y1="8" x2="32" y2="14" />
          <line x1="32" y1="50" x2="32" y2="56" />
          <line x1="8" y1="32" x2="14" y2="32" />
          <line x1="50" y1="32" x2="56" y2="32" />
          <line x1="15" y1="15" x2="19.3" y2="19.3" />
          <line x1="44.7" y1="44.7" x2="49" y2="49" />
          <line x1="49" y1="15" x2="44.7" y2="19.3" />
          <line x1="19.3" y1="44.7" x2="15" y2="49" />
        </g>
      </svg>
    );
  }

  if (key === 'moon') {
    return (
      <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
        <path d="M40 10 A 22 22 0 1 0 54 40 A 17 17 0 1 1 40 10 Z" fill="#A5B4FC" />
        <circle cx="46" cy="16" r="1.8" fill="#C7D2FE" />
        <circle cx="52" cy="26" r="1.4" fill="#C7D2FE" />
      </svg>
    );
  }

  if (key === 'cloud-sun') {
    return (
      <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
        <circle cx="24" cy="24" r="10" fill="#FBBF24" />
        <g stroke="#FBBF24" strokeWidth="3.5" strokeLinecap="round">
          <line x1="24" y1="5" x2="24" y2="9" />
          <line x1="6" y1="24" x2="10" y2="24" />
          <line x1="11" y1="11" x2="14" y2="14" />
          <line x1="37" y1="11" x2="34" y2="14" />
        </g>
        <g fill="#E2E8F0">
          <circle cx="26" cy="40" r="9" />
          <circle cx="37" cy="33" r="12" />
          <circle cx="48" cy="41" r="8" />
          <rect x="22" y="40" width="30" height="10" rx="5" />
        </g>
      </svg>
    );
  }

  if (key === 'rain' || key === 'drizzle' || key === 'snow' || key === 'storm') {
    const dropCount = key === 'drizzle' ? 2 : 3;
    const dropY = 51;
    const drops = key === 'snow' ? [24, 34, 44] : dropCount === 2 ? [27, 39] : [23, 33, 43];
    const cloudFill = key === 'storm' ? '#94A3B8' : '#CBD5E1';
    return (
      <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
        {key === 'storm' && <path d="M34 44 L26 56 H32 L29 64 L41 51 H34 L37 44 Z" fill="#F59E0B" />}
        <g fill={cloudFill}>
          <circle cx="22" cy="30" r="10" />
          <circle cx="34" cy="23" r="13" />
          <circle cx="46" cy="31" r="9" />
          <rect x="18" y="30" width="32" height="11" rx="5.5" />
        </g>
        {key === 'snow' ? (
          <g fill="#93C5FD">
            <circle cx="24" cy="51" r="2.6" />
            <circle cx="34" cy="55" r="2.6" />
            <circle cx="44" cy="51" r="2.6" />
          </g>
        ) : (
          <g stroke="#38BDF8" strokeWidth="4" strokeLinecap="round">
            {drops.map((x) => (
              <line key={x} x1={x} y1={dropY - 2} x2={x - 3} y2={dropY + 5} />
            ))}
          </g>
        )}
      </svg>
    );
  }

  if (key === 'fog') {
    return (
      <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
        <g fill="#CBD5E1">
          <circle cx="22" cy="28" r="10" />
          <circle cx="34" cy="21" r="13" />
          <circle cx="46" cy="29" r="9" />
          <rect x="18" y="28" width="32" height="11" rx="5.5" />
        </g>
        <g stroke="#94A3B8" strokeWidth="4" strokeLinecap="round">
          <line x1="16" y1="48" x2="48" y2="48" />
          <line x1="20" y1="57" x2="44" y2="57" />
        </g>
      </svg>
    );
  }

  // cloud (default)
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <g fill="#CBD5E1">
        <circle cx="22" cy="36" r="11" />
        <circle cx="35" cy="28" r="14" />
        <circle cx="46" cy="37" r="10" />
        <rect x="18" y="36" width="32" height="12" rx="6" />
      </g>
    </svg>
  );
}

export function ChevronDown({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

export function SearchIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  );
}

export function LocateIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="7" />
      <circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none" />
      <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
    </svg>
  );
}

export function CloseIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" className={className} aria-hidden="true">
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  );
}
