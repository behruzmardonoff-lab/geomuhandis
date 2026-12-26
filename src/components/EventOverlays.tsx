import { formatMoney } from '../game/state';
import type { ActiveRandomEvent, ShiftSummaryReport, StageId } from '../game/types';

interface EventOverlaysProps {
  activeStage: StageId;
  activeEvent: ActiveRandomEvent | null;
  mechanicCount: number;
  shiftToast: ShiftSummaryReport | null;
  onRepairBreakdown: () => void;
  onRestorePower: () => void;
  onJumpToOmbor: () => void;
  onDismissShiftToast: () => void;
}

export function EventOverlays({
  activeStage,
  activeEvent,
  mechanicCount,
  shiftToast,
  onRepairBreakdown,
  onRestorePower,
  onJumpToOmbor,
  onDismissShiftToast,
}: EventOverlaysProps) {
  const isPowerOutage = activeEvent?.kind === 'power_outage';
  const isDustStormInKon = activeEvent?.kind === 'dust_storm' && activeStage === 'kon';

  return (
    <>
      {/* Dimmed workshop overlay during Elektr uzilishi */}
      {isPowerOutage && (
        <div
          id="power-outage-overlay"
          className="pointer-events-none fixed inset-0 z-10 bg-slate-950/48 transition-opacity duration-300"
        />
      )}

      {/* Dusty amber wind tint during Chang bo‘roni inside Kon */}
      {isDustStormInKon && (
        <div
          id="dust-storm-overlay"
          className="pointer-events-none fixed inset-0 z-10 bg-gradient-to-tr from-amber-700/32 via-orange-400/20 to-amber-300/28 transition-opacity duration-300"
        />
      )}

      {/* Compact Non-Blocking Dynamic Event Alert Pill */}
      {activeEvent && (
        <div
          className={`pointer-events-none fixed inset-x-0 z-30 flex justify-center px-3 ${
            activeStage === 'majmua'
              ? 'top-[120px] sm:top-[132px]'
              : activeStage === 'kon'
                ? 'top-[162px] sm:top-[176px]'
                : 'top-[126px] sm:top-[138px]'
          }`}
        >
          {activeEvent.kind === 'breakdown' ? (
            <button
              id="btn-repair-breakdown"
              type="button"
              onClick={onRepairBreakdown}
              className="pointer-events-auto flex items-center gap-2 rounded-full border border-red-300/90 bg-red-900/90 px-3 py-1 text-[11px] font-bold text-red-50 shadow-[0_0_16px_rgba(239,68,68,0.55)] backdrop-blur-md transition hover:scale-105"
            >
              <span className="animate-pulse">🔧</span>
              <span>
                {activeEvent.title}: {activeEvent.description}
              </span>
              <span className="font-mono-num rounded-full bg-black/35 px-1.5 py-0.5 text-[10px] text-amber-200">
                {mechanicCount > 0
                  ? `Usta ${Math.ceil(activeEvent.remainingSeconds)}s`
                  : 'Ta’mirlash'}
              </span>
            </button>
          ) : activeEvent.kind === 'power_outage' ? (
            <button
              id="btn-restore-power"
              type="button"
              onClick={onRestorePower}
              className="hud-btn-arbitration pointer-events-auto flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-extrabold text-amber-50 shadow-xl"
            >
              <span>⚡</span>
              <span>Elektr uzildi · Generatorni yoqish</span>
            </button>
          ) : activeEvent.kind === 'dust_storm' ? (
            <div
              id="event-pill-dust"
              className="pointer-events-none flex items-center gap-2 rounded-full border border-amber-300/70 bg-amber-900/85 px-3 py-1 text-[11px] font-bold text-amber-100 shadow-lg backdrop-blur-md"
            >
              <span>🌪</span>
              <span>
                {activeEvent.title} · {Math.ceil(activeEvent.remainingSeconds)}s
              </span>
            </div>
          ) : (
            <button
              id="event-pill-arbitraj"
              type="button"
              onClick={onJumpToOmbor}
              className="hud-btn-arbitration pointer-events-auto flex items-center gap-2 rounded-full px-3 py-1 text-[11px] font-extrabold text-amber-50"
            >
              <span>⚖</span>
              <span>QA/QC Arbitraj tayyor · Omborga o‘tish</span>
            </button>
          )}
        </div>
      )}

      {/* Compact Non-Blocking End-of-Shift Summary Toast */}
      {shiftToast && !activeEvent && (
        <div
          className={`pointer-events-none fixed inset-x-0 z-30 flex justify-center px-3 ${
            activeStage === 'majmua'
              ? 'top-[120px] sm:top-[132px]'
              : activeStage === 'kon'
                ? 'top-[162px] sm:top-[176px]'
                : 'top-[126px] sm:top-[138px]'
          }`}
        >
          <button
            id="shift-summary-toast"
            type="button"
            onClick={onDismissShiftToast}
            className="hud-glass pointer-events-auto flex w-full max-w-sm items-center justify-between gap-2 rounded-2xl px-3 py-2 text-left text-[10.5px] shadow-xl"
          >
            <div>
              <div className="font-extrabold text-amber-200">
                Smena #{shiftToast.shiftDay} yakuni
                {shiftToast.warningActive && (
                  <span className="ml-1.5 text-red-300">· ⚠ Qarz xavfi!</span>
                )}
              </div>
              <div className="font-mono-num mt-0.5 flex flex-wrap gap-x-2.5 text-[10px] text-amber-100/85">
                <span className="text-emerald-300">Daromad +{formatMoney(shiftToast.revenue)}</span>
                <span className="text-orange-300">Xarajat −{formatMoney(shiftToast.totalExpenses)}</span>
                <span className={shiftToast.netProfit >= 0 ? 'text-amber-200 font-bold' : 'text-red-300 font-bold'}>
                  Sof {shiftToast.netProfit >= 0 ? '+' : ''}{formatMoney(shiftToast.netProfit)}
                </span>
                {shiftToast.endingDebt > 0 && (
                  <span className="text-red-300">Qarz {formatMoney(shiftToast.endingDebt)}</span>
                )}
              </div>
            </div>
            <span className="text-xs text-amber-200/60">✕</span>
          </button>
        </div>
      )}
    </>
  );
}
