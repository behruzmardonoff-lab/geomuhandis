import { SHIFT_DURATION_SECONDS } from '../game/economy';
import { formatMoney, getGeologistXpThreshold, MINE_CONFIGS } from '../game/state';
import { t, type Language } from '../game/i18n';
import type { TutorialHighlightTarget } from '../game/tutorialSteps';
import type { MineType, StageId } from '../game/types';

interface TopHudProps {
  activeStage: StageId;
  cash: number;
  incomePer30s: number;
  coresStored: number;
  omborCapacity: number;
  geologistXp: number;
  geologistLevel: number;
  reputation: number;
  claimableContracts: number;
  activeMine: MineType;
  shiftDay: number;
  shiftElapsed: number;
  creditAtRisk: boolean;
  lang: Language;
  tutorialHighlight?: TutorialHighlightTarget;
  onOpenMenu: () => void;
  onOpenContracts: () => void;
  onOpenFinance: () => void;
}

const ROOM_SUBTITLE: Record<StageId, string> = {
  majmua: 'Yagona majmua',
  xarita: 'Majmua xaritasi',
  kon: 'Kon maydoni',
  kesish: 'Kesish sexi',
  ombor: 'Markaziy ombor',
  maydalash: 'Maydalash sexi',
  lab: 'Laboratoriya',
};

