import { useMemo, useState } from 'react';
import {
  MAX_ANALYZER_SLOTS,
  MAX_CRUSHER_SLOTS,
  MAX_FURNACE_SLOTS,
  MAX_RACK_SLOTS,
  MAX_RIG_SLOTS,
  MAX_SAW_SLOTS,
} from '../game/state';
import {
  evaluateUnlockConditions,
  getNextAnalyzerSlotTargetId,
  getNextCrusherSlotTargetId,
  getNextFurnaceSlotTargetId,
  getNextRackSlotTargetId,
  getNextRigSlotTargetId,
  getNextSawSlotTargetId,
  type UnlockEvaluation,
} from '../game/unlockRules';
import type { ComplexRoomId, GameState, MineType } from '../game/types';

export type ObjectiveAction =
  | { kind: 'room'; roomId: ComplexRoomId }
  | { kind: 'bay'; roomId: ComplexRoomId }
  | { kind: 'kon_drawer' }
  | { kind: 'contracts' }
  | { kind: 'razvedka'; mine?: MineType };

interface ObjectiveCard {
  id: string;
  title: string;
  progressText: string;
  progress: number; // 0..1
  ready: boolean;
  priority: number; // lower = earlier game / higher priority
  action: ObjectiveAction;
}

interface NextObjectivesStripProps {
  state: GameState;
  onSelectObjective: (action: ObjectiveAction) => void;
}

function evalProgress(ev: UnlockEvaluation): { ratio: number; metCount: number; total: number } {
  const total = Math.max(1, ev.conditions.length);
  const metCount = ev.conditions.filter((c) => c.met).length;
  return {
    ratio: Math.min(1, metCount / total),
    metCount,
    total,
  };
}

