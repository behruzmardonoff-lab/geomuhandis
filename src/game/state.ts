import type { AssayReport, GameState, StageId } from './types';

export const SAVE_KEY = 'geomuhandis_save_v1';
export const BOOST_DURATION_SECONDS = 8;
export const BASE_CRATE_PAYOUT = 45;
export const BASE_POUCH_PAYOUT = 65;
export const BASE_ASSAY_PAYOUT = 120;
export const INITIAL_DRIED_QUEUE = 5;
export const INITIAL_LAB_QUEUE = 3;
export const ARBITRATION_COOLDOWN_SECONDS = 20;

export const UPGRADE_BASE_COST = {
  saw: 300,
  oven: 360,
  workers: 250,
  crusher: 420,
  pulverizer: 520,
  maydalashWorkers: 320,
  shelf: 380,
  omborWorkers: 300,
  qaqc: 480,
  analyzer: 580,
  labWorkers: 360,
} as const;

export const MAX_VISIBLE_WORKERS = 6;

export function createInitialState(): GameState {
  return {
    version: 3,
    companyName: 'GeoMuhandis',
    storyNote:
      'Bankrot bo‘lgan geologik partiya qo‘lingizda. $2,500 boshlang‘ich sarmoya bilan Kesish, Ombor, Maydalash va Laboratoriya majmuasini tiklang.',
    activeStage: 'kesish',
    cash: 2500,
    totalEarned: 0,
    halfCoresStored: 4,
    driedCount: 0,
    driedQueue: INITIAL_DRIED_QUEUE,
    duplicateCount: 3,
    pulverizedCount: 0,
    labQueue: INITIAL_LAB_QUEUE,
    analyzedCount: 0,
    reputation: 10,
    shelfLevel: 1,
    qaqcLevel: 1,
    analyzerLevel: 1,
    arbitrationPending: true,
    arbitrationCooldown: 0,
    rawCoresDelivered: 0,
    upgrades: {
      saw: 1,
      oven: 1,
      workers: 2,
      crusher: 1,
      pulverizer: 1,
      maydalashWorkers: 2,
      omborWorkers: 2,
      labWorkers: 2,
    },
    boostRemaining: 0,
    boostCooldown: 0,
    muted: false,
    credit: {
      debt: 0,
      interestRate: 0.08,
      daysUntilDue: 30,
      isAtRisk: false,
    },
    rockHardness: 1.0,
    savedAt: Date.now(),
  };
}

export function getSawUpgradeCost(level: number): number {
  return Math.round(UPGRADE_BASE_COST.saw * Math.pow(1.55, level - 1));
}

export function getOvenUpgradeCost(level: number): number {
  return Math.round(UPGRADE_BASE_COST.oven * Math.pow(1.58, level - 1));
}

export function getWorkerUpgradeCost(count: number): number {
  const extra = Math.max(0, count - 2);
  return Math.round(UPGRADE_BASE_COST.workers * Math.pow(1.62, extra));
}

export function getCrusherUpgradeCost(level: number): number {
  return Math.round(UPGRADE_BASE_COST.crusher * Math.pow(1.56, level - 1));
}

export function getPulverizerUpgradeCost(level: number): number {
  return Math.round(UPGRADE_BASE_COST.pulverizer * Math.pow(1.6, level - 1));
}

export function getMaydalashWorkerUpgradeCost(count: number): number {
  const extra = Math.max(0, count - 2);
  return Math.round(UPGRADE_BASE_COST.maydalashWorkers * Math.pow(1.62, extra));
}

export function getShelfUpgradeCost(level: number): number {
  return Math.round(UPGRADE_BASE_COST.shelf * Math.pow(1.56, level - 1));
}

export function getShelfCapacity(level: number): number {
  return 24 + (level - 1) * 16;
}

export function getOmborWorkerUpgradeCost(count: number): number {
  const extra = Math.max(0, count - 2);
  return Math.round(UPGRADE_BASE_COST.omborWorkers * Math.pow(1.62, extra));
}

export function getQaqcUpgradeCost(level: number): number {
  return Math.round(UPGRADE_BASE_COST.qaqc * Math.pow(1.58, level - 1));
}

export function getAnalyzerUpgradeCost(level: number): number {
  return Math.round(UPGRADE_BASE_COST.analyzer * Math.pow(1.62, level - 1));
}

