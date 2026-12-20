import type { WearAdvice, WearLevel } from '@/lib/clothing';
import { Card, Eyebrow, Feedback, Why } from './bits';

const LEVEL_STYLE: Record<WearLevel, { label: string; className: string }> = {
  freezing: { label: 'Freezing', className: 'bg-sky-100 text-sky-800' },
  cold: { label: 'Cold', className: 'bg-sky-100 text-sky-800' },
  chilly: { label: 'Chilly', className: 'bg-teal-100 text-teal-800' },
  cool: { label: 'Cool', className: 'bg-teal-100 text-teal-800' },
  mild: { label: 'Mild', className: 'bg-emerald-100 text-emerald-800' },
  warm: { label: 'Warm', className: 'bg-amber-100 text-amber-800' },
  hot: { label: 'Hot', className: 'bg-orange-100 text-orange-800' },
};

export default function WearCard({
  advice,
  feedback,
  onFeedback,
}: {
  advice: WearAdvice;
  feedback?: 'up' | 'down';
  onFeedback: (v: 'up' | 'down') => void;
}) {
  const level = LEVEL_STYLE[advice.level];

  return (
    <Card className="animate-rise p-5">
      <div className="flex items-center justify-between gap-3">
        <Eyebrow>{advice.forTomorrow ? 'What to wear · tomorrow' : 'What to wear'}</Eyebrow>
        <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${level.className}`}>{level.label}</span>
      </div>

      <h2 className="mt-2 text-[22px] font-semibold leading-snug tracking-tight text-slate-900">{advice.headline}</h2>
      <p className="mt-1 text-sm text-slate-500">{advice.sub}</p>

      <ul className="mt-4 grid grid-cols-2 gap-2">
        {advice.items.map((item) => (
          <li
            key={item.label}
            className="flex items-center gap-2.5 rounded-2xl bg-slate-50/90 px-3 py-2.5 ring-1 ring-slate-900/[0.03]"
          >
            <span className="text-xl leading-none" aria-hidden="true">
              {item.emoji}
            </span>
            <span className="text-[13px] font-medium leading-tight text-slate-800">{item.label}</span>
          </li>
        ))}
      </ul>

      {advice.notes.length > 0 && (
        <ul className="mt-4 space-y-1.5">
          {advice.notes.map((note) => (
            <li key={note} className="flex gap-2 text-[13px] leading-snug text-slate-600">
              <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-slate-400" aria-hidden="true" />
              <span>{note}</span>
            </li>
          ))}
        </ul>
      )}

      <Why text={advice.why} />
      <Feedback value={feedback} onPick={onFeedback} prompt="Does this outfit call feel right?" />
    </Card>
  );
}
