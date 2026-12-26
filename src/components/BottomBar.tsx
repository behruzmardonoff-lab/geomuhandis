import type { ReactNode } from 'react';
import {
  formatMoney,
  getAnalyzerUpgradeCost,
  getCrusherUpgradeCost,
  getKonWorkerUpgradeCost,
  getLabWorkerUpgradeCost,
  getMarkingUpgradeCost,
  getMaydalashWorkerUpgradeCost,
  getOmborWorkerUpgradeCost,
  getOvenUpgradeCost,
  getPulverizerUpgradeCost,
  getQaqcUpgradeCost,
  getRigLevelUpgradeCost,
  getRigSlotCost,
  getSawUpgradeCost,
  getShelfUpgradeCost,
  getTruckUpgradeCost,
  getWorkerUpgradeCost,
  MAX_RIG_SLOTS,
  MAX_VISIBLE_WORKERS,
} from '../game/state';
import type { ExplorationState, StageId } from '../game/types';

interface BottomBarProps {
  activeStage: StageId;
  topStrip?: ReactNode;
  cash: number;
  sawLevel: number;
  ovenLevel: number;
  workerCount: number;
  crusherLevel: number;
  pulverizerLevel: number;
  maydalashWorkerCount: number;
  shelfLevel: number;
  omborWorkerCount: number;
  arbitrationPending: boolean;
  arbitrationCooldown: number;
  qaqcLevel: number;
  analyzerLevel: number;
  labWorkerCount: number;
  rigSlots: number;
  canBuyRigSlot?: boolean;
  rigLevel: number;
  markingLevel: number;
  konWorkerCount: number;
  truckCount: number;
  explorationState: ExplorationState;
  boostRemaining: number;
  onActivateBoost: () => void;
  onUpgradeSaw: () => void;
  onUpgradeOven: () => void;
  onAddWorker: () => void;
  onUpgradeCrusher: () => void;
  onUpgradePulverizer: () => void;
  onAddMaydalashWorker: () => void;
  onUpgradeShelf: () => void;
  onTriggerArbitration: () => void;
  onAddOmborWorker: () => void;
  onUpgradeQaqc: () => void;
  onUpgradeAnalyzer: () => void;
  onAddLabWorker: () => void;
  onBuyRigSlot: () => void;
  onUpgradeRig: () => void;
  onUpgradeMarking: () => void;
  onAddKonWorker: () => void;
  onBuyTruck: () => void;
  onOpenRazvedka: () => void;
  onGoToOmbor: () => void;
}

