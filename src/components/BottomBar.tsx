import {
  formatMoney,
  getOvenUpgradeCost,
  getSawUpgradeCost,
  getWorkerUpgradeCost,
  MAX_VISIBLE_WORKERS,
} from '../game/state';

interface BottomBarProps {
  cash: number;
  sawLevel: number;
  ovenLevel: number;
  workerCount: number;
  boostRemaining: number;
  onActivateBoost: () => void;
  onUpgradeSaw: () => void;
  onUpgradeOven: () => void;
  onAddWorker: () => void;
}

export function BottomBar({
  cash,
  sawLevel,
  ovenLevel,
  workerCount,
  boostRemaining,
  onActivateBoost,
  onUpgradeSaw,
  onUpgradeOven,
  onAddWorker,
}: BottomBarProps) {
  const sawCost = getSawUpgradeCost(sawLevel);
  const ovenCost = getOvenUpgradeCost(ovenLevel);
  const workerCost = getWorkerUpgradeCost(workerCount);
  const isWorkersMax = workerCount >= MAX_VISIBLE_WORKERS;
  const boostActive = boostRemaining > 0;

  return (
    <footer className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex justify-center px-2.5 pb-3 sm:px-4 sm:pb-4">
      <div className="hud-glass pointer-events-auto grid w-full max-w-xl grid-cols-4 gap-1.5 rounded-2xl p-1.5 sm:gap-2 sm:p-2">
        {/* 2× Tezlik */}
        <button
          id="btn-boost"
          type="button"
          onClick={onActivateBoost}
          disabled={boostActive}
          className={`flex flex-col items-center justify-center rounded-xl px-1.5 py-2 text-center transition ${
            boostActive ? 'hud-btn-boost-active text-amber-50' : 'hud-btn text-amber-100'
          }`}
        >
          <div className="flex items-center gap-1 text-[11px] font-bold sm:text-xs">
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0 text-amber-300" fill="currentColor">
              <path d="M13 2L4 14h6l-1 8 9-12h-6l1-8z" />
            </svg>
            <span className="truncate">2× Tezlik</span>
          </div>
          <span className="font-mono-num mt-0.5 text-[10px] font-semibold text-amber-200/85">
            {boostActive ? `${Math.ceil(boostRemaining)}s` : '8s bepul'}
          </span>
        </button>

        {/* Arra + */}
        <button
          id="btn-upgrade-saw"
          type="button"
          onClick={onUpgradeSaw}
          disabled={cash < sawCost}
          className="hud-btn flex flex-col items-center justify-center rounded-xl px-1.5 py-2 text-center text-amber-100"
        >
          <div className="flex items-center gap-1 text-[11px] font-bold sm:text-xs">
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
          className="hud-btn flex flex-col items-center justify-center rounded-xl px-1.5 py-2 text-center text-amber-100"
        >
          <div className="flex items-center gap-1 text-[11px] font-bold sm:text-xs">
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
          className="hud-btn flex flex-col items-center justify-center rounded-xl px-1.5 py-2 text-center text-amber-100"
        >
          <div className="flex items-center gap-1 text-[11px] font-bold sm:text-xs">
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
      </div>
    </footer>
  );
}
