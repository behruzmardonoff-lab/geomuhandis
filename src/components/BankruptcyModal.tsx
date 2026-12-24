import { formatMoney } from '../game/state';

interface BankruptcyModalProps {
  open: boolean;
  shiftDay: number;
  totalEarned: number;
  analyzedCount: number;
  debt: number;
  onRestart: () => void;
}

export function BankruptcyModal({
  open,
  shiftDay,
  totalEarned,
  analyzedCount,
  debt,
  onRestart,
}: BankruptcyModalProps) {
  if (!open) return null;

  return (
    <div
      id="bankruptcy-modal-backdrop"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 px-4 backdrop-blur-sm"
    >
      <div
        id="bankruptcy-modal"
        className="hud-glass w-full max-w-sm rounded-3xl border-red-400/70 p-5 text-center text-amber-50 shadow-2xl"
      >
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-red-400/60 bg-red-600/25 text-2xl">
          ⚠
        </div>
        <h2 className="text-xl font-extrabold text-red-200">Bankrot!</h2>
        <p className="mt-1.5 text-xs leading-relaxed text-amber-100/80">
          Geologik partiya qarz va smena xarajatlarini qoplay olmadi. Bank aktivlarni muzlatdi.
        </p>

        <div className="mt-4 grid grid-cols-2 gap-2 rounded-2xl border border-red-300/25 bg-black/35 p-3 font-mono-num text-xs">
          <div className="flex flex-col">
            <span className="text-[10px] text-amber-200/60">Smenalar</span>
            <span className="font-bold text-amber-100">{shiftDay}</span>
          </div>
          <div className="flex flex-col">
            <span className="text-[10px] text-amber-200/60">Tahlillar</span>
            <span className="font-bold text-emerald-300">{analyzedCount}</span>
          </div>
          <div className="flex flex-col">
            <span className="text-[10px] text-amber-200/60">Jami daromad</span>
            <span className="font-bold text-amber-300">{formatMoney(totalEarned)}</span>
          </div>
          <div className="flex flex-col">
            <span className="text-[10px] text-amber-200/60">Qolgan qarz</span>
            <span className="font-bold text-red-300">{formatMoney(debt)}</span>
          </div>
        </div>

        <button
          id="btn-bankruptcy-restart"
          type="button"
          onClick={onRestart}
          className="hud-btn-arbitration mt-5 w-full rounded-2xl py-3 text-sm font-extrabold text-amber-50"
        >
          Qayta boshlash ($2,500)
        </button>
      </div>
    </div>
  );
}