export function getLabWorkerUpgradeCost(count: number): number {
  const extra = Math.max(0, count - 2);
  return Math.round(UPGRADE_BASE_COST.labWorkers * Math.pow(1.62, extra));
}

export function getCratePayout(ovenLevel: number, sawLevel: number): number {
  const bonus = (ovenLevel - 1) * 10 + (sawLevel - 1) * 5;
  return BASE_CRATE_PAYOUT + bonus;
}

export function getPouchPayout(pulverizerLevel: number, crusherLevel: number): number {
  const bonus = (pulverizerLevel - 1) * 12 + (crusherLevel - 1) * 6;
  return BASE_POUCH_PAYOUT + bonus;
}

export function getAssayPayout(analyzerLevel: number, qaqcLevel: number): number {
  // Phase 3 starts cleanly at +$120 per verified chemical assay and scales with Lab upgrades
  const bonus = (analyzerLevel - 1) * 25 + (qaqcLevel - 1) * 12;
  return BASE_ASSAY_PAYOUT + bonus;
}

export function getQaqcAccuracy(qaqcLevel: number): number {
  return Math.min(99.8, Number((94.2 + (qaqcLevel - 1) * 1.35 + Math.random() * 1.1).toFixed(1)));
}

export function generateAssayReport(
  id: number,
  analyzerLevel: number,
  qaqcLevel: number
): AssayReport {
  const auVal = (1.6 + Math.random() * 4.2 + (analyzerLevel - 1) * 0.25).toFixed(2);
  const cuVal = (0.65 + Math.random() * 1.95).toFixed(2);
  const feVal = (14.2 + Math.random() * 24.5).toFixed(1);
  return {
    id,
    auGpt: auVal,
    cuPct: cuVal,
    fePct: feVal,
    accuracyPct: getQaqcAccuracy(qaqcLevel),
    payout: getAssayPayout(analyzerLevel, qaqcLevel),
  };
}

export function getArbitrationReward(
  shelfLevel: number,
  reputation: number,
  archiveTotal: number
): { payout: number; repGain: number } {
  // Bonus payout strictly within +$180 to +$450, rising with shelf capacity, archive depth, and reputation
  const raw =
    180 +
    (shelfLevel - 1) * 32 +
    Math.min(75, Math.floor(archiveTotal * 2.5)) +
    Math.min(90, Math.floor(reputation * 1.6)) +
    Math.floor(Math.random() * 46);
  const payout = Math.max(180, Math.min(450, Math.round(raw / 5) * 5));
  const repGain = Math.min(12, 4 + Math.floor(shelfLevel / 2));
  return { payout, repGain };
}

export function formatMoney(amount: number): string {
  const rounded = Math.round(amount);
  const absFormatted = Math.abs(rounded).toLocaleString('en-US');
  return rounded < 0 ? `-$${absFormatted}` : `$${absFormatted}`;
}