export function BottomBar({
  activeStage,
  topStrip,
  cash,
  sawLevel,
  ovenLevel,
  workerCount,
  crusherLevel,
  pulverizerLevel,
  maydalashWorkerCount,
  shelfLevel,
  omborWorkerCount,
  arbitrationPending,
  arbitrationCooldown,
  qaqcLevel,
  analyzerLevel,
  labWorkerCount,
  rigSlots,
  canBuyRigSlot,
  rigLevel,
  markingLevel,
  konWorkerCount,
  truckCount,
  explorationState,
  boostRemaining,
  onActivateBoost,
  onUpgradeSaw,
  onUpgradeOven,
  onAddWorker,
  onUpgradeCrusher,
  onUpgradePulverizer,
  onAddMaydalashWorker,
  onUpgradeShelf,
  onTriggerArbitration,
  onAddOmborWorker,
  onUpgradeQaqc,
  onUpgradeAnalyzer,
  onAddLabWorker,
  onBuyRigSlot,
  onUpgradeRig,
  onUpgradeMarking,
  onAddKonWorker,
  onBuyTruck,
  onOpenRazvedka,
  onGoToOmbor,
}: BottomBarProps) {
  const sawCost = getSawUpgradeCost(sawLevel);
  const ovenCost = getOvenUpgradeCost(ovenLevel);
  const workerCost = getWorkerUpgradeCost(workerCount);
  const isWorkersMax = workerCount >= MAX_VISIBLE_WORKERS;

  const crusherCost = getCrusherUpgradeCost(crusherLevel);
  const pulverizerCost = getPulverizerUpgradeCost(pulverizerLevel);
  const maydalashWorkerCost = getMaydalashWorkerUpgradeCost(maydalashWorkerCount);
  const isMaydalashWorkersMax = maydalashWorkerCount >= MAX_VISIBLE_WORKERS;

  const shelfCost = getShelfUpgradeCost(shelfLevel);
  const omborWorkerCost = getOmborWorkerUpgradeCost(omborWorkerCount);
  const isOmborWorkersMax = omborWorkerCount >= MAX_VISIBLE_WORKERS;

  const qaqcCost = getQaqcUpgradeCost(qaqcLevel);
  const analyzerCost = getAnalyzerUpgradeCost(analyzerLevel);
  const labWorkerCost = getLabWorkerUpgradeCost(labWorkerCount);
  const isLabWorkersMax = labWorkerCount >= MAX_VISIBLE_WORKERS;

  const rigSlotCost = getRigSlotCost(rigSlots);
  const isRigSlotsMax = rigSlots >= MAX_RIG_SLOTS;
  const rigLevelCost = getRigLevelUpgradeCost(rigLevel);
  const markingCost = getMarkingUpgradeCost(markingLevel);
  const konWorkerCost = getKonWorkerUpgradeCost(konWorkerCount);
  const isKonWorkersMax = konWorkerCount >= MAX_VISIBLE_WORKERS;

  const truckCost = getTruckUpgradeCost(truckCount);

  const boostActive = boostRemaining > 0;
  const gridColsClass =
    activeStage === 'maydalash'
      ? 'grid-cols-[0.88fr_1.18fr_1.06fr_0.88fr]'
      : activeStage === 'kon'
        ? 'grid-cols-[0.98fr_0.98fr_1.16fr_0.88fr]'
        : activeStage === 'xarita'
          ? 'grid-cols-[1.24fr_0.94fr_1.06fr_0.76fr]'
          : 'grid-cols-4';

  const razvedkaSubtitle =
    explorationState.status === 'surveying'
      ? `${Math.ceil(explorationState.remainingSeconds)}s qoldi`
      : explorationState.status === 'discovered'
        ? 'Topildi!'
        : 'Qidiruv';

  return (
    <footer className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex flex-col items-center gap-2.5 px-2 pb-3 sm:gap-3 sm:px-4 sm:pb-4">
      {topStrip && <div className="pointer-events-auto flex justify-center">{topStrip}</div>}
      <div
        className={`hud-glass pointer-events-auto grid w-full max-w-xl gap-1 rounded-2xl p-1.5 sm:grid-cols-4 sm:gap-2 sm:p-2 ${gridColsClass}`}
      >
        {activeStage === 'xarita' ? (
          <>
            {/* Yuk mashinasi + */}
            <button
              id="btn-buy-truck"
              type="button"
              onClick={onBuyTruck}
              disabled={cash < truckCost}
              className="hud-btn flex flex-col items-center justify-center rounded-xl px-1 py-2 text-center text-amber-100 sm:px-1.5"
            >
              <div className="flex max-w-full items-center gap-0.5 text-[10px] font-bold sm:gap-1 sm:text-xs">
                <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0 text-yellow-300" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M3 7h11v9H3V7zM14 10h4l3 3v3h-7v-6z" strokeLinejoin="round" />
                  <circle cx="7.5" cy="17.5" r="1.5" />
                  <circle cx="17.5" cy="17.5" r="1.5" />
                </svg>
                <span className="truncate">Yuk mashinasi +</span>
              </div>
              <span className="font-mono-num mt-0.5 text-[10px] font-semibold text-amber-300/95">
                {truckCount} · {formatMoney(truckCost)}
              </span>
            </button>

            {/* Razvedka */}
            <button
              id="btn-open-razvedka"
              type="button"
              onClick={onOpenRazvedka}
              className={`flex flex-col items-center justify-center rounded-xl px-1 py-2 text-center transition sm:px-1.5 ${
                explorationState.status === 'discovered'
                  ? 'hud-btn-arbitration text-amber-50'
                  : 'hud-btn text-amber-100'
              }`}
            >
              <div className="flex items-center gap-0.5 text-[10px] font-bold sm:gap-1 sm:text-xs">
                <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0 text-emerald-300" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="8" />
                  <path d="M12 4v3M12 17v3M4 12h3M17 12h3" strokeLinecap="round" />
                </svg>
                <span>Razvedka</span>
              </div>
              <span className="font-mono-num mt-0.5 text-[10px] font-semibold text-emerald-200/95">
                {razvedkaSubtitle}
              </span>
            </button>

            {/* Tezlashtirish */}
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
                <span className="truncate">Tezlashtirish</span>
              </div>
              <span className="font-mono-num mt-0.5 text-[10px] font-semibold text-amber-200/85">
                {boostActive ? `${Math.ceil(boostRemaining)}s` : '2× · 8s'}
              </span>
            </button>

            {/* Ombor shortcut */}
            <button
              id="btn-go-ombor"
              type="button"
              onClick={onGoToOmbor}
              className="hud-btn flex flex-col items-center justify-center rounded-xl px-1 py-2 text-center text-amber-100 sm:px-1.5"
            >
              <div className="flex items-center gap-0.5 text-[10px] font-bold sm:gap-1 sm:text-xs">
                <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0 text-sky-300" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M3 9l9-5 9 5v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9z" strokeLinejoin="round" />
                </svg>
                <span>Ombor</span>
              </div>
              <span className="font-mono-num mt-0.5 text-[10px] font-semibold text-sky-200/90">
                {arbitrationPending ? 'Arbitraj!' : 'Markaz'}
              </span>
            </button>
          </>
        ) : activeStage === 'kon' ? (
          <>
            {/* Burg‘u + (Buyable Yellow-Dashed Drill Rig Slot 1..4) */}
            <button
              id="btn-buy-rig-slot"
              type="button"
              onClick={onBuyRigSlot}
              disabled={isRigSlotsMax || !(canBuyRigSlot ?? cash >= rigSlotCost)}
              className={`flex flex-col items-center justify-center rounded-xl px-1 py-2 text-center transition sm:px-1.5 ${
                !isRigSlotsMax && (canBuyRigSlot ?? cash >= rigSlotCost)
                  ? 'hud-btn-arbitration text-amber-50'
                  : 'hud-btn text-amber-100'
              }`}
            >
              <div className="flex items-center gap-0.5 text-[10px] font-bold sm:gap-1 sm:text-xs">
                <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0 text-yellow-300" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M12 3v18M8 7h8M9 12h6M10 17h4" strokeLinecap="round" />
                </svg>
                <span className="truncate">
                  {!isRigSlotsMax && canBuyRigSlot === false ? '🔒 Burg‘u +' : 'Burg‘u +'}
                </span>
              </div>
              <span className="font-mono-num mt-0.5 whitespace-nowrap text-[10px] font-semibold text-amber-200">
                {isRigSlotsMax
                  ? `${rigSlots}/${MAX_RIG_SLOTS} Maks`
                  : `${rigSlots}/${MAX_RIG_SLOTS} · ${formatMoney(rigSlotCost)}`}
              </span>
            </button>

            {/* Burg‘u Daraja + (Visual Tiers Lv.1-2 -> Lv.3-4 Steel+LED -> Lv.5+ Gold Dual-Mast) */}
            <button
              id="btn-upgrade-rig"
              type="button"
              onClick={onUpgradeRig}
              disabled={cash < rigLevelCost}
              className="hud-btn flex flex-col items-center justify-center rounded-xl px-1 py-2 text-center text-amber-100 sm:px-1.5"
            >
              <div className="flex items-center gap-0.5 text-[10px] font-bold sm:gap-1 sm:text-xs">
                <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0 text-amber-300" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M12 4l6 14H6l6-14z" strokeLinejoin="round" />
                  <path d="M12 9v5" strokeLinecap="round" />
                </svg>
                <span className="truncate">Burg‘u D+</span>
              </div>
              <span className="font-mono-num mt-0.5 whitespace-nowrap text-[10px] font-semibold text-amber-300/95">
                {rigLevel >= 5 ? `D${rigLevel}★` : rigLevel >= 3 ? `D${rigLevel}◆` : `D${rigLevel}`} ·{' '}
                {formatMoney(rigLevelCost)}
              </span>
            </button>

            {/* Markirovka + */}
            <button
              id="btn-upgrade-marking"
              type="button"
              onClick={onUpgradeMarking}
              disabled={cash < markingCost}
              className="hud-btn flex flex-col items-center justify-center rounded-xl px-1 py-2 text-center text-amber-100 sm:px-1.5"
            >
              <div className="flex max-w-full items-center gap-0.5 text-[10px] font-bold sm:gap-1 sm:text-xs">
                <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0 text-orange-300" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M5 4h14v16H5V4zM9 9h6M9 13h6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <span className="truncate">Markirovka</span>
              </div>
              <span className="font-mono-num mt-0.5 whitespace-nowrap text-[10px] font-semibold text-orange-300/95">
                D{markingLevel} · {formatMoney(markingCost)}
              </span>
            </button>

            {/* Ishchi + (Kon) */}
            <button
              id="btn-add-kon-worker"
              type="button"
              onClick={onAddKonWorker}
              disabled={isKonWorkersMax || cash < konWorkerCost}
              className="hud-btn flex flex-col items-center justify-center rounded-xl px-1 py-2 text-center text-amber-100 sm:px-1.5"
            >
              <div className="flex items-center gap-0.5 text-[10px] font-bold sm:gap-1 sm:text-xs">
                <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0 text-sky-300" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="8" r="3.5" />
                  <path d="M5 19c0-3.5 3.2-6 7-6s7 2.5 7 6" strokeLinecap="round" />
                </svg>
                <span>Ishchi +</span>
              </div>
              <span className="font-mono-num mt-0.5 whitespace-nowrap text-[10px] font-semibold text-sky-200/90">
                {isKonWorkersMax
                  ? `${konWorkerCount} (Maks)`
                  : `${konWorkerCount} · ${formatMoney(konWorkerCost)}`}
              </span>
            </button>
          </>
        ) : (
          <>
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

            {activeStage === 'maydalash' ? (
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
            ) : activeStage === 'ombor' ? (
              <>
                {/* Javon + */}
                <button
                  id="btn-upgrade-shelf"
                  type="button"
                  onClick={onUpgradeShelf}
                  disabled={cash < shelfCost}
                  className="hud-btn flex flex-col items-center justify-center rounded-xl px-1 py-2 text-center text-amber-100 sm:px-1.5"
                >
                  <div className="flex items-center gap-0.5 text-[10px] font-bold sm:gap-1 sm:text-xs">
                    <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0 text-sky-300" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M4 5v14M20 5v14M4 9h16M4 15h16" strokeLinecap="round" />
                    </svg>
                    <span>Javon +</span>
                  </div>
                  <span className="font-mono-num mt-0.5 text-[10px] font-semibold text-sky-200/95">
                    D{shelfLevel} · {formatMoney(shelfCost)}
                  </span>
                </button>

                {/* Arbitraj */}
                <button
                  id="btn-arbitration"
                  type="button"
                  onClick={onTriggerArbitration}
                  disabled={!arbitrationPending}
                  className={`flex flex-col items-center justify-center rounded-xl px-1 py-2 text-center transition sm:px-1.5 ${
                    arbitrationPending
                      ? 'hud-btn-arbitration text-amber-50'
                      : 'hud-btn text-amber-100'
                  }`}
                >
                  <div className="flex items-center gap-0.5 text-[10px] font-bold sm:gap-1 sm:text-xs">
                    <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0 text-amber-200" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M12 3v18M5 8h14M6 8l-2 5h4l-2-5zM18 8l-2 5h4l-2-5z" strokeLinejoin="round" />
                    </svg>
                    <span>Arbitraj</span>
                  </div>
                  <span className="font-mono-num mt-0.5 text-[10px] font-semibold text-amber-100/95">
                    {arbitrationPending ? 'Tekshir! +$' : `${Math.ceil(arbitrationCooldown)}s`}
                  </span>
                </button>

                {/* Ishchi + (Ombor) */}
                <button
                  id="btn-add-ombor-worker"
                  type="button"
                  onClick={onAddOmborWorker}
                  disabled={isOmborWorkersMax || cash < omborWorkerCost}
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
                    {isOmborWorkersMax
                      ? `${omborWorkerCount} (Maks)`
                      : `${omborWorkerCount} · ${formatMoney(omborWorkerCost)}`}
                  </span>
                </button>
              </>
            ) : activeStage === 'lab' ? (
              <>
                {/* QA/QC + */}
                <button
                  id="btn-upgrade-qaqc"
                  type="button"
                  onClick={onUpgradeQaqc}
                  disabled={cash < qaqcCost}
                  className="hud-btn flex flex-col items-center justify-center rounded-xl px-1 py-2 text-center text-amber-100 sm:px-1.5"
                >
                  <div className="flex items-center gap-0.5 text-[10px] font-bold sm:gap-1 sm:text-xs">
                    <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0 text-sky-300" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M9 12l2 2 4-4" strokeLinecap="round" strokeLinejoin="round" />
                      <circle cx="12" cy="12" r="8" />
                    </svg>
                    <span>QA/QC +</span>
                  </div>
                  <span className="font-mono-num mt-0.5 text-[10px] font-semibold text-sky-200/95">
                    D{qaqcLevel} · {formatMoney(qaqcCost)}
                  </span>
                </button>

                {/* Tahlil + */}
                <button
                  id="btn-upgrade-analyzer"
                  type="button"
                  onClick={onUpgradeAnalyzer}
                  disabled={cash < analyzerCost}
                  className="hud-btn flex flex-col items-center justify-center rounded-xl px-1 py-2 text-center text-amber-100 sm:px-1.5"
                >
                  <div className="flex items-center gap-0.5 text-[10px] font-bold sm:gap-1 sm:text-xs">
                    <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0 text-emerald-300" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M4 18V8l4 4 4-7 4 6 4-3v10H4z" strokeLinejoin="round" />
                    </svg>
                    <span>Tahlil +</span>
                  </div>
                  <span className="font-mono-num mt-0.5 text-[10px] font-semibold text-emerald-300/95">
                    D{analyzerLevel} · {formatMoney(analyzerCost)}
                  </span>
                </button>

                {/* Ishchi + (Lab) */}
                <button
                  id="btn-add-lab-worker"
                  type="button"
                  onClick={onAddLabWorker}
                  disabled={isLabWorkersMax || cash < labWorkerCost}
                  className="hud-btn flex flex-col items-center justify-center rounded-xl px-1 py-2 text-center text-amber-100 sm:px-1.5"
                >
                  <div className="flex items-center gap-0.5 text-[10px] font-bold sm:gap-1 sm:text-xs">
                    <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0 text-teal-300" fill="none" stroke="currentColor" strokeWidth="2">
                      <circle cx="12" cy="8" r="3.5" />
                      <path d="M5 19c0-3.5 3.2-6 7-6s7 2.5 7 6" strokeLinecap="round" />
                    </svg>
                    <span>Ishchi +</span>
                  </div>
                  <span className="font-mono-num mt-0.5 text-[10px] font-semibold text-teal-200/90">
                    {isLabWorkersMax
                      ? `${labWorkerCount} (Maks)`
                      : `${labWorkerCount} · ${formatMoney(labWorkerCost)}`}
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
          </>
        )}
      </div>
    </footer>
  );
}
