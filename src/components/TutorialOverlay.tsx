import { useEffect } from 'react';
import { t, type Language } from '../game/i18n';
import { TUTORIAL_STEPS, type MascotExpression } from '../game/tutorialSteps';

interface TutorialOverlayProps {
  active: boolean;
  stepIndex: number;
  lang: Language;
  onPrev: () => void;
  onNext: () => void;
  onJumpToStep: (index: number) => void;
  onSkip: () => void;
  onFinish: () => void;
}

function GeologistMascotSvg({ expression }: { expression: MascotExpression }) {
  const isExcited = expression === 'excited' || expression === 'thumbsup';
  const isPointing = expression === 'point';

  return (
    <svg
      viewBox="0 0 80 84"
      className="h-14 w-14 shrink-0 drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)] sm:h-16 sm:w-16"
      role="img"
      aria-label="Kaskali geolog"
    >
      {/* Subtle brass-tinted circular backdrop */}
      <defs>
        <radialGradient id="geoMascotBg" cx="50%" cy="35%" r="60%">
          <stop offset="0%" stopColor="#3c3020" />
          <stop offset="100%" stopColor="#1b150e" />
        </radialGradient>
        <linearGradient id="hardhatGrad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#ffe159" />
          <stop offset="55%" stopColor="#ffd026" />
          <stop offset="100%" stopColor="#e3a615" />
        </linearGradient>
        <linearGradient id="overallsGrad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#3b86db" />
          <stop offset="100%" stopColor="#235fa3" />
        </linearGradient>
      </defs>

      <circle cx="40" cy="43" r="37" fill="url(#geoMascotBg)" stroke="#e8b84b" strokeWidth="2.2" />

      {/* Blue Overalls & Light Shirt Torso */}
      <path d="M16 74 C18 59 26 54 40 54 C54 54 62 59 64 74 Z" fill="#dbeafe" />
      <path d="M21 75 L23 58 L30 58 L31 64 L49 64 L50 58 L57 58 L59 75 Z" fill="url(#overallsGrad)" />
      {/* Overalls Pocket + Brass Buttons */}
      <rect x="33" y="66" width="14" height="7" rx="2" fill="#2563a8" stroke="#1d4d85" strokeWidth="1" />
      <circle cx="27" cy="61.5" r="1.8" fill="#ffd026" />
      <circle cx="53" cy="61.5" r="1.8" fill="#ffd026" />

      {/* Neck */}
      <rect x="35" y="48" width="10" height="8" rx="3.5" fill="#eab68d" />

      {/* Ears */}
      <circle cx="23.5" cy="39" r="3.4" fill="#eab68d" />
      <circle cx="56.5" cy="39" r="3.4" fill="#eab68d" />

      {/* Face */}
      <rect x="24" y="25" width="32" height="27" rx="13.5" fill="#f7c9a2" />

      {/* Subtle rosy cheeks */}
      <ellipse cx="29.5" cy="42" rx="3" ry="1.8" fill="#f08c7a" opacity="0.45" />
      <ellipse cx="50.5" cy="42" rx="3" ry="1.8" fill="#f08c7a" opacity="0.45" />

      {/* Eyes */}
      {isExcited ? (
        <>
          <path d="M30.5 37.5 Q33.5 34.5 36.5 37.5" fill="none" stroke="#1e293b" strokeWidth="2.1" strokeLinecap="round" />
          <path d="M43.5 37.5 Q46.5 34.5 49.5 37.5" fill="none" stroke="#1e293b" strokeWidth="2.1" strokeLinecap="round" />
        </>
      ) : (
        <>
          <circle cx="33.5" cy="37.2" r="2.2" fill="#1e293b" />
          <circle cx="46.5" cy="37.2" r="2.2" fill="#1e293b" />
          <circle cx="34.2" cy="36.4" r="0.7" fill="#ffffff" />
          <circle cx="47.2" cy="36.4" r="0.7" fill="#ffffff" />
        </>
      )}

      {/* Eyebrows */}
      <path
        d={isPointing ? 'M30 33.2 Q33.5 31.2 37 33' : 'M30 33.5 Q33.5 32 37 33.5'}
        fill="none"
        stroke="#6b4423"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d={isPointing ? 'M43 33 Q46.5 31.2 50 33.2' : 'M43 33.5 Q46.5 32 50 33.5'}
        fill="none"
        stroke="#6b4423"
        strokeWidth="1.6"
        strokeLinecap="round"
      />

      {/* Friendly Smile */}
      {isExcited ? (
        <path
          d="M34 43.2 Q40 49.5 46 43.2 Z"
          fill="#9f3a2a"
          stroke="#7a291d"
          strokeWidth="1.1"
          strokeLinejoin="round"
        />
      ) : (
        <path
          d="M34.5 43.5 Q40 48.2 45.5 43.5"
          fill="none"
          stroke="#7a291d"
          strokeWidth="2"
          strokeLinecap="round"
        />
      )}

      {/* Yellow Hardhat (#ffd026) */}
      <path
        d="M21 29 C21 15.5 29.5 9.5 40 9.5 C50.5 9.5 59 15.5 59 29 Z"
        fill="url(#hardhatGrad)"
        stroke="#c98e10"
        strokeWidth="1.3"
      />
      {/* Hardhat center ridge */}
      <path
        d="M35.5 10.5 C36.5 8.8 43.5 8.8 44.5 10.5 L45.5 26.5 L34.5 26.5 Z"
        fill="#ffe878"
        opacity="0.72"
      />
      {/* Headlamp badge */}
      <rect x="36.5" y="18.5" width="7" height="5" rx="1.6" fill="#2d3748" stroke="#f5b82e" strokeWidth="1" />
      <circle cx="40" cy="21" r="1.5" fill="#fef08a" />
      {/* Hardhat brim */}
      <path
        d="M17.5 28.5 Q40 32.8 62.5 28.5 Q61 25.5 40 26.8 Q19 25.5 17.5 28.5 Z"
        fill="#f5b82e"
        stroke="#b87d0b"
        strokeWidth="1.1"
      />

      {/* Optional subtle thumbs-up / geology pick badge on final step */}
      {expression === 'thumbsup' && (
        <g transform="translate(57, 54)">
          <circle cx="8" cy="8" r="8" fill="#10b981" stroke="#fef08a" strokeWidth="1.4" />
          <path d="M5 8.2 L7.2 10.5 L11.5 5.8" fill="none" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      )}
    </svg>
  );
}