export function loadGameState(): GameState {
  const fallback = createInitialState();
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<GameState>;
    if (!parsed || typeof parsed !== 'object') return fallback;

    const validStages: StageId[] = ['kesish', 'ombor', 'maydalash', 'lab'];
    const validStage: StageId =
      parsed.activeStage && validStages.includes(parsed.activeStage)
        ? parsed.activeStage
        : 'kesish';

    return {
      ...fallback,
      ...parsed,
      version: 3,
      activeStage: validStage,
      cash: typeof parsed.cash === 'number' && Number.isFinite(parsed.cash) ? parsed.cash : fallback.cash,
      totalEarned:
        typeof parsed.totalEarned === 'number' && Number.isFinite(parsed.totalEarned)
          ? parsed.totalEarned
          : fallback.totalEarned,
      halfCoresStored:
        typeof parsed.halfCoresStored === 'number' && Number.isFinite(parsed.halfCoresStored)
          ? Math.max(0, Math.floor(parsed.halfCoresStored))
          : fallback.halfCoresStored,
      driedCount:
        typeof parsed.driedCount === 'number' && Number.isFinite(parsed.driedCount)
          ? Math.max(0, Math.floor(parsed.driedCount))
          : 0,
      driedQueue:
        typeof parsed.driedQueue === 'number' && Number.isFinite(parsed.driedQueue)
          ? Math.max(0, Math.floor(parsed.driedQueue))
          : fallback.driedQueue,
      duplicateCount:
        typeof parsed.duplicateCount === 'number' && Number.isFinite(parsed.duplicateCount)
          ? Math.max(0, Math.floor(parsed.duplicateCount))
          : fallback.duplicateCount,
      pulverizedCount:
        typeof parsed.pulverizedCount === 'number' && Number.isFinite(parsed.pulverizedCount)
          ? Math.max(0, Math.floor(parsed.pulverizedCount))
          : 0,
      labQueue:
        typeof parsed.labQueue === 'number' && Number.isFinite(parsed.labQueue)
          ? Math.max(0, Math.floor(parsed.labQueue))
          : fallback.labQueue,
      analyzedCount:
        typeof parsed.analyzedCount === 'number' && Number.isFinite(parsed.analyzedCount)
          ? Math.max(0, Math.floor(parsed.analyzedCount))
          : 0,
      reputation:
        typeof parsed.reputation === 'number' && Number.isFinite(parsed.reputation)
          ? Math.max(0, Math.floor(parsed.reputation))
          : fallback.reputation,
      shelfLevel:
        typeof parsed.shelfLevel === 'number' && Number.isFinite(parsed.shelfLevel)
          ? Math.max(1, Math.floor(parsed.shelfLevel))
          : fallback.shelfLevel,
      qaqcLevel:
        typeof parsed.qaqcLevel === 'number' && Number.isFinite(parsed.qaqcLevel)
          ? Math.max(1, Math.floor(parsed.qaqcLevel))
          : fallback.qaqcLevel,
      analyzerLevel:
        typeof parsed.analyzerLevel === 'number' && Number.isFinite(parsed.analyzerLevel)
          ? Math.max(1, Math.floor(parsed.analyzerLevel))
          : fallback.analyzerLevel,
      arbitrationPending:
        typeof parsed.arbitrationPending === 'boolean'
          ? parsed.arbitrationPending
          : fallback.arbitrationPending,
      arbitrationCooldown:
        typeof parsed.arbitrationCooldown === 'number' && Number.isFinite(parsed.arbitrationCooldown)
          ? Math.max(0, parsed.arbitrationCooldown)
          : fallback.arbitrationCooldown,
      rawCoresDelivered:
        typeof parsed.rawCoresDelivered === 'number' && Number.isFinite(parsed.rawCoresDelivered)
          ? Math.max(0, Math.floor(parsed.rawCoresDelivered))
          : 0,
      upgrades: {
        saw: Math.max(1, Math.floor(parsed.upgrades?.saw ?? fallback.upgrades.saw)),
        oven: Math.max(1, Math.floor(parsed.upgrades?.oven ?? fallback.upgrades.oven)),
        workers: Math.min(
          MAX_VISIBLE_WORKERS,
          Math.max(2, Math.floor(parsed.upgrades?.workers ?? fallback.upgrades.workers))
        ),
        crusher: Math.max(1, Math.floor(parsed.upgrades?.crusher ?? fallback.upgrades.crusher)),
        pulverizer: Math.max(1, Math.floor(parsed.upgrades?.pulverizer ?? fallback.upgrades.pulverizer)),
        maydalashWorkers: Math.min(
          MAX_VISIBLE_WORKERS,
          Math.max(2, Math.floor(parsed.upgrades?.maydalashWorkers ?? fallback.upgrades.maydalashWorkers))
        ),
        omborWorkers: Math.min(
          MAX_VISIBLE_WORKERS,
          Math.max(2, Math.floor(parsed.upgrades?.omborWorkers ?? fallback.upgrades.omborWorkers))
        ),
        labWorkers: Math.min(
          MAX_VISIBLE_WORKERS,
          Math.max(2, Math.floor(parsed.upgrades?.labWorkers ?? fallback.upgrades.labWorkers))
        ),
      },
      boostRemaining: 0,
      boostCooldown: 0,
      muted: Boolean(parsed.muted),
      credit: {
        ...fallback.credit,
        ...(parsed.credit ?? {}),
      },
      rockHardness:
        typeof parsed.rockHardness === 'number' && parsed.rockHardness >= 1
          ? parsed.rockHardness
          : 1.0,
    };
  } catch {
    return fallback;
  }
}

export function saveGameState(state: GameState): void {
  try {
    const payload: GameState = {
      ...state,
      savedAt: Date.now(),
    };
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota or private browsing errors cleanly
  }
}

export function resetGameState(): GameState {
  const fresh = createInitialState();
  saveGameState(fresh);
  return fresh;
}
