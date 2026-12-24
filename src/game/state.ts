import type { GameState } from './types';

export const SAVE_KEY = 'geomuhandis_save_v1';
export const BOOST_DURATION_SECONDS = 8;
export const BASE_CRATE_PAYOUT = 45;
export const BASE_POUCH_PAYOUT = 65;
export const INITIAL_DRIED_QUEUE = 5;

export const UPGRADE_BASE_COST = {
  saw: 300,
  oven: 360,
  workers: 250,
  crusher: 420,
  pulverizer: 520,
  maydalashWorkers: 320,
} as const;

export const MAX_VISIBLE_WORKERS = 6;

export function createInitialState(): GameState {
  return {
    version: 2,
    companyName: 'GeoMuhandis',
    storyNote:
      'Bankrot bo‘lgan geologik partiya qo‘lingizda. $2,500 boshlang‘ich sarmoya bilan Kesish va Maydalash sexlarini tiklang.',
    activeStage: 'kesish',
    cash: 2500,
    totalEarned: 0,
    halfCoresStored: 0,
    driedCount: 0,
    driedQueue: INITIAL_DRIED_QUEUE,
    duplicateCount: 0,
    pulverizedCount: 0,
    rawCoresDelivered: 0,
    upgrades: {
      saw: 1,
      oven: 1,
      workers: 2,
      crusher: 1,
      pulverizer: 1,
      maydalashWorkers: 2,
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
  // Starting workers = 2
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

export function getCratePayout(ovenLevel: number, sawLevel: number): number {
  // Phase 1 starts cleanly at +$45 per dried crate and scales gently with upgrades
  const bonus = (ovenLevel - 1) * 10 + (sawLevel - 1) * 5;
  return BASE_CRATE_PAYOUT + bonus;
}

export function getPouchPayout(pulverizerLevel: number, crusherLevel: number): number {
  // Phase 2 starts cleanly at +$65 per sealed 0.074 mm pouch and scales with upgrades
  const bonus = (pulverizerLevel - 1) * 12 + (crusherLevel - 1) * 6;
  return BASE_POUCH_PAYOUT + bonus;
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

    const validStage =
      parsed.activeStage === 'kesish' || parsed.activeStage === 'maydalash'
        ? parsed.activeStage
        : 'kesish';

    return {
      ...fallback,
      ...parsed,
      version: 2,
      activeStage: validStage,
      cash: typeof parsed.cash === 'number' && Number.isFinite(parsed.cash) ? parsed.cash : fallback.cash,
      totalEarned:
        typeof parsed.totalEarned === 'number' && Number.isFinite(parsed.totalEarned)
          ? parsed.totalEarned
          : fallback.totalEarned,
      halfCoresStored:
        typeof parsed.halfCoresStored === 'number' && Number.isFinite(parsed.halfCoresStored)
          ? Math.max(0, Math.floor(parsed.halfCoresStored))
          : 0,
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
          : 0,
      pulverizedCount:
        typeof parsed.pulverizedCount === 'number' && Number.isFinite(parsed.pulverizedCount)
          ? Math.max(0, Math.floor(parsed.pulverizedCount))
          : 0,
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
