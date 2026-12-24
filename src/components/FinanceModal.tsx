import {
  BANKRUPTCY_CASH_FLOOR,
  calculateShiftFixedCosts,
  getMaxCreditLimit,
  getMechanicHireCost,
  getResistanceProfile,
  LOAN_OFFERS,
  MAX_MECHANICS,
  SHIFT_DURATION_SECONDS,
} from '../game/economy';
import { formatMoney } from '../game/state';
import type { GameState } from '../game/types';

interface FinanceModalProps {
  open: boolean;
  state: GameState;
  onClose: () => void;
  onTakeLoan: (amount: number, interestRate: number) => void;
  onRepayLoan: (amount: number) => void;
  onHireMechanic: () => void;
}

export function FinanceModal({
  open,
  state,
  onClose,
  onTakeLoan,
  onRepayLoan,
  onHireMechanic,
}: FinanceModalProps) {
  if (!open) return null;

  const fixed = calculateShiftFixedCosts(state);
  const resistance = getResistanceProfile(state);
  const maxCredit = getMaxCreditLimit(state.reputation);
  const remainingCredit = Math.max(0, maxCredit - state.credit.debt);
  const mechCost = getMechanicHireCost(state.mechanicCount);
  const isMechMax = state.mechanicCount >= MAX_MECHANICS;
  const secondsLeft = Math.max(0, Math.ceil(SHIFT_DURATION_SECONDS - state.shiftElapsed));
  const projectedNet = state.shiftRevenue - state.shiftVariableCosts - fixed.totalFixed;

  return (
    <div
      id="finance-modal-backdrop"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/62 px-3 py-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        id="finance-modal"
        className="hud-glass max-h-[84dvh] w-full max-w-sm overflow-y-auto rounded-2xl p-4 text-amber-50 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="mb-3 flex items-center justify-between gap-2 border-b border-amber-300/20 pb-2.5">
          <div>
            <h2 className="text-sm font-extrabold tracking-wide text-amber-100">
              Moliya va Kredit
            </h2>
            <p className="font-mono-num text-[10.5px] text-amber-200/75">
              Smena #{state.shiftDay} · Yakunigacha {secondsLeft}s
            </p>
          </div>
          <button
            id="btn-close-finance"
            type="button"
            onClick={onClose}
            aria-label="Yopish"
            className="hud-btn flex h-7 w-7 items-center justify-center rounded-lg text-xs font-bold text-amber-200"
          >
            ✕
          </button>
        </div>

        {/* Warning Banner when cash negative */}
        {(state.cash < 0 || state.credit.warningShifts > 0) && (
          <div className="mb-3 rounded-xl border border-red-400/60 bg-red-950/60 px-3 py-2 text-[11px] text-red-100">
            <span className="font-extrabold">⚠ Bankrotlik xavfi!</span> Balans {formatMoney(BANKRUPTCY_CASH_FLOOR)} dan tushsa yoki qarz yopilmasa partiya bankrot bo‘ladi.
          </div>
        )}

        {/* Current Shift Balance Sheet */}
        <div className="mb-3 space-y-1.5 rounded-xl border border-amber-300/25 bg-black/32 p-3 text-[11px]">
          <div className="flex items-center justify-between">
            <span className="text-amber-100/75">Naqd balans</span>
            <span
              className={`font-mono-num font-extrabold ${
                state.cash < 0 ? 'text-red-300' : 'text-amber-300'
              }`}
            >
              {formatMoney(state.cash)}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-amber-100/75">Smena daromadi</span>
            <span className="font-mono-num font-bold text-emerald-300">
              +{formatMoney(state.shiftRevenue)}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-amber-100/75">Reagent va yoqilg‘i</span>
            <span className="font-mono-num font-semibold text-orange-300">
              −{formatMoney(state.shiftVariableCosts)}
            </span>
          </div>

          <div className="my-1.5 border-t border-amber-300/15 pt-1.5 text-[10px] text-amber-200/70">
            <div className="mb-1 font-bold tracking-wide text-amber-200/90 uppercase">
              Smena yakuni doimiy xarajatlari
            </div>
            <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 font-mono-num">
              <div className="flex justify-between">
                <span>Ish haqi:</span>
                <span className="text-orange-200">−{formatMoney(fixed.salaries)}</span>
              </div>
              <div className="flex justify-between">
                <span>Elektr:</span>
                <span className="text-orange-200">−{formatMoney(fixed.electricity)}</span>
              </div>
              <div className="flex justify-between">
                <span>Tex. xizmat:</span>
                <span className="text-orange-200">−{formatMoney(fixed.maintenance)}</span>
              </div>
              <div className="flex justify-between">
                <span>Kredit foizi:</span>
                <span className="text-red-300">−{formatMoney(fixed.loanInterest)}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-amber-300/20 pt-1.5 font-bold">
            <span className="text-amber-100">Taxminiy sof foyda</span>
            <span
              className={`font-mono-num ${
                projectedNet >= 0 ? 'text-emerald-300' : 'text-red-300'
              }`}
            >
              {projectedNet >= 0 ? '+' : ''}
              {formatMoney(projectedNet)}
            </span>
          </div>
        </div>

        {/* Maintenance Mechanic (`Ta’mirlovchi usta`) */}
        <div className="mb-3 flex items-center justify-between gap-2 rounded-xl border border-sky-300/30 bg-sky-950/28 px-3 py-2.5">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-bold text-sky-100">
              <span>🔧 Ta’mirlovchi usta</span>
              <span className="font-mono-num rounded-full border border-sky-300/50 bg-sky-500/25 px-1.5 text-[10px] text-sky-200">
                {state.mechanicCount}/{MAX_MECHANICS}
              </span>
            </div>
            <p className="mt-0.5 text-[10px] text-amber-100/70">
              Buzilgan uskunalarni avto-ta’mirlaydi va xizmat xarajatini kamaytiradi.
            </p>
          </div>
          <button
            id="btn-hire-mechanic"
            type="button"
            disabled={isMechMax || state.cash < mechCost}
            onClick={onHireMechanic}
            className="hud-btn font-mono-num shrink-0 rounded-xl px-2.5 py-1.5 text-[11px] font-bold text-sky-200"
          >
            {isMechMax ? 'Maks' : formatMoney(mechCost)}
          </button>
        </div>

        {/* Bank Credit Section */}
        <div className="mb-3 rounded-xl border border-amber-300/30 bg-black/32 p-3">
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="font-extrabold text-amber-100">Bank Krediti</span>
            <span className="font-mono-num text-[11px] text-amber-200/80">
              Qarz: <strong className={state.credit.debt > 0 ? 'text-red-300' : 'text-emerald-300'}>{formatMoney(state.credit.debt)}</strong> / {formatMoney(maxCredit)}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {LOAN_OFFERS.map((offer) => {
              const disabled = remainingCredit < offer.amount;
              return (
                <button
                  key={offer.id}
                  id={`btn-${offer.id}`}
                  type="button"
                  disabled={disabled}
                  onClick={() => onTakeLoan(offer.amount, offer.interestRate)}
                  className="hud-btn flex flex-col items-center rounded-xl px-1.5 py-1.5 text-center"
                >
                  <span className="font-mono-num text-[11px] font-extrabold text-amber-200">
                    +{offer.label}
                  </span>
                  <span className="font-mono-num text-[9.5px] text-amber-100/65">
                    {Math.round(offer.interestRate * 100)}% / smena
                  </span>
                </button>
              );
            })}
          </div>

          {state.credit.debt > 0 && (
            <div className="mt-2 grid grid-cols-2 gap-1.5">
              <button
                id="btn-repay-500"
                type="button"
                disabled={state.cash < Math.min(500, state.credit.debt)}
                onClick={() => onRepayLoan(Math.min(500, state.credit.debt))}
                className="hud-btn font-mono-num rounded-xl py-1.5 text-[11px] font-bold text-emerald-200"
              >
                Qaytarish {formatMoney(Math.min(500, state.credit.debt))}
              </button>
              <button
                id="btn-repay-all"
                type="button"
                disabled={state.cash < state.credit.debt}
                onClick={() => onRepayLoan(state.credit.debt)}
                className="hud-btn font-mono-num rounded-xl py-1.5 text-[11px] font-bold text-emerald-300"
              >
                To‘liq yopish
              </button>
            </div>
          )}
        </div>

        {/* Escalating Resistance Metrics Footer */}
        <div className="flex items-center justify-between rounded-xl border border-amber-300/15 bg-black/25 px-3 py-1.5 font-mono-num text-[10px] text-amber-100/70">
          <span>Jins: {resistance.rockHardness}×</span>
          <span>Tarif: {resistance.wageEnergyMult}×</span>
          <span>QA/QC: {resistance.minQaqcAccuracy}%+</span>
        </div>
      </div>
    </div>
  );
}
