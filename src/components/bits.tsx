'use client';

import type { ReactNode } from 'react';

export function Card({ children, className = '' }: { children?: ReactNode; className?: string }) {
  return (
    <section
      className={`rounded-[26px] bg-white/85 ring-1 ring-slate-900/[0.06] shadow-[0_24px_50px_-30px_rgba(15,23,42,0.45)] backdrop-blur-xl ${className}`}
    >
      {children}
    </section>
  );
}

export function Eyebrow({ children }: { children: ReactNode }) {
  return <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">{children}</span>;
}

export function Why({ text }: { text: string }) {
  return (
    <div className="mt-4 rounded-2xl bg-sky-50/80 px-3.5 py-3 ring-1 ring-sky-900/[0.05]">
      <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-sky-700/80">Why</p>
      <p className="mt-1 text-[13px] leading-relaxed text-slate-700">{text}</p>
    </div>
  );
}

export function Feedback({
  value,
  onPick,
  prompt,
}: {
  value?: 'up' | 'down';
  onPick: (v: 'up' | 'down') => void;
  prompt?: string;
}) {
  const base =
    'grid h-8 w-8 place-items-center rounded-full text-[15px] leading-none ring-1 transition active:scale-95';
  return (
    <div className="mt-4 flex items-center justify-between gap-3 border-t border-slate-900/[0.06] pt-3.5">
      <span className="text-xs text-slate-500">{value ? 'Thanks — noted.' : (prompt ?? 'Was this useful?')}</span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          aria-label="Helpful"
          aria-pressed={value === 'up'}
          onClick={() => onPick('up')}
          className={`${base} ${
            value === 'up' ? 'bg-emerald-100 ring-emerald-400' : 'bg-white ring-slate-200 opacity-75 hover:opacity-100'
          }`}
        >
          👍
        </button>
        <button
          type="button"
          aria-label="Not helpful"
          aria-pressed={value === 'down'}
          onClick={() => onPick('down')}
          className={`${base} ${
            value === 'down' ? 'bg-rose-100 ring-rose-400' : 'bg-white ring-slate-200 opacity-75 hover:opacity-100'
          }`}
        >
          👎
        </button>
      </div>
    </div>
  );
}
