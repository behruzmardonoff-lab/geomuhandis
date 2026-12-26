import { EXPLORATION_SECTORS, formatMoney, MINE_CONFIGS } from '../game/state';
import {
  evaluateUnlockConditions,
  getSectorUnlockTargetId,
} from '../game/unlockRules';
import type { ExplorationSectorId, GameState, MineType } from '../game/types';
import { UnlockChecklist } from './UnlockChecklist';

interface RazvedkaModalProps {
  open: boolean;
  state: GameState;
  highlightedMine?: MineType | null;
  onClose: () => void;
  onStartSurvey: (sectorId: ExplorationSectorId) => void;
  onSeismicPulse: () => void;
  onClaimLicense: () => void;
  onResetSurvey: () => void;
  onDirectBuyMine?: (mine: MineType) => void;
}

export function RazvedkaModal({
  open,
  state,
  highlightedMine = null,
  onClose,
  onStartSurvey,
  onSeismicPulse,
  onClaimLicense,
  onResetSurvey,
  onDirectBuyMine,
}: RazvedkaModalProps) {
  if (!open) return null;

  const { cash, unlockedMines, richGoldBonus, explorationState: exploration } = state;

  const progressPct =
    exploration.durationSeconds > 0
      ? Math.min(
          100,
          Math.round(
            ((exploration.durationSeconds - exploration.remainingSeconds) /
              exploration.durationSeconds) *
              100
          )
        )
      : 0;

  const discoveredTitle =
    exploration.outcome === 'mis'
      ? 'Mis porfiri koni topildi!'
      : exploration.outcome === 'temir'
        ? 'Temir magnetit koni topildi!'
        : 'Boy oltin tomiri aniqlandi!';

  const discoveredSubtitle =
    exploration.outcome === 'mis'
      ? 'Litsenziya olinsa, Mis koni ochiladi (×2.15 ruda qiymati).'
      : exploration.outcome === 'temir'
        ? 'Litsenziya olinsa, Temir koni ochiladi (×4.20 ruda qiymati).'
        : 'Barcha tahlil daromadlariga doimiy +25% boy ruda bonusi qo‘shiladi.';

  const targetLockedMine =
    highlightedMine && highlightedMine !== 'oltin' && !unlockedMines.includes(highlightedMine)
      ? highlightedMine
      : null;

  const discoveredMineEval =
    exploration.outcome === 'mis'
      ? evaluateUnlockConditions(state, 'mine_mis')
      : exploration.outcome === 'temir'
        ? evaluateUnlockConditions(state, 'mine_temir')
        : null;

  const canClaimDiscovered = discoveredMineEval
    ? discoveredMineEval.allMet
    : cash >= exploration.licenseCost;

  const targetMineEval =
    targetLockedMine === 'mis'
      ? evaluateUnlockConditions(state, 'mine_mis')
      : targetLockedMine === 'temir'
        ? evaluateUnlockConditions(state, 'mine_temir')
        : null;

  return (
    <div
      id="razvedka-modal-backdrop"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 px-3 py-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        id="razvedka-modal"
        className="hud-glass max-h-[88dvh] w-full max-w-sm overflow-y-auto rounded-2xl p-4 text-amber-50 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="mb-3 flex items-center justify-between gap-2 border-b border-amber-300/20 pb-2.5">
          <div>
            <h2 className="text-sm font-extrabold tracking-wide text-amber-100">
              Geologik Razvedka
            </h2>
            <p className="text-[11px] text-amber-200/70">
              Hududni tanlang va yangi konlarni kashf eting
            </p>
          </div>
          <button
            id="btn-close-razvedka"
            type="button"
            onClick={onClose}
            aria-label="Yopish"
            className="hud-btn flex h-7 w-7 items-center justify-center rounded-lg text-xs font-bold text-amber-200"
          >
            ✕
          </button>
        </div>

        {/* Unlocked / Discovered Mines Strip */}
        <div className="mb-3 flex flex-wrap items-center gap-1.5 text-[10px]">
          {(['oltin', 'mis', 'temir'] as MineType[]).map((m) => {
            const unlocked = unlockedMines.includes(m);
            const discovered =
              m === 'oltin' ? true : m === 'mis' ? state.discoveredMines.mis : state.discoveredMines.temir;
            const cfg = MINE_CONFIGS[m];
            const isTarget = targetLockedMine === m;
            return (
              <span
                key={m}
                className={`rounded-full px-2 py-0.5 font-bold ${
                  unlocked
                    ? 'border border-emerald-300/60 bg-emerald-600/30 text-emerald-100'
                    : discovered
                      ? 'border border-amber-300/70 bg-amber-600/25 text-amber-100'
                      : isTarget
                        ? 'border border-amber-300/80 bg-amber-500/25 text-amber-100'
                        : 'border border-amber-200/20 bg-black/30 text-amber-100/45'
                }`}
              >
                {cfg.label} {unlocked ? '✓' : discovered ? '★ Topildi' : '🔒'}
              </span>
            );
          })}
          {richGoldBonus > 0 && (
            <span className="font-mono-num rounded-full border border-amber-300/70 bg-amber-500/25 px-2 py-0.5 font-bold text-amber-200">
              +{Math.round(richGoldBonus * 100)}% Boy ruda
            </span>
          )}
        </div>

        {/* Locked Mine License Card with Full Checklist */}
        {targetLockedMine && targetMineEval && onDirectBuyMine && exploration.status !== 'discovered' && (
          <div className="mb-3 space-y-2 rounded-xl border border-amber-300/40 bg-amber-950/35 p-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-xs font-extrabold text-amber-100">
                  {MINE_CONFIGS[targetLockedMine].label} koni litsenziyasi
                </p>
                <p className="truncate text-[10px] text-amber-200/75">
                  {MINE_CONFIGS[targetLockedMine].oreLabel} (×
                  {MINE_CONFIGS[targetLockedMine].payoutMult.toFixed(2)})
                </p>
              </div>
              <span className="font-mono-num shrink-0 text-xs font-extrabold text-amber-300">
                {formatMoney(targetMineEval.cost)}
              </span>
            </div>

            <UnlockChecklist
              evaluation={targetMineEval}
              title={`${MINE_CONFIGS[targetLockedMine].label} konini ochish`}
              compact
            />

            <button
              id={`btn-direct-buy-${targetLockedMine}`}
              type="button"
              disabled={!targetMineEval.allMet}
              onClick={() => onDirectBuyMine(targetLockedMine)}
              className={`flex h-9 w-full items-center justify-center rounded-xl text-xs font-extrabold transition ${
                targetMineEval.allMet
                  ? 'hud-btn-arbitration text-amber-50 shadow-[0_0_14px_rgba(245,184,46,0.45)]'
                  : 'cursor-not-allowed border border-amber-200/20 bg-black/40 text-amber-200/50'
              }`}
            >
              {targetMineEval.allMet
                ? `🔓 Ochish (${formatMoney(targetMineEval.cost)})`
                : 'Shartlar bajarilmagan'}
            </button>
          </div>
        )}

        {/* Status Body */}
        {exploration.status === 'surveying' ? (
          <div className="space-y-3 rounded-xl border border-amber-300/30 bg-black/30 p-3">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-emerald-300">Seysmik qidiruv ketmoqda...</span>
              <span className="font-mono-num text-amber-200">
                {Math.ceil(exploration.remainingSeconds)}s
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-black/50">
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber-400 to-emerald-400 transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <button
              id="btn-seismic-pulse"
              type="button"
              onClick={onSeismicPulse}
              className="hud-btn w-full rounded-xl py-2 text-xs font-bold text-amber-100"
            >
              ⚡ Seysmik impuls (−2s tezlatish)
            </button>
          </div>
        ) : exploration.status === 'discovered' ? (
          <div className="space-y-2.5 rounded-xl border border-emerald-300/50 bg-emerald-950/40 p-3">
            <div>
              <p className="text-xs font-extrabold text-emerald-200">{discoveredTitle}</p>
              <p className="mt-0.5 text-[11px] text-amber-100/80">{discoveredSubtitle}</p>
            </div>
            {discoveredMineEval && (
              <UnlockChecklist
                evaluation={discoveredMineEval}
                title="Kon litsenziyasi shartlari"
                compact
              />
            )}
            <div className="grid grid-cols-2 gap-2">
              <button
                id="btn-claim-license"
                type="button"
                onClick={onClaimLicense}
                disabled={!canClaimDiscovered}
                className={`rounded-xl py-2 text-xs font-extrabold transition ${
                  canClaimDiscovered
                    ? 'hud-btn-arbitration text-amber-50 shadow-[0_0_14px_rgba(245,184,46,0.45)]'
                    : 'cursor-not-allowed border border-amber-200/20 bg-black/40 text-amber-200/50'
                }`}
              >
                {canClaimDiscovered
                  ? `Ochish (${formatMoney(discoveredMineEval?.cost ?? exploration.licenseCost)})`
                  : 'Shartlar bajarilmagan'}
              </button>
              <button
                type="button"
                onClick={onResetSurvey}
                className="hud-btn rounded-xl py-2 text-xs font-bold text-amber-200"
              >
                Boshqa hudud
              </button>
            </div>
          </div>
        ) : exploration.status === 'dry' ? (
          <div className="space-y-3 rounded-xl border border-orange-300/35 bg-orange-950/35 p-3">
            <div>
              <p className="text-xs font-bold text-orange-200">Bo‘sh jins aniqlandi</p>
              <p className="mt-0.5 text-[11px] text-amber-100/75">
                Bu nuqtada sanoat ahamiyatiga ega ruda chiqmadi (+14 XP). Boshqa sektorda qayta sinab ko‘ring.
              </p>
            </div>
            <button
              type="button"
              onClick={onResetSurvey}
              className="hud-btn w-full rounded-xl py-2 text-xs font-bold text-amber-100"
            >
              Yangi qidiruv boshlash
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            {EXPLORATION_SECTORS.map((sector) => {
              const targetId = getSectorUnlockTargetId(sector.id);
              const evalRes = evaluateUnlockConditions(state, targetId);
              const isHighlighted =
                targetLockedMine !== null && sector.preferredTarget === targetLockedMine;
              return (
                <div
                  key={sector.id}
                  className={`space-y-2 rounded-xl border p-2.5 ${
                    isHighlighted
                      ? 'border-emerald-300/65 bg-emerald-950/30'
                      : 'border-amber-300/25 bg-black/30'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-extrabold text-amber-100">{sector.name}</p>
                      <p className="truncate text-[10px] text-amber-200/70">
                        {sector.subtitle} · {sector.durationSeconds}s
                      </p>
                    </div>
                    <span className="font-mono-num shrink-0 text-[11px] font-extrabold text-amber-300">
                      {formatMoney(evalRes.cost)}
                    </span>
                  </div>

                  <UnlockChecklist evaluation={evalRes} title="Razvedka shartlari" compact />

                  <button
                    id={`btn-survey-${sector.id}`}
                    type="button"
                    disabled={!evalRes.allMet}
                    onClick={() => onStartSurvey(sector.id)}
                    className={`flex h-9 w-full items-center justify-center rounded-xl text-xs font-extrabold transition ${
                      evalRes.allMet
                        ? 'hud-btn-arbitration text-amber-50 shadow-[0_0_14px_rgba(245,184,46,0.45)]'
                        : 'cursor-not-allowed border border-amber-200/20 bg-black/40 text-amber-200/50'
                    }`}
                  >
                    {evalRes.allMet
                      ? `🧭 Razvedka boshlash (${formatMoney(evalRes.cost)})`
                      : 'Shartlar bajarilmagan'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