export function TutorialOverlay({
  active,
  stepIndex,
  lang,
  onPrev,
  onNext,
  onJumpToStep,
  onSkip,
  onFinish,
}: TutorialOverlayProps) {
  const totalSteps = TUTORIAL_STEPS.length;
  const clampedIndex = Math.max(0, Math.min(totalSteps - 1, stepIndex));
  const step = TUTORIAL_STEPS[clampedIndex];
  const isFirst = clampedIndex === 0;
  const isLast = clampedIndex === totalSteps - 1;

  // Keyboard navigation while tour is active
  useEffect(() => {
    if (!active) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onSkip();
      } else if (e.key === 'ArrowRight' || e.key === 'Enter') {
        e.preventDefault();
        if (isLast) onFinish();
        else onNext();
      } else if (e.key === 'ArrowLeft' && !isFirst) {
        e.preventDefault();
        onPrev();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [active, isFirst, isLast, onFinish, onNext, onPrev, onSkip]);

  if (!active || !step) return null;

  return (
    <aside
      id="tutorial-overlay"
      role="dialog"
      aria-live="polite"
      aria-label="Ekskursiya"
      className="pointer-events-none fixed inset-x-0 bottom-[78px] z-40 flex justify-center px-2.5 pb-1 sm:bottom-[84px] sm:px-4"
    >
      <div className="hud-glass pointer-events-auto w-full max-w-md rounded-2xl border border-amber-300/60 p-3 text-amber-50 shadow-[0_12px_36px_rgba(0,0,0,0.58)] sm:p-3.5">
        {/* Top Meta Row: Mascot Name + Step Pill + Skip */}
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/45 bg-amber-500/20 px-2 py-0.5 text-[10px] font-extrabold tracking-wide text-amber-200">
              <span>🪖</span>
              <span className="truncate">{t(lang, 'tourMascotName')}</span>
            </span>
            <span className="font-mono-num whitespace-nowrap rounded-full border border-amber-300/25 bg-black/35 px-2 py-0.5 text-[10px] font-bold text-amber-300">
              {clampedIndex + 1}/{totalSteps}
            </span>
          </div>

          <button
            id="btn-tutorial-skip"
            type="button"
            onClick={onSkip}
            className="whitespace-nowrap rounded-lg px-2 py-0.5 text-[10.5px] font-bold text-amber-200/75 transition hover:bg-amber-400/15 hover:text-amber-100"
          >
            {t(lang, 'tourSkip')}
          </button>
        </div>

        {/* Mascot + Speech Text */}
        <div className="flex items-start gap-2.5 sm:gap-3">
          <GeologistMascotSvg expression={step.expression} />
          <div className="min-w-0 flex-1">
            <h2 className="text-[13px] font-extrabold leading-snug text-amber-100 sm:text-sm">
              {step.title}
            </h2>
            <p className="mt-1 text-[11.5px] leading-relaxed text-amber-100/88 sm:text-xs">
              {step.body}
            </p>
          </div>
        </div>

        {/* Progress Dots + Navigation Buttons */}
        <div className="mt-3 flex items-center justify-between gap-2 border-t border-amber-300/20 pt-2.5">
          {/* Dots */}
          <div className="flex items-center gap-1" aria-label="Ekskursiya bosqichlari">
            {TUTORIAL_STEPS.map((s, idx) => {
              const isCurrent = idx === clampedIndex;
              const isDone = idx < clampedIndex;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onJumpToStep(idx)}
                  aria-label={`${idx + 1}-bosqich: ${s.title}`}
                  className={`h-2 rounded-full transition-all ${
                    isCurrent
                      ? 'w-5 bg-amber-300 shadow-[0_0_8px_rgba(255,208,38,0.85)]'
                      : isDone
                        ? 'w-2 bg-amber-400/65 hover:bg-amber-300/85'
                        : 'w-2 bg-amber-100/25 hover:bg-amber-100/45'
                  }`}
                />
              );
            })}
          </div>

          {/* Back + Next/Finish */}
          <div className="flex shrink-0 items-center gap-1.5">
            {!isFirst && (
              <button
                id="btn-tutorial-prev"
                type="button"
                onClick={onPrev}
                className="hud-btn rounded-xl px-2.5 py-1.5 text-[11px] font-bold text-amber-200 sm:px-3 sm:text-xs"
              >
                {t(lang, 'tourBack')}
              </button>
            )}
            <button
              id="btn-tutorial-next"
              type="button"
              onClick={isLast ? onFinish : onNext}
              className="hud-btn-arbitration rounded-xl px-3.5 py-1.5 text-[11px] font-extrabold text-amber-50 sm:px-4 sm:text-xs"
            >
              {isLast ? t(lang, 'tourFinish') : t(lang, 'tourNext')}
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}
