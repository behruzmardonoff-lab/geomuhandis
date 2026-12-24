import {
  formatMoney,
  getCrusherUpgradeCost,
  getMaydalashWorkerUpgradeCost,
  getOvenUpgradeCost,
  getPulverizerUpgradeCost,
  getSawUpgradeCost,
  getWorkerUpgradeCost,
  MAX_VISIBLE_WORKERS,
} from '../game/state';
import type { StageId } from '../game/types';

interface BottomBarProps {
  activeStage: StageId;
  cash: number;
  sawLevel: number;
  ovenLevel: number;
  workerCount: number;
  crusherLevel: number;
  pulverizerLevel: number;
  maydalashWorkerCount: number;
  boostRemaining: number;
  onActivateBoost: () => void;
  onUpgradeSaw: () => void;
  onUpgradeOven: () => void;
  onAddWorker: () => void;
  onUpgradeCrusher: () => void;
  onUpgradePulverizer: () => void;
  onAddMaydalashWorker: () => void;
}

export function BottomBar({
  activeStage,
  cash,
  sawLevel,
  ovenLevel,
  workerCount,
  crusherLevel,
  pulverizerLevel,
  maydalashWorkerCount,
  boostRemaining,
  onActivateBoost,
  onUpgradeSaw,
  onUpgradeOven,
  onAddWorker,
  onUpgradeCrusher,
  onUpgradePulverizer,
  onAddMaydalashWorker,
}: BottomBarProps) {
  const isMaydalash = activeStage === 'maydalash';

  const sawCost = getSawUpgradeCost(sawLevel);
  const ovenCost = getOvenUpgradeCost(ovenLevel);
  const workerCost = getWorkerUpgradeCost(workerCount);
  const isWorkersMax = workerCount >= MAX_VISIBLE_WORKERS;

  const crusherCost = getCrusherUpgradeCost(crusherLevel);
  const pulverizerCost = getPulverizerUpgradeCost(pulverizerLevel);
  const maydalashWorkerCost = getMaydalashWorkerUpgradeCost(maydalashWorkerCount);
  const isMaydalashWorkersMax = maydalashWorkerCount >= MAX_VISIBLE_WORKERS;

  const boostActive = boostRemaining > 0;

  return (
    <footer className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex justify-center px-2 pb-3 sm:px-4 sm:pb-4">
      <div
        className={`hud-glass pointer-events-auto grid w-full max-w-xl gap-1 rounded-2xl p-1.5 sm:grid-cols-4 sm:gap-2 sm:p-2 ${
          isMaydalash ? 'grid-cols-[0.88fr_1.18fr_1.06fr_0.88fr]' : 'grid-cols-4'
        }`}
      >
        {/* 2× Tezlik */}
        <button
          id="btn-boost"
          type="button"
          onClick={onActivateBoost}
          disabled={boostActive}
          className={`flex flex-col items-center justify-center rounded-xl px-1 py-2 text-center transition sm:px-1.5 ${
            boostActive ? 'hud-btn-boost-active text-amber-50' : 'hud-btn text-amber-100'
          }`}
        >
          <div className="flex items-center gap-0.5 text-[10px] font-bold sm:gap-1 sm:text-xs">
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0 text-amber-300" fill="currentColor">
              <path d="M13 2L4 14h6l-1 8 9-12h-6l1-8z" />
            </svg>
            <span className="truncate">2× Tezlik</span>
          </div>
          <span className="font-mono-num mt-0.5 text-[10px] font-semibold text-amber-200/85">
            {boostActive ? `${Math.ceil(boostRemaining)}s` : '8s bepul'}
          </span>
        </button>

        {isMaydalash ? (
          <>
            {/* Maydalagich + */}
            <button
              id="btn-upgrade-crusher"
              type="button"
              onClick={onUpgradeCrusher}
              disabled={cash < crusherCost}
              className="hud-btn flex flex-col items-center justify-center rounded-xl px-1 py-2 text-center text-amber-100 sm:px-1.5"
            >
              <div className="flex max-w-full items-center gap-0.5 text-[10px] font-bold sm:gap-1 sm:text-xs">
                <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0 text-yellow-300" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M4 5h16l-3 7H7L4 5z" strokeLinejoin="round" />
                  <path d="M8 12l2 7h4l2-7" strokeLinejoin="round" />
                </svg>
                <span className="truncate">Maydalagich +</span>
              </div>
              <span className="font-mono-num mt-0.5 text-[10px] font-semibold text-amber-300/90">
                D{crusherLevel} · {formatMoney(crusherCost)}
              </span>
            </button>

            {/* Kukunlash + */}
            <button
              id="btn-upgrade-pulverizer"
              type="button"
              onClick={onUpgradePulverizer}
              disabled={cash < pulverizerCost}
              className="hud-btn flex flex-col items-center justify-center rounded-xl px-1 py-2 text-center text-amber-100 sm:px-1.5"
            >
              <div className="flex max-w-full items-center gap-0.5 text-[10px] font-bold sm:gap-1 sm:text-xs">
                <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0 text-teal-300" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="7" />
                  <circle cx="12" cy="12" r="3" />
                  <path d="M12 2v3M12 19v3M2 12h3M19 12h3" strokeLinecap="round" />
                </svg>
                <span className="truncate">Kukunlash +</span>
              </div>
              <span className="font-mono-num mt-0.5 text-[10px] font-semibold text-teal-300/95">
                D{pulverizerLevel} · {formatMoney(pulverizerCost)}
              </span>
            </button>

            {/* Ishchi + (Maydalash) */}
            <button
              id="btn-add-maydalash-worker"
              type="button"
              onClick={onAddMaydalashWorker}
              disabled={isMaydalashWorkersMax || cash < maydalashWorkerCost}
              className="hud-btn flex flex-col items-center justify-center rounded-xl px-1 py-2 text-center text-amber-100 sm:px-1.5"
            >
              <div className="flex items-center gap-0.5 text-[10px] font-bold sm:gap-1 sm:text-xs">
                <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0 text-sky-300" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="8" r="3.5" />
                  <path d="M5 19c0-3.5 3.2-6 7-6s7 2.5 7 6" strokeLinecap="round" />
                </svg>
                <span>Ishchi +</span>
              </div>
              <span className="font-mono-num mt-0.5 text-[10px] font-semibold text-sky-200/90">
                {isMaydalashWorkersMax
                  ? `${maydalashWorkerCount} (Maks)`
                  : `${maydalashWorkerCount} · ${formatMoney(maydalashWorkerCost)}`}
              </span>
            </button>
          </>
        ) : (
          <>
            {/* Arra + */}
            <button
              id="btn-upgrade-saw"
              type="button"
              onClick={onUpgradeSaw}
              disabled={cash < sawCost}
              className="hud-btn flex flex-col items-center justify-center rounded-xl px-1 py-2 text-center text-amber-100 sm:px-1.5"
            >
              <div className="flex items-center gap-0.5 text-[10px] font-bold sm:gap-1 sm:text-xs">
                <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0 text-yellow-300" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="7" />
                  <circle cx="12" cy="12" r="2" />
                </svg>
                <span>Arra +</span>
              </div>
              <span className="font-mono-num mt-0.5 text-[10px] font-semibold text-amber-300/90">
                D{sawLevel} · {formatMoney(sawCost)}
              </span>
            </button>

            {/* Pech + */}
            <button
              id="btn-upgrade-oven"
              type="button"
              onClick={onUpgradeOven}
              disabled={cash < ovenCost}
              className="hud-btn flex flex-col items-center justify-center rounded-xl px-1 py-2 text-center text-amber-100 sm:px-1.5"
            >
              <div className="flex items-center gap-0.5 text-[10px] font-bold sm:gap-1 sm:text-xs">
                <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0 text-orange-400" fill="currentColor">
                  <path d="M12 2c1.5 3.2 4 5.2 4 9a4 4 0 1 1-8 0c0-2 1-3.6 2-5 .3 1.4 1.2 2.2 2 2.4-.5-2.1-.6-4.2 0-6.4z" />
                </svg>
                <span>Pech +</span>
              </div>
              <span className="font-mono-num mt-0.5 text-[10px] font-semibold text-orange-300/95">
                D{ovenLevel} · {formatMoney(ovenCost)}
              </span>
            </button>

            {/* Ishchi + */}
            <button
              id="btn-add-worker"
              type="button"
              onClick={onAddWorker}
              disabled={isWorkersMax || cash < workerCost}
              className="hud-btn flex flex-col items-center justify-center rounded-xl px-1 py-2 text-center text-amber-100 sm:px-1.5"
            >
              <div className="flex items-center gap-0.5 text-[10px] font-bold sm:gap-1 sm:text-xs">
                <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0 text-sky-300" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="8" r="3.5" />
                  <path d="M5 19c0-3.5 3.2-6 7-6s7 2.5 7 6" strokeLinecap="round" />
                </svg>
                <span>Ishchi +</span>
              </div>
              <span className="font-mono-num mt-0.5 text-[10px] font-semibold text-sky-200/90">
                {isWorkersMax ? `${workerCount} (Maks)` : `${workerCount} · ${formatMoney(workerCost)}`}
              </span>
            </button>
          </>
        )}
      </div>
    </footer>
  );
}