function buildTopObjectives(state: GameState): ObjectiveCard[] {
  const candidates: ObjectiveCard[] = [];

  // 1. Shartnoma (Contracts): prioritize claimable, else best active contract
  const claimable = state.contracts.find((c) => c.progress >= c.target);
  if (claimable) {
    candidates.push({
      id: `contract-claim-${claimable.id}`,
      title: 'Shartnoma ✓',
      progressText: 'Olish',
      progress: 1,
      ready: true,
      priority: 0,
      action: { kind: 'contracts' },
    });
  } else if (state.contracts.length > 0) {
    const bestContract = [...state.contracts].sort(
      (a, b) => b.progress / Math.max(1, b.target) - a.progress / Math.max(1, a.target)
    )[0];
    const ratio = Math.min(1, bestContract.progress / Math.max(1, bestContract.target));
    const shortContractLabel =
      bestContract.kind === 'dry_crates'
        ? 'Quritish'
        : bestContract.kind === 'analyze_batches'
          ? 'Lab tahlil'
          : bestContract.kind === 'pass_arbitration'
            ? 'Arbitraj'
            : 'QA/QC sifat';
    candidates.push({
      id: `contract-${bestContract.id}`,
      title: shortContractLabel,
      progressText: `${bestContract.progress}/${bestContract.target}`,
      progress: ratio,
      ready: false,
      priority: 12,
      action: { kind: 'contracts' },
    });
  }

  // 2. Early-game Saw Lv.2 gate (unlocks Crusher #2 / speeds pipeline)
  if (state.upgrades.saw < 2) {
    candidates.push({
      id: 'goal-saw-lv2',
      title: 'Arra Lv.2',
      progressText: `Lv.${state.upgrades.saw}/2`,
      progress: state.upgrades.saw / 2,
      ready: state.cash >= 160,
      priority: 5,
      action: { kind: 'room', roomId: 'kesish_1' },
    });
  } else if (state.sawSlots < MAX_SAW_SLOTS) {
    const sawTarget = getNextSawSlotTargetId(state.sawSlots);
    if (sawTarget) {
      const ev = evaluateUnlockConditions(state, sawTarget);
      const p = evalProgress(ev);
      candidates.push({
        id: sawTarget,
        title: `Arra #${state.sawSlots + 1}`,
        progressText: ev.allMet ? 'Tayyor' : `${p.metCount}/${p.total}`,
        progress: p.ratio,
        ready: ev.allMet,
        priority: 14 + state.sawSlots * 4,
        action: { kind: 'room', roomId: 'kesish_1' },
      });
    }
  }

  // 3. Ombor Rack Slot (e.g., Ombor 2/3 stelaj)
  if (state.rackSlots < MAX_RACK_SLOTS) {
    const rackTarget = getNextRackSlotTargetId(state.rackSlots);
    if (rackTarget) {
      const ev = evaluateUnlockConditions(state, rackTarget);
      const p = evalProgress(ev);
      candidates.push({
        id: rackTarget,
        title: `Ombor ${state.rackSlots + 1} stelaj`,
        progressText: ev.allMet ? 'Tayyor' : `${p.metCount}/${p.total}`,
        progress: p.ratio,
        ready: ev.allMet,
        priority: 8 + state.rackSlots * 3,
        action: { kind: 'room', roomId: 'ombor_1' },
      });
    }
  }

  // 4. Kon Drill Rig Slot (Burg‘u #2..4)
  if (state.rigSlots < MAX_RIG_SLOTS) {
    const rigTarget = getNextRigSlotTargetId(state.rigSlots);
    if (rigTarget) {
      const ev = evaluateUnlockConditions(state, rigTarget);
      const p = evalProgress(ev);
      candidates.push({
        id: rigTarget,
        title: `Burg‘u #${state.rigSlots + 1}`,
        progressText: ev.allMet ? 'Tayyor' : `${p.metCount}/${p.total}`,
        progress: p.ratio,
        ready: ev.allMet,
        priority: 10 + state.rigSlots * 4,
        action: { kind: 'kon_drawer' },
      });
    }
  }

  // 5. Locked Bays: Ta’mir ustaxonasi & Geologlar xonasi
  if (!state.unlockedBays.includes('tamir_ustaxonasi')) {
    const ev = evaluateUnlockConditions(state, 'repair_workshop');
    const p = evalProgress(ev);
    candidates.push({
      id: 'repair_workshop',
      title: 'Ta’mir sexi',
      progressText: ev.allMet ? 'Ochish' : `${p.metCount}/${p.total}`,
      progress: p.ratio,
      ready: ev.allMet,
      priority: 16,
      action: { kind: 'bay', roomId: 'tamir_ustaxonasi' },
    });
  }

  if (!state.unlockedBays.includes('geologlar_xonasi')) {
    const ev = evaluateUnlockConditions(state, 'geolog_room');
    const p = evalProgress(ev);
    candidates.push({
      id: 'geolog_room',
      title: 'Geolog xona',
      progressText: ev.allMet ? 'Ochish' : `${p.metCount}/${p.total}`,
      progress: p.ratio,
      ready: ev.allMet,
      priority: 18,
      action: { kind: 'bay', roomId: 'geologlar_xonasi' },
    });
  }

  // 6. Next Mine Gate (Mis koni / Temir koni)
  if (!state.unlockedMines.includes('mis')) {
    if (!state.discoveredMines.mis) {
      const ev = evaluateUnlockConditions(state, 'razvedka_mis');
      const p = evalProgress(ev);
      candidates.push({
        id: 'razvedka_mis',
        title: 'Mis razvedka',
        progressText: ev.allMet ? 'Boshlash' : `${p.metCount}/${p.total}`,
        progress: p.ratio,
        ready: ev.allMet,
        priority: 22,
        action: { kind: 'razvedka', mine: 'mis' },
      });
    } else {
      const ev = evaluateUnlockConditions(state, 'mine_mis');
      const p = evalProgress(ev);
      candidates.push({
        id: 'mine_mis',
        title: 'Mis koni',
        progressText: ev.allMet ? 'Ochish' : `${p.metCount}/${p.total}`,
        progress: p.ratio,
        ready: ev.allMet,
        priority: 11,
        action: { kind: 'razvedka', mine: 'mis' },
      });
    }
  } else if (!state.unlockedMines.includes('temir')) {
    if (!state.discoveredMines.temir) {
      const ev = evaluateUnlockConditions(state, 'razvedka_temir');
      const p = evalProgress(ev);
      candidates.push({
        id: 'razvedka_temir',
        title: 'Temir razvedka',
        progressText: ev.allMet ? 'Boshlash' : `${p.metCount}/${p.total}`,
        progress: p.ratio,
        ready: ev.allMet,
        priority: 28,
        action: { kind: 'razvedka', mine: 'temir' },
      });
    } else {
      const ev = evaluateUnlockConditions(state, 'mine_temir');
      const p = evalProgress(ev);
      candidates.push({
        id: 'mine_temir',
        title: 'Temir koni',
        progressText: ev.allMet ? 'Ochish' : `${p.metCount}/${p.total}`,
        progress: p.ratio,
        ready: ev.allMet,
        priority: 15,
        action: { kind: 'razvedka', mine: 'temir' },
      });
    }
  }

  // 7. Crusher / Furnace / Analyzer slots as fallback progression goals
  if (state.crusherSlots < MAX_CRUSHER_SLOTS) {
    const tId = getNextCrusherSlotTargetId(state.crusherSlots);
    if (tId) {
      const ev = evaluateUnlockConditions(state, tId);
      const p = evalProgress(ev);
      candidates.push({
        id: tId,
        title: `Maydalagich #${state.crusherSlots + 1}`,
        progressText: ev.allMet ? 'Tayyor' : `${p.metCount}/${p.total}`,
        progress: p.ratio,
        ready: ev.allMet,
        priority: 20 + state.crusherSlots * 4,
        action: { kind: 'room', roomId: 'maydalash_1' },
      });
    }
  }

  if (state.furnaceSlots < MAX_FURNACE_SLOTS) {
    const tId = getNextFurnaceSlotTargetId(state.furnaceSlots);
    if (tId) {
      const ev = evaluateUnlockConditions(state, tId);
      const p = evalProgress(ev);
      candidates.push({
        id: tId,
        title: `Eritish #${state.furnaceSlots + 1}`,
        progressText: ev.allMet ? 'Tayyor' : `${p.metCount}/${p.total}`,
        progress: p.ratio,
        ready: ev.allMet,
        priority: 24 + state.furnaceSlots * 4,
        action: { kind: 'room', roomId: 'lab_eritish' },
      });
    }
  }

  if (state.analyzerSlots < MAX_ANALYZER_SLOTS) {
    const tId = getNextAnalyzerSlotTargetId(state.analyzerSlots);
    if (tId) {
      const ev = evaluateUnlockConditions(state, tId);
      const p = evalProgress(ev);
      candidates.push({
        id: tId,
        title: `Tahlil #${state.analyzerSlots + 1}`,
        progressText: ev.allMet ? 'Tayyor' : `${p.metCount}/${p.total}`,
        progress: p.ratio,
        ready: ev.allMet,
        priority: 25 + state.analyzerSlots * 4,
        action: { kind: 'room', roomId: 'lab_tahlil' },
      });
    }
  }

  // Sort: ready goals first, then by priority (with slight boost for higher progress)
  candidates.sort((a, b) => {
    if (a.ready !== b.ready) return a.ready ? -1 : 1;
    const scoreA = a.priority - a.progress * 4;
    const scoreB = b.priority - b.progress * 4;
    return scoreA - scoreB;
  });

  return candidates.slice(0, 3);
}

