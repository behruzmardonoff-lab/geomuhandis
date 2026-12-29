import { useState } from 'react';
import { SHIFT_DURATION_SECONDS } from '../game/economy';
import { formatMoney, getGeologistXpThreshold } from '../game/state';
import { t, type Language } from '../game/i18n';
import type { TutorialHighlightTarget } from '../game/tutorialSteps';

interface TopHudProps {
  cash: number;
  incomePer30s: number;
  coresStored: number;
  omborCapacity: number;
  geologistXp: number;
  geologistLevel: number;
  reputation: number;
  shiftDay: number;
  shiftElapsed: number;
  creditAtRisk: boolean;
  lang: Language;
  tutorialHighlight?: TutorialHighlightTarget;
  onOpenMenu: () => void;
  onOpenFinance?: () => void;
}

export function TopHud({
  cash,
  incomePer30s,
  coresStored,
  omborCapacity,
  geologistXp,
  geologistLevel,
  reputation,
  shiftDay,
  shiftElapsed,
  creditAtRisk,
  lang,
  tutorialHighlight = 'none',
  onOpenMenu,
  onOpenFinance,
}: TopHudProps) {
  const [showRatePopup, setShowRatePopup] = useState(false);

  const highlightTopHud = tutorialHighlight === 'top-hud-all';
  const shiftFrac = Math.min(1, Math.max(0, shiftElapsed / SHIFT_DURATION_SECONDS));
  const ringR = 10.5;
  const ringC = 2 * Math.PI * ringR;
  const ringDash = ringC * (1 - shiftFrac);
  const omborFull = coresStored >= omborCapacity;
  const xpThreshold = getGeologistXpThreshold(geologistLevel);
  const xpPct = Math.min(99, Math.round((geologistXp / Math.max(1, xpThreshold)) * 100));

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-20 flex flex-col items-center px-2 pt-[max(0.375rem,env(safe-area-inset-top))] sm:px-3">
      <div
        className={`hud-glass pointer-events-auto flex h-[46px] w-full max-w-xl items-center justify-between gap-1 rounded-2xl px-1.5 sm:gap-2 sm:px-2.5 ${
          highlightTopHud ? 'tutorial-highlight-ring' : ''
        }`}
      >
        {/* Left: Compact Pause Menu Button */}
        <button
          id="btn-open-menu"
          type="button"
          onClick={onOpenMenu}
          aria-label={t(lang, 'hudMenu')}
          title={t(lang, 'hudMenu')}
          className="hud-btn flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-[15px] font-bold leading-none text-amber-200"
        >
          ☰
        </button>

        {/* Center/Right: Clean Icon + Bold Number Pills ONLY (zero wrapping at 390x844) */}
        <div className="flex min-w-0 flex-1 items-center justify-end gap-1 sm:gap-1.5">
          {/* Cash Pill (+ tiny +$X underneath) */}
          <button
            type="button"
            onClick={() => {
              setShowRatePopup((v) => !v);
              if (onOpenFinance && showRatePopup) onOpenFinance();
            }}
            title={`Kassa · +${formatMoney(incomePer30s)}/30s`}
            className="flex h-8 min-w-0 shrink items-center gap-1 rounded-xl border border-amber-300/35 bg-black/35 px-1.5 text-left transition hover:border-amber-300/70 sm:px-2"
          >
            <div className="flex min-w-0 flex-col leading-none">
              <span
                id="hud-cash-value"
                className={`font-mono-num whitespace-nowrap text-[11.5px] font-extrabold tracking-tight sm:text-[13px] ${
                  cash < 0 ? 'text-red-300' : 'text-amber-300'
                }`}
              >
                {formatMoney(cash)}
              </span>
              <span
                id="hud-income-rate"
                className="font-mono-num mt-[1px] whitespace-nowrap text-[8px] font-bold text-emerald-300/95 sm:text-[9px]"
              >
                +{formatMoney(incomePer30s)}
              </span>
            </div>
          </button>

          {/* Ombor Capacity Pill */}
          <div
            id="hud-ombor-pill"
            title={`Ombor sig‘imi: ${coresStored}/${omborCapacity}`}
            className={`font-mono-num flex h-8 shrink-0 items-center gap-1 rounded-xl border px-1.5 text-[10.5px] font-extrabold sm:px-2 sm:text-xs ${
              omborFull
                ? 'animate-pulse border-orange-400/90 bg-orange-950/85 text-orange-200'
                : 'border-amber-300/25 bg-black/30 text-amber-100/95'
            }`}
          >
            <svg
              viewBox="0 0 20 20"
              className={`h-3 w-3 shrink-0 ${omborFull ? 'text-orange-300' : 'text-sky-300'}`}
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
            >
              <path d="M3 7.5L10 3.5l7 4v8a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-8z" strokeLinejoin="round" />
              <path d="M7.5 16.5V11h5v5.5" strokeLinejoin="round" />
            </svg>
            <span className="whitespace-nowrap">
              {coresStored}/{omborCapacity}
            </span>
          </div>

          {/* Geolog Level Pill */}
          <div
            id="hud-geolog-pill"
            title={`Geolog darajasi G${geologistLevel} (${geologistXp}/${xpThreshold} XP · ${xpPct}%)`}
            className="font-mono-num flex h-8 shrink-0 items-center gap-0.5 rounded-xl border border-sky-300/30 bg-[#121922]/75 px-1.5 text-[10.5px] font-extrabold text-sky-200 sm:px-2 sm:text-xs"
          >
            <svg
              viewBox="0 0 20 20"
              className="h-3 w-3 shrink-0 text-amber-300"
              fill="currentColor"
            >
              <path d="M4 12a6 6 0 0 1 12 0v1H4v-1zm-1.5 2h15a.75.75 0 0 1 0 1.5h-15a.75.75 0 0 1 0-1.5z" />
            </svg>
            <span className="whitespace-nowrap">G{geologistLevel}</span>
          </div>

          {/* Reputation Pill */}
          <div
            id="hud-rep-pill"
            title={`Obro‘: ${reputation}`}
            className="font-mono-num flex h-8 shrink-0 items-center gap-0.5 rounded-xl border border-amber-300/30 bg-black/30 px-1.5 text-[10.5px] font-extrabold text-amber-200 sm:px-2 sm:text-xs"
          >
            <span className="text-[10px] text-amber-300">★</span>
            <span className="whitespace-nowrap">{reputation}</span>
          </div>

          {/* Compact Circular Shift Ring (S5) */}
          <button
            id="hud-smena-pill"
            type="button"
            onClick={onOpenFinance}
            title={`Smena #${shiftDay}${creditAtRisk ? ' · Qarz xavfi!' : ''}`}
            className={`relative flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border bg-black/35 transition hover:border-amber-300/75 ${
              creditAtRisk || cash < 0 ? 'border-red-400/80' : 'border-amber-300/30'
            }`}
          >
            <svg viewBox="0 0 26 26" className="h-[26px] w-[26px] -rotate-90">
              <circle
                cx="13"
                cy="13"
                r={ringR}
                fill="none"
                stroke="rgba(251, 191, 36, 0.22)"
                strokeWidth="2.3"
              />
              <circle
                cx="13"
                cy="13"
                r={ringR}
                fill="none"
                stroke={creditAtRisk || cash < 0 ? '#f87171' : '#f5b82e'}
                strokeWidth="2.3"
                strokeDasharray={ringC}
                strokeDashoffset={ringDash}
                strokeLinecap="round"
              />
            </svg>
            <span className="font-mono-num absolute text-[8px] font-extrabold text-amber-100">
              S{shiftDay}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}
