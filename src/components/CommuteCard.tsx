import type { CommuteAdvice, Verdict } from '@/lib/commute';
import { Card, Eyebrow, Feedback, Why } from './bits';

const VERDICT_STYLE: Record<Verdict, { label: string; className: string }> = {
  bike: { label: 'Bike', className: 'bg-emerald-100 text-emerald-800' },
  maybe: { label: 'Bike, with care', className: 'bg-amber-100 text-amber-800' },
  transit: { label: 'Metro or bus', className: 'bg-sky-100 text-sky-800' },
};

export default function CommuteCard({
  advice,
  feedback,
  onFeedback,
}: {
  advice: CommuteAdvice;
  feedback?: 'up' | 'down';
  onFeedback: (v: 'up' | 'down') => void;
}) {
  return (
    <Card className="animate-rise p-5" >
      <div className="flex items-center justify-between gap-3">
        <Eyebrow>How to commute</Eyebrow>
        <span className="text-[11px] font-medium text-slate-400">Bike vs metro / bus</span>
      </div>

      <h2 className="mt-2 text-[26px] font-semibold leading-tight tracking-tight text-slate-900">{advice.headline}</h2>
      <p className="mt-1 text-sm text-slate-500">{advice.sub}</p>

      <div className="mt-4 space-y-2">
        {advice.windows.map((w) => {
          const style = VERDICT_STYLE[w.verdict];
          return (
            <div key={w.key} className="rounded-2xl bg-slate-50/90 p-3.5 ring-1 ring-slate-900/[0.03]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">{w.label}</span>
                <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${style.className}`}>
                  {style.label}
                </span>
              </div>
              {w.bestLabel && (
                <p className="mt-1.5 text-[15px] font-semibold text-slate-900">Best window {w.bestLabel}</p>
              )}
              <p className="mt-1 text-[13px] leading-snug text-slate-600">{w.reason}</p>
            </div>
          );
        })}
      </div>

      {advice.caution && (
        <div className="mt-3 flex gap-2.5 rounded-2xl bg-amber-50 px-3.5 py-3 ring-1 ring-amber-900/10">
          <span aria-hidden="true">⚠️</span>
          <p className="text-[13px] leading-snug text-amber-900">{advice.caution}</p>
        </div>
      )}

      {advice.tomorrow && <p className="mt-3 text-[13px] text-slate-500">{advice.tomorrow.text}</p>}

      <Why text={advice.why} />
      <Feedback value={feedback} onPick={onFeedback} prompt="Does this commute call feel right?" />
    </Card>
  );
}
