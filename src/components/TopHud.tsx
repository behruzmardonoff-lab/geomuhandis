import { SHIFT_DURATION_SECONDS } from '../game/economy';
import { formatMoney, MINE_CONFIGS } from '../game/state';
import type { MineType, StageId } from '../game/types';

interface TopHudProps {
  activeStage: StageId;
  cash: number;
  rawCoreQueue: number;
  halfCoresStored: number;
  driedCount: number;
  duplicateCount: number;
  pulverizedCount: number;
  analyzedCount: number;
  reputation: number;
  rigCount: number;
  truckCount: number;
  pendingLogistics: number;
  activeMine: MineType;
  shiftDay: number;
  shiftElapsed: number;
  creditAtRisk: boolean;
  muted: boolean;
  onToggleMute: () => void;
  onOpenFinance: () => void;
}

const ROOM_SUBTITLE: Record<StageId, string> = {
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
  rawCoreQueue,
  halfCoresStored,
  driedCount,
  duplicateCount,
  pulverizedCount,
  analyzedCount,
  reputation,
  rigCount,
  truckCount,
  pendingLogistics,
  activeMine,
  shiftDay,
  shiftElapsed,
  creditAtRisk,
  muted,
  onToggleMute,
  onOpenFinance,
}: TopHudProps) {
  const mineLabel = MINE_CONFIGS[activeMine]?.label ?? 'Oltin';
  const shiftFrac = Math.min(1, Math.max(0, shiftElapsed / SHIFT_DURATION_SECONDS));
  const ringR = 9;
  const ringC = 2 * Math.PI * ringR;
  const ringDash = ringC * (1 - shiftFrac);

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-20 flex justify-center px-2 pt-2 sm:px-4 sm:pt-3">
      <div className="hud-glass pointer-events-auto flex w-full max-w-xl items-center justify-between gap-1 rounded-2xl px-2 py-1.5 sm:gap-2.5 sm:px-3.5 sm:py-2">
        {/* Brand */}
        <div className="flex min-w-0 items-center gap-1.5">
          <div className="hidden h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-amber-300/50 bg-amber-500/15 text-amber-300 sm:flex">
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 3L4 8v8l8 5 8-5V8l-8-5z" strokeLinejoin="round" />
              <path d="M12 12l8-4M12 12v9M12 12L4 8" strokeLinejoin="round" opacity="0.7" />
            </svg>
          </div>
          <div className="min-w-0 leading-tight">
            <h1 className="truncate text-[11px] font-bold tracking-tight text-amber-100 sm:text-sm">
              GeoMuhandis
            </h1>
            <p className="truncate text-[8.5px] font-medium text-amber-200/65 sm:text-[10px]">
              {activeStage === 'kon' ? `${mineLabel} koni` : ROOM_SUBTITLE[activeStage]}
            </p>
          </div>
        </div>

        {/* Room-Aware Counters */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
          {/* Cash */}
          <div className="flex flex-col items-end leading-tight">
            <span
              className={`font-mono-num whitespace-nowrap text-[11px] font-bold sm:text-sm ${
                cash < 0 ? 'text-red-300' : 'text-amber-300'
              }`}
            >
              {formatMoney(cash)}
            </span>
            <span className="text-[7.5px] font-medium tracking-wide text-amber-100/55 uppercase sm:text-[9px]">
              Balans
            </span>
          </div>

          <div className="h-5 w-px bg-amber-300/20 sm:h-6" />

          {activeStage === 'xarita' ? (
            <>
              <div className="flex flex-col items-end leading-tight">
                <span className="font-mono-num whitespace-nowrap text-[11px] font-bold text-yellow-300 sm:text-sm">
                  {truckCount}
                </span>
                <span className="whitespace-nowrap text-[7.5px] font-medium text-amber-100/60 sm:text-[9px]">
                  Yuk m.
                </span>
              </div>

              <div className="h-5 w-px bg-amber-300/20 sm:h-6" />

              <div className="flex flex-col items-end leading-tight">
                <span
                  className={`font-mono-num whitespace-nowrap text-[11px] font-bold sm:text-sm ${
                    pendingLogistics >= 12 ? 'text-orange-300' : 'text-sky-200'
                  }`}
                >
                  {pendingLogistics}
                </span>
                <span className="whitespace-nowrap text-[7.5px] font-medium text-amber-100/60 sm:text-[9px]">
                  Navbat
                </span>
              </div>
            </>
          ) : activeStage === 'kon' ? (
            <>
              <div className="flex flex-col items-end leading-tight">
                <span className="font-mono-num whitespace-nowrap text-[11px] font-bold text-yellow-300 sm:text-sm">
                  {rigCount}
                </span>
                <span className="whitespace-nowrap text-[7.5px] font-medium text-amber-100/60 sm:text-[9px]">
                  Burg‘u
                </span>
              </div>

              <div className="h-5 w-px bg-amber-300/20 sm:h-6" />

              <div className="flex flex-col items-end leading-tight">
                <span className="font-mono-num whitespace-nowrap text-[11px] font-bold text-orange-300 sm:text-sm">
                  {rawCoreQueue}
                </span>
                <span className="whitespace-nowrap text-[7.5px] font-medium text-amber-100/60 sm:text-[9px]">
                  Kern
                </span>
              </div>
            </>
          ) : activeStage === 'maydalash' ? (
            <>
              <div className="flex flex-col items-end leading-tight">
                <span className="font-mono-num whitespace-nowrap text-[11px] font-bold text-sky-200 sm:text-sm">
                  {duplicateCount}
                </span>
                <span className="whitespace-nowrap text-[7.5px] font-medium text-amber-100/60 sm:text-[9px]">
                  Dublikat
                </span>
              </div>

              <div className="h-5 w-px bg-amber-300/20 sm:h-6" />

              <div className="flex flex-col items-end leading-tight">
                <span className="font-mono-num whitespace-nowrap text-[11px] font-bold text-teal-300 sm:text-sm">
                  {pulverizedCount}
                </span>
                <span className="whitespace-nowrap text-[7.5px] font-medium text-amber-100/60 sm:text-[9px]">
                  Kukun
                </span>
              </div>
            </>
          ) : activeStage === 'ombor' ? (
            <>
              <div className="flex flex-col items-end leading-tight">
                <span className="font-mono-num whitespace-nowrap text-[11px] font-bold text-sky-200 sm:text-sm">
                  {halfCoresStored + duplicateCount}
                </span>
                <span className="whitespace-nowrap text-[7.5px] font-medium text-amber-100/60 sm:text-[9px]">
                  Arxiv
                </span>
              </div>

              <div className="h-5 w-px bg-amber-300/20 sm:h-6" />

              <div className="flex flex-col items-end leading-tight">
                <span className="font-mono-num whitespace-nowrap text-[11px] font-bold text-amber-200 sm:text-sm">
                  {reputation}★
                </span>
                <span className="whitespace-nowrap text-[7.5px] font-medium text-amber-100/60 sm:text-[9px]">
                  Obro‘
                </span>
              </div>
            </>
          ) : activeStage === 'lab' ? (
            <>
              <div className="flex flex-col items-end leading-tight">
                <span className="font-mono-num whitespace-nowrap text-[11px] font-bold text-emerald-300 sm:text-sm">
                  {analyzedCount}
                </span>
                <span className="whitespace-nowrap text-[7.5px] font-medium text-amber-100/60 sm:text-[9px]">
                  Tahlil
                </span>
              </div>

              <div className="h-5 w-px bg-amber-300/20 sm:h-6" />

              <div className="flex flex-col items-end leading-tight">
                <span className="font-mono-num whitespace-nowrap text-[11px] font-bold text-amber-200 sm:text-sm">
                  {reputation}★
                </span>
                <span className="whitespace-nowrap text-[7.5px] font-medium text-amber-100/60 sm:text-[9px]">
                  Obro‘
                </span>
              </div>
            </>
          ) : (
            <>
              <div className="flex flex-col items-end leading-tight">
                <span className="font-mono-num whitespace-nowrap text-[11px] font-bold text-sky-200 sm:text-sm">
                  {halfCoresStored}
                </span>
                <span className="whitespace-nowrap text-[7.5px] font-medium text-amber-100/60 sm:text-[9px]">
                  1/2
                </span>
              </div>

              <div className="h-5 w-px bg-amber-300/20 sm:h-6" />

              <div className="flex flex-col items-end leading-tight">
                <span className="font-mono-num whitespace-nowrap text-[11px] font-bold text-orange-300 sm:text-sm">
                  {driedCount}
                </span>
                <span className="whitespace-nowrap text-[7.5px] font-medium text-amber-100/60 sm:text-[9px]">
                  Qurit.
                </span>
              </div>
            </>
          )}
        </div>

        {/* Moliya Button + Subtle Smena Progress Ring & Mute */}
        <div className="flex shrink-0 items-center gap-1">
          <button
            id="btn-open-finance"
            type="button"
            onClick={onOpenFinance}
            title={`Moliya · Smena #${shiftDay}`}
            className={`hud-btn relative flex h-8 items-center gap-1 rounded-xl px-1.5 text-[10px] font-bold sm:px-2.5 sm:text-xs ${
              creditAtRisk || cash < 0 ? 'border-red-400/80 text-red-200' : 'text-amber-100'
            }`}
          >
            {/* Smena circular progress ring */}
            <span className="relative flex h-5 w-5 shrink-0 items-center justify-center">
              <svg viewBox="0 0 22 22" className="h-5 w-5 -rotate-90">
                <circle
                  cx="11"
                  cy="11"
                  r={ringR}
                  fill="none"
                  stroke="rgba(251, 191, 36, 0.22)"
                  strokeWidth="2.2"
                />
                <circle
                  cx="11"
                  cy="11"
                  r={ringR}
                  fill="none"
                  stroke={creditAtRisk || cash < 0 ? '#f87171' : '#f5b82e'}
                  strokeWidth="2.2"
                  strokeDasharray={ringC}
                  strokeDashoffset={ringDash}
                  strokeLinecap="round"
                />
              </svg>
              <span className="font-mono-num absolute text-[7.5px] font-extrabold text-amber-200">
                S{shiftDay}
              </span>
            </span>
            <span className="whitespace-nowrap">Moliya</span>
          </button>

          <button
            id="mute-toggle-btn"
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Ovozni yoqish' : 'Ovozni o‘chirish'}
            title={muted ? 'Ovozni yoqish' : 'Ovozni o‘chirish'}
            className="hud-btn flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-amber-200"
          >
            {muted ? (
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 text-amber-200/55" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M11 5L6 9H2v6h4l5 4V5z" strokeLinejoin="round" />
                <path d="M23 9l-6 6M17 9l6 6" strokeLinecap="round" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 text-amber-300" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M11 5L6 9H2v6h4l5 4V5z" strokeLinejoin="round" />
                <path d="M15.54 8.46a5 5 0 0 1 0 7.07" strokeLinecap="round" />
                <path d="M19.07 4.93a10 10 0 0 1 0 14.14" strokeLinecap="round" opacity="0.7" />
              </svg>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
