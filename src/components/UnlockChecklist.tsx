import type { UnlockEvaluation } from '../game/unlockRules';

interface UnlockChecklistProps {
  evaluation: UnlockEvaluation;
  title?: string;
  compact?: boolean;
}

export function UnlockChecklist({
  evaluation,
  title = 'Ochish shartlari',
  compact = false,
}: UnlockChecklistProps) {
  const metCount = evaluation.conditions.filter((c) => c.met).length;
  const totalCount = evaluation.conditions.length;

  return (
    <div
      className={`rounded-xl border border-amber-300/25 bg-[#16100a]/80 backdrop-blur-sm ${
        compact ? 'px-2.5 py-1.5' : 'px-3 py-2'
      }`}
    >
      <div className="mb-1 flex items-center justify-between gap-2">
        <span className="text-[9.5px] font-extrabold tracking-wide text-amber-300/85 uppercase">
          {title}
        </span>
        <span
          className={`font-mono-num text-[9.5px] font-bold ${
            evaluation.allMet ? 'text-emerald-300' : 'text-amber-200/70'
          }`}
        >
          {metCount}/{totalCount}
        </span>
      </div>

      <ul className={compact ? 'space-y-0.5' : 'space-y-1'}>
        {evaluation.conditions.map((cond, idx) => (
          <li
            key={`${cond.label}-${idx}`}
            className="flex items-center justify-between gap-2 text-[10.5px] leading-tight"
          >
            <span className="flex min-w-0 items-center gap-1.5">
              <span
                className={`inline-flex w-3.5 shrink-0 items-center justify-center font-extrabold ${
                  cond.met ? 'text-emerald-300' : 'text-amber-200/40'
                }`}
              >
                {cond.met ? '✓' : '○'}
              </span>
              <span
                className={`truncate ${
                  cond.met ? 'font-semibold text-emerald-100/95' : 'font-medium text-amber-100/65'
                }`}
              >
                {cond.label}
              </span>
            </span>

            <span
              className={`font-mono-num shrink-0 text-[10px] font-bold ${
                cond.met ? 'text-emerald-300' : 'text-amber-200/55'
              }`}
            >
              {cond.met ? String(cond.target) : `${cond.current} / ${cond.target}`}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