export function TopHud({
  activeStage,
  cash,
  incomePer30s,
  coresStored,
  omborCapacity,
  geologistXp,
  geologistLevel,
  reputation,
  claimableContracts,
  activeMine,
  shiftDay,
  shiftElapsed,
  creditAtRisk,
  lang,
  tutorialHighlight = 'none',
  onOpenMenu,
  onOpenContracts,
  onOpenFinance,
}: TopHudProps) {
  const highlightTopHud = tutorialHighlight === 'top-hud-all';
  const mineLabel = MINE_CONFIGS[activeMine]?.label ?? 'Oltin';
  const shiftFrac = Math.min(1, Math.max(0, shiftElapsed / SHIFT_DURATION_SECONDS));
  const ringR = 10;
  const ringC = 2 * Math.PI * ringR;
  const ringDash = ringC * (1 - shiftFrac);
  const omborFull = coresStored >= omborCapacity;
  const xpThreshold = getGeologistXpThreshold(geologistLevel);
  const xpPct = Math.min(99, Math.round((geologistXp / Math.max(1, xpThreshold)) * 100));

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-20 flex flex-col items-center px-2 pt-2 sm:px-4 sm:pt-2.5">
      <div className="hud-glass pointer-events-auto flex w-full max-w-xl items-center justify-between gap-1.5 rounded-2xl px-2.5 py-1.5 sm:gap-3 sm:px-3.5 sm:py-2">
        {/* Desktop Brand + Cash & Live +$X/30s Rate */}
        <div className="flex min-w-0 items-center gap-2">
          <div className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-amber-300/50 bg-amber-500/15 text-amber-300 sm:flex">
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 3L4 8v8l8 5 8-5V8l-8-5z" strokeLinejoin="round" />
              <path d="M12 12l8-4M12 12v9M12 12L4 8" strokeLinejoin="round" opacity="0.7" />
            </svg>
          </div>
          <div className="hidden min-w-0 leading-tight sm:block">
            <h1 className="truncate text-xs font-bold tracking-tight text-amber-100">
              GeoMuhandis
            </h1>
            <p className="truncate text-[10px] font-medium text-amber-200/65">
              {activeStage === 'kon' ? `${mineLabel} koni` : ROOM_SUBTITLE[activeStage]}
            </p>
          </div>

          <div className="hidden h-6 w-px bg-amber-300/20 sm:block" />

          {/* Cash + Live Rate */}
          <div
            className={`flex flex-col leading-tight ${
              highlightTopHud ? 'tutorial-highlight-ring rounded-xl px-1.5 py-0.5' : ''
            }`}
          >
            <span
              id="hud-cash-value"
              className={`font-mono-num whitespace-nowrap text-xs font-extrabold sm:text-sm ${
                cash < 0 ? 'text-red-300' : 'text-amber-300'
              }`}
            >
              {formatMoney(cash)}
            </span>
            <span
              id="hud-income-rate"
              className="font-mono-num whitespace-nowrap text-[9px] font-bold text-emerald-300 sm:text-[10px]"
            >
              +{formatMoney(incomePer30s)}/30s
            </span>
          </div>
        </div>

        {/* Right Controls: Smena Ring · Shartnoma · Moliya · Menyu */}
        <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
          {/* Smena circular progress indicator */}
          <div
            id="hud-smena-pill"
            title={`Smena #${shiftDay}`}
            className={`flex h-8 items-center gap-1 rounded-xl border border-amber-300/30 bg-black/30 px-1.5 ${
              highlightTopHud ? 'tutorial-highlight-ring' : ''
            }`}
          >
            <span className="relative flex h-6 w-6 shrink-0 items-center justify-center">
              <svg viewBox="0 0 24 24" className="h-6 w-6 -rotate-90">
                <circle
                  cx="12"
                  cy="12"
                  r={ringR}
                  fill="none"
                  stroke="rgba(251, 191, 36, 0.22)"
                  strokeWidth="2.3"
                />
                <circle
                  cx="12"
                  cy="12"
                  r={ringR}
                  fill="none"
                  stroke={creditAtRisk || cash < 0 ? '#f87171' : '#f5b82e'}
                  strokeWidth="2.3"
                  strokeDasharray={ringC}
                  strokeDashoffset={ringDash}
                  strokeLinecap="round"
                />
              </svg>
              <span className="font-mono-num absolute text-[7.5px] font-extrabold text-amber-200">
                S{shiftDay}
              </span>
            </span>
            <span className="hidden text-[10px] font-bold text-amber-100/85 sm:inline">
              Smena
            </span>
          </div>

          {/* Shartnoma Button */}
          <button
            id="btn-open-contracts"
            type="button"
            onClick={onOpenContracts}
            title="Shartnomalar"
            className={`relative flex h-8 items-center gap-1 rounded-xl px-2 text-[10px] font-bold transition sm:px-2.5 sm:text-xs ${
              claimableContracts > 0
                ? 'hud-btn-arbitration text-amber-50'
                : 'hud-btn text-amber-100'
            } ${highlightTopHud ? 'tutorial-highlight-ring' : ''}`}
          >
            <span className="whitespace-nowrap">{t(lang, 'hudContracts')}</span>
            {claimableContracts > 0 && (
              <span className="font-mono-num inline-flex h-4 min-w-[15px] items-center justify-center rounded-full bg-emerald-500 px-1 text-[9px] font-extrabold text-white">
                {claimableContracts}
              </span>
            )}
          </button>

          {/* Moliya Button */}
          <button
            id="btn-open-finance"
            type="button"
            onClick={onOpenFinance}
            title={`Moliya · Smena #${shiftDay}`}
            className={`hud-btn relative flex h-8 items-center gap-1 rounded-xl px-2 text-[10px] font-bold sm:px-2.5 sm:text-xs ${
              creditAtRisk || cash < 0 ? 'border-red-400/80 text-red-200' : 'text-amber-100'
            } ${highlightTopHud ? 'tutorial-highlight-ring' : ''}`}
          >
            <span className="whitespace-nowrap">{t(lang, 'hudFinance')}</span>
          </button>

          {/* Menyu (pause) */}
          <button
            id="btn-open-menu"
            type="button"
            onClick={onOpenMenu}
            aria-label={t(lang, 'hudMenu')}
            title={t(lang, 'hudMenu')}
            className={`hud-btn flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-base font-bold leading-none text-amber-200 ${
              highlightTopHud ? 'tutorial-highlight-ring' : ''
            }`}
          >
            ☰
          </button>
        </div>
      </div>

      {/* Tiny Uncluttered Secondary Resource Chip Row (390x844 safe) */}
      <div
        id="hud-resource-chips"
        className="pointer-events-none mt-1 flex flex-wrap items-center justify-center gap-1 text-[9.5px] sm:text-[10px]"
      >
        <span
          title={`Ombor sig‘imi: ${coresStored}/${omborCapacity}`}
          className={`font-mono-num inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-bold backdrop-blur-md ${
            omborFull
              ? 'animate-pulse border-orange-400/85 bg-orange-950/85 text-orange-200'
              : 'border-amber-300/30 bg-[#1a130c]/75 text-amber-100/90'
          }`}
        >
          <span>📦</span>
          <span>
            {omborFull ? `Ombor to‘la (${coresStored}/${omborCapacity})` : `${coresStored}/${omborCapacity}`}
          </span>
        </span>

        <span
          title={`Geolog darajasi G${geologistLevel} (${geologistXp}/${xpThreshold} XP)`}
          className="font-mono-num inline-flex items-center gap-1 rounded-full border border-sky-300/35 bg-[#131920]/75 px-2 py-0.5 font-bold text-sky-200 backdrop-blur-md"
        >
          <span>G{geologistLevel}</span>
          <span className="text-sky-300/75">{xpPct}%</span>
        </span>

        <span
          title={`Obro‘: ${reputation}`}
          className="font-mono-num inline-flex items-center gap-1 rounded-full border border-amber-300/35 bg-[#1c150c]/75 px-2 py-0.5 font-bold text-amber-200 backdrop-blur-md"
        >
          <span>★</span>
          <span>{reputation}</span>
        </span>
      </div>
    </header>
  );
}
