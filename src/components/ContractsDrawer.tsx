import { formatMoney } from '../game/state';
import type { ContractItem } from '../game/types';

interface ContractsDrawerProps {
  open: boolean;
  contracts: ContractItem[];
  contractsCompleted: number;
  onClose: () => void;
  onClaimContract: (contractId: string) => void;
}

export function ContractsDrawer({
  open,
  contracts,
  contractsCompleted,
  onClose,
  onClaimContract,
}: ContractsDrawerProps) {
  if (!open) return null;

  return (
    <div
      id="contracts-modal-backdrop"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 px-3 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        id="contracts-modal"
        className="hud-glass max-h-[82dvh] w-full max-w-sm overflow-y-auto rounded-2xl p-4 text-amber-50 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between border-b border-amber-300/20 pb-2.5">
          <div>
            <h2 className="text-sm font-extrabold tracking-wide text-amber-100">
              Investor Shartnomalari
            </h2>
            <p className="text-[10.5px] text-amber-200/70">
              Yakunlangan shartnomalar: <span className="font-mono-num font-bold text-emerald-300">{contractsCompleted}</span>
            </p>
          </div>
          <button
            id="btn-close-contracts"
            type="button"
            onClick={onClose}
            aria-label="Yopish"
            className="hud-btn flex h-7 w-7 items-center justify-center rounded-lg text-xs font-bold text-amber-200"
          >
            ✕
          </button>
        </div>

        <div className="space-y-2.5">
          {contracts.map((c) => {
            const pct = Math.min(100, Math.round((c.progress / Math.max(1, c.target)) * 100));
            const ready = c.progress >= c.target;
            return (
              <div
                key={c.id}
                className={`rounded-xl border p-3 ${
                  ready
                    ? 'border-emerald-300/65 bg-emerald-950/35'
                    : 'border-amber-300/25 bg-black/30'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs font-bold text-amber-100">{c.title}</p>
                  <span className="font-mono-num shrink-0 rounded-full border border-amber-300/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                    +{formatMoney(c.rewardCash)} · +{c.rewardRep}★
                  </span>
                </div>

                <div className="mt-2 flex items-center gap-2">
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-black/50">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        ready
                          ? 'bg-emerald-400'
                          : 'bg-gradient-to-r from-amber-400 to-orange-400'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="font-mono-num text-[10px] font-bold text-amber-200/80">
                    {Math.min(c.progress, c.target)}/{c.target}
                  </span>
                </div>

                {ready && (
                  <button
                    id={`btn-claim-${c.id}`}
                    type="button"
                    onClick={() => onClaimContract(c.id)}
                    className="hud-btn-arbitration mt-2.5 w-full rounded-xl py-1.5 text-xs font-extrabold text-amber-50"
                  >
                    Mukofotni olish (+{formatMoney(c.rewardCash)})
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
