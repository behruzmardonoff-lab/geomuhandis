import { LOCKED_BAY_CATALOG } from '../game/bays';
import { formatMoney } from '../game/state';
import type { ComplexRoomId } from '../game/types';

interface BayUnlockModalProps {
  roomId: ComplexRoomId | null;
  cash: number;
  onConfirmUnlock: (roomId: ComplexRoomId) => void;
  onOpenRazvedka: () => void;
  onClose: () => void;
}

export function BayUnlockModal({
  roomId,
  cash,
  onConfirmUnlock,
  onOpenRazvedka,
  onClose,
}: BayUnlockModalProps) {
  if (!roomId) return null;
  const info = LOCKED_BAY_CATALOG[roomId];
  if (!info) return null;

  const canAfford = cash >= info.cost;

  return (
    <div
      id="bay-unlock-modal"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-3 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="hud-glass w-full max-w-sm rounded-2xl p-4 text-amber-50 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-300/60 bg-amber-500/20 text-lg shadow-inner">
              🔒
            </div>
            <div>
              <span className="text-[10px] font-bold tracking-wider text-amber-300/80 uppercase">
                Yangi bo‘limni ochish
              </span>
              <h2 className="text-base font-extrabold tracking-tight text-amber-50">
                {info.title}
              </h2>
            </div>
          </div>
          <button
            id="btn-close-unlock-bay"
            type="button"
            onClick={onClose}
            aria-label="Yopish"
            className="hud-btn flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-sm font-bold text-amber-200"
          >
            ×
          </button>
        </div>

        {/* Production Benefit Pill */}
        <div className="mt-3 rounded-xl border border-emerald-400/45 bg-emerald-950/45 px-3 py-2">
          <div className="text-[10px] font-bold tracking-wide text-emerald-300/85 uppercase">
            Ishlab chiqarish foydasi
          </div>
          <div className="mt-0.5 text-xs font-extrabold text-emerald-200">
            ⚡ {info.benefitTitle}
          </div>
        </div>

        {/* Description */}
        <p className="mt-2.5 text-xs leading-relaxed text-amber-100/80">
          {info.description}
        </p>

        {/* Price vs Current Cash */}
        <div className="mt-3 flex items-center justify-between rounded-xl border border-amber-300/25 bg-black/35 px-3 py-2 text-xs">
          <span className="font-medium text-amber-200/75">Ochish qiymati:</span>
          <span
            className={`font-mono-num text-sm font-extrabold ${
              canAfford ? 'text-amber-300' : 'text-red-300'
            }`}
          >
            {formatMoney(info.cost)}
          </span>
        </div>

        {/* Actions */}
        <div className="mt-3.5 flex flex-col gap-2">
          <button
            id="btn-confirm-unlock-bay"
            type="button"
            disabled={!canAfford}
            onClick={() => onConfirmUnlock(roomId)}
            className="hud-btn-boost-active flex h-10 w-full items-center justify-center gap-2 rounded-xl px-4 text-xs font-extrabold text-amber-50 transition disabled:cursor-not-allowed disabled:opacity-45"
          >
            <span>🔓 Bo‘limni ochish ({formatMoney(info.cost)})</span>
          </button>

          {info.supportsRazvedka && (
            <button
              id="btn-bay-open-razvedka"
              type="button"
              onClick={() => {
                onClose();
                onOpenRazvedka();
              }}
              className="hud-btn flex h-9 w-full items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold text-sky-200"
            >
              <span>🧭 Razvedka ekspeditsiyasi oynasi</span>
            </button>
          )}

          <button
            id="btn-cancel-unlock-bay"
            type="button"
            onClick={onClose}
            className="hud-btn flex h-8 w-full items-center justify-center rounded-xl text-[11px] font-semibold text-amber-200/80"
          >
            Keyinroq
          </button>
        </div>
      </div>
    </div>
  );
}
