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
  muted: boolean;
  onToggleMute: () => void;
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
  muted,
  onToggleMute,
}: TopHudProps) {
  const mineLabel = MINE_CONFIGS[activeMine]?.label ?? 'Oltin';

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-20 flex justify-center px-2.5 pt-2.5 sm:px-4 sm:pt-3">
      <div className="hud-glass pointer-events-auto flex w-full max-w-xl items-center justify-between gap-1.5 rounded-2xl px-2.5 py-1.5 sm:gap-3 sm:px-4 sm:py-2">
        {/* Brand */}
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-amber-300/50 bg-amber-500/15 text-amber-300">
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 3L4 8v8l8 5 8-5V8l-8-5z" strokeLinejoin="round" />
              <path d="M12 12l8-4M12 12v9M12 12L4 8" strokeLinejoin="round" opacity="0.7" />
            </svg>
          </div>
          <div className="min-w-0 leading-tight">
            <h1 className="truncate text-[12px] font-bold tracking-tight text-amber-100 sm:text-sm">
              GeoMuhandis
            </h1>
            <p className="truncate text-[9px] font-medium text-amber-200/65 sm:text-[10px]">
              {activeStage === 'kon' ? `${mineLabel} koni` : ROOM_SUBTITLE[activeStage]}
            </p>
          </div>
        </div>

        {/* Room-Aware Counters */}
        <div className="flex shrink-0 items-center gap-2 sm:gap-3.5">
          {/* Cash */}
          <div className="flex flex-col items-end leading-tight">
            <span className="font-mono-num whitespace-nowrap text-[12px] font-bold text-amber-300 sm:text-sm">
              {formatMoney(cash)}
            </span>
            <span className="text-[8px] font-medium tracking-wide text-amber-100/55 uppercase sm:text-[9px]">
              Balans
            </span>
          </div>

          <div className="h-5 w-px bg-amber-300/20 sm:h-6" />

          {activeStage === 'xarita' ? (
            <>
              <div className="flex flex-col items-end leading-tight">
                <span className="font-mono-num whitespace-nowrap text-[12px] font-bold text-yellow-300 sm:text-sm">
                  {truckCount}
                </span>
                <span className="whitespace-nowrap text-[8px] font-medium text-amber-100/60 sm:text-[9px]">
                  Yuk mash.
                </span>
              </div>

              <div className="h-5 w-px bg-amber-300/20 sm:h-6" />

              <div className="flex flex-col items-end leading-tight">
                <span
                  className={`font-mono-num whitespace-nowrap text-[12px] font-bold sm:text-sm ${
                    pendingLogistics >= 12 ? 'text-orange-300' : 'text-sky-200'
                  }`}
                >
                  {pendingLogistics}
                </span>
                <span className="whitespace-nowrap text-[8px] font-medium text-amber-100/60 sm:text-[9px]">
                  Navbat
                </span>
              </div>
            </>
          ) : activeStage === 'kon' ? (
            <>
              <div className="flex flex-col items-end leading-tight">
                <span className="font-mono-num whitespace-nowrap text-[12px] font-bold text-yellow-300 sm:text-sm">
                  {rigCount}
                </span>
                <span className="whitespace-nowrap text-[8px] font-medium text-amber-100/60 sm:text-[9px]">
                  Burg‘u
                </span>
              </div>

              <div className="h-5 w-px bg-amber-300/20 sm:h-6" />

              <div className="flex flex-col items-end leading-tight">
                <span className="font-mono-num whitespace-nowrap text-[12px] font-bold text-orange-300 sm:text-sm">
                  {rawCoreQueue}
                </span>
                <span className="whitespace-nowrap text-[8px] font-medium text-amber-100/60 sm:text-[9px]">
                  Xom kern
                </span>
              </div>
            </>
          ) : activeStage === 'maydalash' ? (
            <>
              <div className="flex flex-col items-end leading-tight">
                <span className="font-mono-num whitespace-nowrap text-[12px] font-bold text-sky-200 sm:text-sm">
                  {duplicateCount}
                </span>
                <span className="whitespace-nowrap text-[8px] font-medium text-amber-100/60 sm:text-[9px]">
                  Dublikat
                </span>
              </div>

              <div className="h-5 w-px bg-amber-300/20 sm:h-6" />

              <div className="flex flex-col items-end leading-tight">
                <span className="font-mono-num whitespace-nowrap text-[12px] font-bold text-teal-300 sm:text-sm">
                  {pulverizedCount}
                </span>
                <span className="whitespace-nowrap text-[8px] font-medium text-amber-100/60 sm:text-[9px]">
                  Kukun
                </span>
              </div>
            </>
          ) : activeStage === 'ombor' ? (
            <>
              <div className="flex flex-col items-end leading-tight">
                <span className="font-mono-num whitespace-nowrap text-[12px] font-bold text-sky-200 sm:text-sm">
                  {halfCoresStored + duplicateCount}
                </span>
                <span className="whitespace-nowrap text-[8px] font-medium text-amber-100/60 sm:text-[9px]">
                  Arxiv
                </span>
              </div>

              <div className="h-5 w-px bg-amber-300/20 sm:h-6" />

              <div className="flex flex-col items-end leading-tight">
                <span className="font-mono-num whitespace-nowrap text-[12px] font-bold text-amber-200 sm:text-sm">
                  {reputation}★
                </span>
                <span className="whitespace-nowrap text-[8px] font-medium text-amber-100/60 sm:text-[9px]">
                  Obro‘
                </span>
              </div>
            </>
          ) : activeStage === 'lab' ? (
            <>
              <div className="flex flex-col items-end leading-tight">
                <span className="font-mono-num whitespace-nowrap text-[12px] font-bold text-emerald-300 sm:text-sm">
                  {analyzedCount}
                </span>
                <span className="whitespace-nowrap text-[8px] font-medium text-amber-100/60 sm:text-[9px]">
                  Tahlil
                </span>
              </div>

              <div className="h-5 w-px bg-amber-300/20 sm:h-6" />

              <div className="flex flex-col items-end leading-tight">
                <span className="font-mono-num whitespace-nowrap text-[12px] font-bold text-amber-200 sm:text-sm">
                  {reputation}★
                </span>
                <span className="whitespace-nowrap text-[8px] font-medium text-amber-100/60 sm:text-[9px]">
                  Obro‘
                </span>
              </div>
            </>
          ) : (
            <>
              <div className="flex flex-col items-end leading-tight">
                <span className="font-mono-num whitespace-nowrap text-[12px] font-bold text-sky-200 sm:text-sm">
                  {halfCoresStored}
                </span>
                <span className="whitespace-nowrap text-[8px] font-medium text-amber-100/60 sm:text-[9px]">
                  1/2 Ombor
                </span>
              </div>

              <div className="h-5 w-px bg-amber-300/20 sm:h-6" />

              <div className="flex flex-col items-end leading-tight">
                <span className="font-mono-num whitespace-nowrap text-[12px] font-bold text-orange-300 sm:text-sm">
                  {driedCount}
                </span>
                <span className="whitespace-nowrap text-[8px] font-medium text-amber-100/60 sm:text-[9px]">
                  Quritilgan
                </span>
              </div>
            </>
          )}
        </div>

        {/* Mute Toggle */}
        <button
          id="mute-toggle-btn"
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'Ovozni yoqish' : 'Ovozni o‘chirish'}
          title={muted ? 'Ovozni yoqish' : 'Ovozni o‘chirish'}
          className="hud-btn flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-amber-200"
        >
          {muted ? (
            <svg viewBox="0 0 24 24" className="h-4 w-4 text-amber-200/55" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M11 5L6 9H2v6h4l5 4V5z" strokeLinejoin="round" />
              <path d="M23 9l-6 6M17 9l6 6" strokeLinecap="round" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" className="h-4 w-4 text-amber-300" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M11 5L6 9H2v6h4l5 4V5z" strokeLinejoin="round" />
              <path d="M15.54 8.46a5 5 0 0 1 0 7.07" strokeLinecap="round" />
              <path d="M19.07 4.93a10 10 0 0 1 0 14.14" strokeLinecap="round" opacity="0.7" />
            </svg>
          )}
        </button>
      </div>
    </header>
  );
}