export function NextObjectivesStrip({ state, onSelectObjective }: NextObjectivesStripProps) {
  const [collapsed, setCollapsed] = useState(false);
  const objectives = useMemo(() => buildTopObjectives(state), [state]);

  if (objectives.length === 0) return null;

  const hasReady = objectives.some((o) => o.ready);

  return (
    <section
      id="next-objectives-strip"
      aria-label="Keyingi maqsadlar"
      className="pointer-events-none fixed inset-x-0 top-[calc(max(0.375rem,env(safe-area-inset-top))+50px)] z-20 flex justify-center px-2 sm:px-3"
    >
      {collapsed ? (
        <button
          id="btn-expand-objectives"
          type="button"
          onClick={() => setCollapsed(false)}
          className={`hud-glass pointer-events-auto flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-bold text-amber-200 transition hover:border-amber-300/80 ${
            hasReady ? 'border-emerald-300/80 text-emerald-200' : ''
          }`}
        >
          {hasReady && (
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
          )}
          <span>Maqsadlar ({objectives.length})</span>
          <svg viewBox="0 0 16 16" className="h-3 w-3 text-amber-300" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M4 6l4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      ) : (
        <div className="pointer-events-auto flex w-full max-w-xl items-center gap-1">
          <div className="grid min-w-0 flex-1 grid-cols-3 gap-1 sm:gap-1.5">
            {objectives.map((obj) => (
              <button
                key={obj.id}
                type="button"
                onClick={() => onSelectObjective(obj.action)}
                className={`hud-glass group relative flex min-w-0 flex-col justify-between overflow-hidden rounded-xl px-2 py-1 text-left transition active:scale-[0.97] ${
                  obj.ready
                    ? 'border-emerald-300/80 bg-[#142219]/85 shadow-[0_0_10px_rgba(16,185,129,0.28)]'
                    : 'hover:border-amber-300/75'
                }`}
              >
                <div className="flex w-full items-center justify-between gap-1">
                  <span
                    className={`truncate text-[10px] font-extrabold leading-tight sm:text-[11px] ${
                      obj.ready ? 'text-emerald-200' : 'text-amber-100'
                    }`}
                  >
                    {obj.title}
                  </span>
                  <span
                    className={`font-mono-num shrink-0 text-[8.5px] font-bold sm:text-[9.5px] ${
                      obj.ready ? 'text-emerald-300' : 'text-amber-300/90'
                    }`}
                  >
                    {obj.progressText}
                  </span>
                </div>

                {/* Tiny progress bar */}
                <div className="mt-1 h-[3px] w-full overflow-hidden rounded-full bg-black/50">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      obj.ready
                        ? 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.9)]'
                        : 'bg-gradient-to-r from-amber-500 to-yellow-300'
                    }`}
                    style={{ width: `${Math.max(8, Math.round(obj.progress * 100))}%` }}
                  />
                </div>
              </button>
            ))}
          </div>

          {/* Tiny Collapse Chevron */}
          <button
            id="btn-collapse-objectives"
            type="button"
            onClick={() => setCollapsed(true)}
            aria-label="Maqsadlarni yashirish"
            title="Yashirish"
            className="hud-glass flex h-[34px] w-6 shrink-0 items-center justify-center rounded-xl text-amber-200/80 transition hover:border-amber-300/75 hover:text-amber-100"
          >
            <svg viewBox="0 0 16 16" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M4 10l4-4 4 4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>
      )}
    </section>
  );
}
