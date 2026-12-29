import { createInitialContracts } from './economy';
import type {
  AssayReport,
  ExpandableBayId,
  ExplorationOutcome,
  ExplorationSectorId,
  ExplorationState,
  GameState,
  MineType,
  StageId,
} from './types';

export const SAVE_KEY = 'geomuhandis_save_v1';
export const BOOST_DURATION_SECONDS = 8;
export const BASE_CRATE_PAYOUT = 45;
export const BASE_POUCH_PAYOUT = 65;
export const BASE_ASSAY_PAYOUT = 120;
export const BASE_CORE_BOX_PAYOUT = 35;
export const INITIAL_RAW_CORE_QUEUE = 6;
export const INITIAL_DRIED_QUEUE = 5;
export const INITIAL_LAB_QUEUE = 3;
export const ARBITRATION_COOLDOWN_SECONDS = 20;

export const MAX_VISIBLE_RIGS = 4;
export const MAX_RIG_SLOTS = 4;
export const MAX_VISIBLE_TRUCKS = 6;
export const MAX_VISIBLE_WORKERS = 6;
export const MAX_SAW_SLOTS = 4;
export const MAX_CRUSHER_SLOTS = 4;
export const MAX_PULVERIZER_SLOTS = 4;
export const MAX_RACK_SLOTS = 6;
export const MAX_GEOLOGISTS = 5;
export const MAX_FURNACE_SLOTS = 3;
export const MAX_ANALYZER_SLOTS = 3;

export const UPGRADE_BASE_COST = {
  saw: 300,
  sawSlot: 1600,
  oven: 360,
  workers: 250,
  crusher: 420,
  crusherSlot: 2400,
  pulverizer: 520,
  pulverizerSlot: 2800,
  maydalashWorkers: 320,
  shelf: 380,
  rackSlot: 1400,
  omborWorkers: 300,
  geologist: 520,
  geologistLevel: 480,
  furnace: 460,
  furnaceSlot: 5500,
  furnaceWorkers: 340,
  qaqc: 480,
  analyzer: 580,
  analyzerSlot: 6500,
  labWorkers: 360,
  rig: 450,
  rigSlot: 1800,
  marking: 340,
  konWorkers: 280,
  truck: 500,
} as const;

export interface MineConfig {
  id: MineType;
  label: string;
  oreLabel: string;
  payoutMult: number;
  hardness: number;
  directBuyCost: number;
  accentHex: string;
}

export const MINE_CONFIGS: Record<MineType, MineConfig> = {
  oltin: {
    id: 'oltin',
    label: 'Oltin',
    oreLabel: 'Au kvars tomiri',
    payoutMult: 1.0,
    hardness: 1.0,
    directBuyCost: 0,
    accentHex: '#f5b82e',
  },
  mis: {
    id: 'mis',
    label: 'Mis',
    oreLabel: 'Cu porfir rudasi',
    payoutMult: 2.15,
    hardness: 1.2,
    directBuyCost: 25000,
    accentHex: '#ea7b3c',
  },
  temir: {
    id: 'temir',
    label: 'Temir',
    oreLabel: 'Fe magnetit qatlami',
    payoutMult: 4.2,
    hardness: 1.4,
    directBuyCost: 110000,
    accentHex: '#7da6c7',
  },
};

export interface ExplorationSectorConfig {
  id: ExplorationSectorId;
  name: string;
  subtitle: string;
  surveyCost: number;
  durationSeconds: number;
  discoveryChance: number;
  preferredTarget: MineType | 'rich_gold';
}

export const EXPLORATION_SECTORS: ExplorationSectorConfig[] = [
  {
    id: 'shimol',
    name: 'Shimoliy Qoya',
    subtitle: 'Mis porfiri qidiruvi (×2.15 ruda)',
    surveyCost: 9000,
    durationSeconds: 12,
    discoveryChance: 0.9,
    preferredTarget: 'mis',
  },
  {
    id: 'tog',
    name: 'Qizil Tog‘ tizmasi',
    subtitle: 'Temir magnetit qatlami (×4.20 ruda)',
    surveyCost: 35000,
    durationSeconds: 15,
    discoveryChance: 0.9,
    preferredTarget: 'temir',
  },
  {
    id: 'vodi',
    name: 'Oltin Vodiy',
    subtitle: 'Boy oltin tomiri (+25% daromad)',
    surveyCost: 16000,
    durationSeconds: 14,
    discoveryChance: 0.82,
    preferredTarget: 'rich_gold',
  },
];

export function createInitialExplorationState(): ExplorationState {
  return {
    status: 'idle',
    sectorId: null,
    remainingSeconds: 0,
    durationSeconds: 0,
    outcome: 'none',
    licenseCost: 0,
    targetMine: null,
    completedCount: 0,
  };
}

export function getGeologistXpThreshold(level: number): number {
  return Math.round(120 * Math.pow(Math.max(1, Math.floor(level)), 1.55));
}

export function awardGeologistXp(
  currentXp: number,
  currentLevel: number,
  baseGain: number,
  geologistCount = 1,
  geologRoomUnlocked = false
): { geologistXp: number; geologistLevel: number; leveledUp: boolean; appliedXp: number } {
  const roomMult = geologRoomUnlocked ? 1 + Math.max(1, geologistCount) * 0.15 : 1.0;
  const appliedXp = Math.max(1, Math.round(baseGain * roomMult));
  let xp = Math.max(0, currentXp) + appliedXp;
  let lvl = Math.max(1, currentLevel);
  let leveledUp = false;

  while (xp >= getGeologistXpThreshold(lvl)) {
    xp -= getGeologistXpThreshold(lvl);
    lvl += 1;
    leveledUp = true;
  }

  return { geologistXp: xp, geologistLevel: lvl, leveledUp, appliedXp };
}

export function getShelfCapacity(level: number, rackSlots = 2): number {
  return 16 + (Math.max(1, level) - 1) * 8 + Math.max(0, rackSlots - 2) * 14;
}

export function isOmborFull(state: Pick<GameState, 'coresStored' | 'omborCapacity'>): boolean {
  return state.coresStored >= state.omborCapacity;
}

export function createInitialState(): GameState {
  const initCapacity = getShelfCapacity(1, 2);
  return {
    version: 10,
    companyName: 'GeoMuhandis',
    storyNote:
      'Bankrot bo‘lgan geologik partiya qo‘lingizda. $2,500 boshlang‘ich sarmoya bilan 9 bosqichli majmuani tiklang.',
    activeStage: 'majmua',
    cash: 2500,
    totalEarned: 0,
    rawCoreQueue: INITIAL_RAW_CORE_QUEUE,
    halfCoresStored: 4,
    coresStored: 4,
    omborCapacity: initCapacity,
    driedCount: 0,
    driedQueue: INITIAL_DRIED_QUEUE,
    duplicateCount: 3,
    pulverizedCount: 0,
    labQueue: INITIAL_LAB_QUEUE,
    analyzedCount: 0,
    reputation: 5,
    shelfLevel: 1,
    qaqcLevel: 1,
    analyzerLevel: 1,
    furnaceLevel: 1,
    geologistCount: 1,
    geologistXp: 0,
    geologistLevel: 1,
    rigCount: 1,
    rigLevel: 1,
    rigSlots: 1,
    mineRigSlots: {
      oltin: 1,
      mis: 1,
      temir: 1,
    },
    mineRigLevels: {
      oltin: 1,
      mis: 1,
      temir: 1,
    },
    markingLevel: 1,
    truckCount: 1,
    mechanicCount: 0,
    sawSlots: 1,
    crusherSlots: 1,
    pulverizerSlots: 1,
    rackSlots: 2,
    furnaceSlots: 1,
    analyzerSlots: 1,
    pendingLogistics: 4,
    activeMine: 'oltin',
    unlockedMines: ['oltin'],
    discoveredMines: { mis: false, temir: false },
    unlockedBays: [],
    richGoldBonus: 0,
    explorationState: createInitialExplorationState(),
    arbitrationPending: true,
    arbitrationCooldown: 0,
    arbitrationCompletedCount: 0,
    totalCoresProcessed: 0,
    totalSamplesAnalyzed: 0,
    totalArbitrajPassed: 0,
    breakdownsSeen: 0,
    rawCoresDelivered: 0,
    upgrades: {
      saw: 1,
      oven: 1,
      workers: 2,
      crusher: 1,
      pulverizer: 1,
      maydalashWorkers: 2,
      omborWorkers: 2,
      furnaceWorkers: 2,
      labWorkers: 2,
      konWorkers: 2,
    },
    boostRemaining: 0,
    bonusRewardRemaining: 0,
    boostCooldown: 0,
    shiftDay: 1,
    shiftElapsed: 0,
    shiftRevenue: 0,
    shiftVariableCosts: 0,
    lastShiftSummary: null,
    contracts: createInitialContracts(),
    contractsCompleted: 0,
    isBankrupt: false,
    muted: false,
    audioVolume: 0.8,
    language: 'uz',
    tutorialCompleted: false,
    credit: {
      debt: 0,
      interestRate: 0.08,
      daysUntilDue: 30,
      isAtRisk: false,
      warningShifts: 0,
    },
    rockHardness: 1.0,
    savedAt: Date.now(),
  };
}

/**
 * Tiered exponential upgrade cost curve:
 * - Lv.1–4: 1.50x per level
 * - Lv.5–9: 1.85x per level
 * - Lv.10+: 2.20x per level
 */
export function getTieredUpgradeCost(baseCost: number, currentLevel: number): number {
  const lvl = Math.max(1, Math.floor(currentLevel));
  let cost = baseCost;
  for (let step = 1; step < lvl; step++) {
    const mult = step <= 3 ? 1.5 : step <= 8 ? 1.85 : 2.2;
    cost *= mult;
  }
  return Math.round(cost / 10) * 10;
}

export function getSawUpgradeCost(level: number): number {
  return getTieredUpgradeCost(UPGRADE_BASE_COST.saw, level);
}

export function getSawSlotCost(sawSlots: number): number {
  const costs = [1600, 4800, 14000];
  const idx = Math.max(0, Math.min(costs.length - 1, sawSlots - 1));
  return costs[idx];
}

export function getOvenUpgradeCost(level: number): number {
  return getTieredUpgradeCost(UPGRADE_BASE_COST.oven, level);
}

export function getWorkerUpgradeCost(count: number): number {
  const extra = Math.max(1, count - 1);
  return getTieredUpgradeCost(UPGRADE_BASE_COST.workers, extra);
}

export function getCrusherUpgradeCost(level: number): number {
  return getTieredUpgradeCost(UPGRADE_BASE_COST.crusher, level);
}

export function getCrusherSlotCost(crusherSlots: number): number {
  const costs = [2400, 7500, 22000];
  const idx = Math.max(0, Math.min(costs.length - 1, crusherSlots - 1));
  return costs[idx];
}

export function getPulverizerUpgradeCost(level: number): number {
  return getTieredUpgradeCost(UPGRADE_BASE_COST.pulverizer, level);
}

export function getPulverizerSlotCost(pulverizerSlots: number): number {
  const costs = [2800, 8800, 26000];
  const idx = Math.max(0, Math.min(costs.length - 1, pulverizerSlots - 1));
  return costs[idx];
}

export function getMaydalashWorkerUpgradeCost(count: number): number {
  const extra = Math.max(1, count - 1);
  return getTieredUpgradeCost(UPGRADE_BASE_COST.maydalashWorkers, extra);
}

export function getShelfUpgradeCost(level: number): number {
  return getTieredUpgradeCost(UPGRADE_BASE_COST.shelf, level);
}

export function getRackSlotCost(rackSlots: number): number {
  // Next slot to buy is rackSlots + 1 (2..6)
  const targetSlot = Math.max(2, Math.min(MAX_RACK_SLOTS, rackSlots + 1));
  const table: Record<number, number> = {
    2: 650,
    3: 1400,
    4: 3800,
    5: 10500,
    6: 28000,
  };
  return table[targetSlot] ?? 28000;
}

export function getOmborWorkerUpgradeCost(count: number): number {
  const extra = Math.max(1, count - 1);
  return getTieredUpgradeCost(UPGRADE_BASE_COST.omborWorkers, extra);
}

export function getGeologistHireCost(geologistCount: number): number {
  return getTieredUpgradeCost(UPGRADE_BASE_COST.geologist, Math.max(1, geologistCount));
}

export function getGeologistUpgradeCost(level: number): number {
  return getTieredUpgradeCost(UPGRADE_BASE_COST.geologistLevel, Math.max(1, level));
}

export function getFurnaceUpgradeCost(level: number): number {
  return getTieredUpgradeCost(UPGRADE_BASE_COST.furnace, level);
}

export function getFurnaceSlotCost(furnaceSlots: number): number {
  const costs = [5500, 24000];
  const idx = Math.max(0, Math.min(costs.length - 1, furnaceSlots - 1));
  return costs[idx];
}

export function getFurnaceWorkerUpgradeCost(count: number): number {
  const extra = Math.max(1, count - 1);
  return getTieredUpgradeCost(UPGRADE_BASE_COST.furnaceWorkers, extra);
}

export function getQaqcUpgradeCost(level: number): number {
  return getTieredUpgradeCost(UPGRADE_BASE_COST.qaqc, level);
}

export function getAnalyzerUpgradeCost(level: number): number {
  return getTieredUpgradeCost(UPGRADE_BASE_COST.analyzer, level);
}

export function getAnalyzerSlotCost(analyzerSlots: number): number {
  const costs = [6500, 28000];
  const idx = Math.max(0, Math.min(costs.length - 1, analyzerSlots - 1));
  return costs[idx];
}

export function getLabWorkerUpgradeCost(count: number): number {
  const extra = Math.max(1, count - 1);
  return getTieredUpgradeCost(UPGRADE_BASE_COST.labWorkers, extra);
}

export function getRigUpgradeCost(rigCount: number): number {
  return getTieredUpgradeCost(UPGRADE_BASE_COST.rig, Math.max(1, rigCount));
}

export function getRigLevelUpgradeCost(rigLevel: number): number {
  return getTieredUpgradeCost(UPGRADE_BASE_COST.rig, Math.max(1, rigLevel));
}

export function getRigSlotCost(rigSlots: number): number {
  const costs = [1800, 5500, 16500];
  const idx = Math.max(0, Math.min(costs.length - 1, rigSlots - 1));
  return costs[idx];
}

export function getMarkingUpgradeCost(level: number): number {
  return getTieredUpgradeCost(UPGRADE_BASE_COST.marking, level);
}

export function getKonWorkerUpgradeCost(count: number): number {
  const extra = Math.max(1, count - 1);
  return getTieredUpgradeCost(UPGRADE_BASE_COST.konWorkers, extra);
}

export function getTruckUpgradeCost(truckCount: number): number {
  return getTieredUpgradeCost(UPGRADE_BASE_COST.truck, Math.max(1, truckCount));
}

export function getMinePayoutMultiplier(activeMine: MineType, richGoldBonus: number): number {
  const base = MINE_CONFIGS[activeMine]?.payoutMult ?? 1.0;
  return base + richGoldBonus;
}

export function getCoreBoxPayout(markingLevel: number, activeMine: MineType, richGoldBonus: number): number {
  const raw = BASE_CORE_BOX_PAYOUT * (1 + (Math.max(1, markingLevel) - 1) * 0.22);
  return Math.round(raw * getMinePayoutMultiplier(activeMine, richGoldBonus));
}

export function getCratePayout(
  ovenLevel: number,
  sawLevel: number,
  activeMine: MineType = 'oltin',
  richGoldBonus = 0
): number {
  const scale = 1 + (Math.max(1, ovenLevel) - 1) * 0.14 + (Math.max(1, sawLevel) - 1) * 0.1;
  return Math.round(BASE_CRATE_PAYOUT * scale * getMinePayoutMultiplier(activeMine, richGoldBonus));
}

export function getPouchPayout(
  pulverizerLevel: number,
  crusherLevel: number,
  activeMine: MineType = 'oltin',
  richGoldBonus = 0
): number {
  const scale = 1 + (Math.max(1, pulverizerLevel) - 1) * 0.15 + (Math.max(1, crusherLevel) - 1) * 0.1;
  return Math.round(BASE_POUCH_PAYOUT * scale * getMinePayoutMultiplier(activeMine, richGoldBonus));
}

export function getAssayPayout(
  analyzerLevel: number,
  qaqcLevel: number,
  activeMine: MineType = 'oltin',
  richGoldBonus = 0,
  furnaceLevel = 1
): number {
  const scale =
    1 +
    (Math.max(1, analyzerLevel) - 1) * 0.14 +
    (Math.max(1, furnaceLevel) - 1) * 0.08 +
    (Math.max(1, qaqcLevel) - 1) * 0.06;
  return Math.round(BASE_ASSAY_PAYOUT * scale * getMinePayoutMultiplier(activeMine, richGoldBonus));
}

export function getGeologistAccuracyBonus(geologistCount: number, geologistLevel: number): number {
  return Number((Math.max(0, geologistCount - 1) * 1.3 + Math.max(0, geologistLevel - 1) * 0.85).toFixed(2));
}

export function getErrorPenaltyReductionPct(geologistCount: number, geologistLevel: number): number {
  return Math.min(85, Math.max(0, geologistCount) * 14 + Math.max(0, geologistLevel - 1) * 8);
}

export function getExpectedQaqcAccuracy(
  qaqcLevel: number,
  geologistCount = 1,
  geologistLevel = 1,
  geologRoomUnlocked = false
): number {
  const qLvl = Math.max(1, qaqcLevel);
  const baseFromQaqc = 72.0 + Math.min(4, qLvl - 1) * 4.5 + Math.max(0, qLvl - 5) * 1.8;
  const geoBonus = geologRoomUnlocked
    ? 4.0 + getGeologistAccuracyBonus(geologistCount, geologistLevel)
    : Math.max(0, geologistLevel - 1) * 0.6;
  return Math.min(99.9, Number((baseFromQaqc + geoBonus).toFixed(1)));
}

export function getCurrentQaqcAccuracy(state: GameState): number {
  return getExpectedQaqcAccuracy(
    state.qaqcLevel,
    state.geologistCount,
    state.geologistLevel,
    state.unlockedBays.includes('geologlar_xonasi')
  );
}

export function getQaqcAccuracy(
  qaqcLevel: number,
  geologistCount = 1,
  geologistLevel = 1,
  geologRoomUnlocked = false
): number {
  const expected = getExpectedQaqcAccuracy(qaqcLevel, geologistCount, geologistLevel, geologRoomUnlocked);
  return Math.min(99.9, Number((expected - 0.5 + Math.random() * 1.1).toFixed(1)));
}

export function generateAssayReport(
  id: number,
  analyzerLevel: number,
  qaqcLevel: number,
  activeMine: MineType = 'oltin',
  richGoldBonus = 0,
  variableCost = 14,
  bonusMult = 1.0,
  geologistCount = 1,
  geologistLevel = 1,
  furnaceLevel = 1,
  minRequiredAccuracy = 72.0,
  geologRoomUnlocked = false
): AssayReport {
  const mult = getMinePayoutMultiplier(activeMine, richGoldBonus);
  const auVal = ((1.6 + Math.random() * 4.2 + (analyzerLevel - 1) * 0.25) * (activeMine === 'oltin' ? mult : 0.7)).toFixed(2);
  const cuVal = ((0.65 + Math.random() * 1.95) * (activeMine === 'mis' ? 2.1 : 1.0)).toFixed(2);
  const feVal = ((14.2 + Math.random() * 24.5) * (activeMine === 'temir' ? 1.55 : 1.0)).toFixed(1);
  const accuracyPct = getQaqcAccuracy(qaqcLevel, geologistCount, geologistLevel, geologRoomUnlocked);
  const grossPayout = Math.round(
    getAssayPayout(analyzerLevel, qaqcLevel, activeMine, richGoldBonus, furnaceLevel) * bonusMult
  );
  let errorPenalty = 0;
  if (accuracyPct < minRequiredAccuracy) {
    const shortfall = minRequiredAccuracy - accuracyPct;
    const rawPenalty = Math.round(grossPayout * Math.min(0.32, 0.08 + shortfall * 0.04));
    const reduction = geologRoomUnlocked
      ? getErrorPenaltyReductionPct(geologistCount, geologistLevel) / 100
      : 0.1;
    errorPenalty = Math.max(0, Math.round(rawPenalty * (1 - reduction)));
  }
  const payout = Math.max(Math.round(grossPayout * 0.55), grossPayout - errorPenalty);
  return {
    id,
    auGpt: auVal,
    cuPct: cuVal,
    fePct: feVal,
    accuracyPct,
    payout,
    variableCost,
    errorPenalty,
  };
}

export function resolveExplorationSurvey(
  sectorId: ExplorationSectorId,
  unlockedMines: MineType[],
  discoveredMines?: { mis: boolean; temir: boolean }
): { outcome: ExplorationOutcome; targetMine: MineType | null; licenseCost: number } {
  const sector = EXPLORATION_SECTORS.find((s) => s.id === sectorId) ?? EXPLORATION_SECTORS[0];
  const roll = Math.random();
  if (roll > sector.discoveryChance) {
    return { outcome: 'dry', targetMine: null, licenseCost: 0 };
  }

  const misDone = unlockedMines.includes('mis') || Boolean(discoveredMines?.mis);
  const temirDone = unlockedMines.includes('temir') || Boolean(discoveredMines?.temir);

  if (sector.preferredTarget === 'mis' && !misDone) {
    return { outcome: 'mis', targetMine: 'mis', licenseCost: MINE_CONFIGS.mis.directBuyCost };
  }
  if (sector.preferredTarget === 'temir' && !temirDone) {
    return { outcome: 'temir', targetMine: 'temir', licenseCost: MINE_CONFIGS.temir.directBuyCost };
  }
  return { outcome: 'rich_gold', targetMine: 'oltin', licenseCost: 18000 };
}

export function getArbitrationReward(
  shelfLevel: number,
  reputation: number,
  archiveTotal: number
): { payout: number; repGain: number } {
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

    const validStage: StageId = parsed.activeStage === 'kon' ? 'kon' : 'majmua';

    const validBayIds: ExpandableBayId[] = [
      'kesish_2',
      'maydalash_2',
      'ombor_ext',
      'lab_2',
      'tamir_ustaxonasi',
      'geologlar_xonasi',
      'razvedka_ofisi',
    ];
    const parsedBays: ExpandableBayId[] = Array.isArray(parsed.unlockedBays)
      ? parsed.unlockedBays.filter((b): b is ExpandableBayId => validBayIds.includes(b as ExpandableBayId))
      : [];

    // Safe migration: if an older pre-v10 save already invested in Geologlar room, keep it unlocked
    const isLegacySave = typeof parsed.version !== 'number' || parsed.version < 10;
    const legacyUsedGeologRoom =
      isLegacySave &&
      ((typeof parsed.geologistCount === 'number' && parsed.geologistCount > 1) ||
        (typeof parsed.geologistLevel === 'number' && parsed.geologistLevel > 1));
    const unlockedBays: ExpandableBayId[] =
      legacyUsedGeologRoom && !parsedBays.includes('geologlar_xonasi')
        ? [...parsedBays, 'geologlar_xonasi']
        : parsedBays;

    const rawUnlocked = Array.isArray(parsed.unlockedMines)
      ? parsed.unlockedMines.filter(
          (m): m is MineType => m === 'oltin' || m === 'mis' || m === 'temir'
        )
      : fallback.unlockedMines;
    const unlockedMines: MineType[] = rawUnlocked.includes('oltin')
      ? rawUnlocked
      : ['oltin', ...rawUnlocked];

    const activeMine: MineType =
      parsed.activeMine && unlockedMines.includes(parsed.activeMine)
        ? parsed.activeMine
        : 'oltin';

    const expFallback = createInitialExplorationState();
    const parsedExp = parsed.explorationState;
    const explorationState: ExplorationState =
      parsedExp && typeof parsedExp === 'object'
        ? {
            ...expFallback,
            ...parsedExp,
            remainingSeconds:
              typeof parsedExp.remainingSeconds === 'number' && Number.isFinite(parsedExp.remainingSeconds)
                ? Math.max(0, parsedExp.remainingSeconds)
                : 0,
            durationSeconds:
              typeof parsedExp.durationSeconds === 'number' && Number.isFinite(parsedExp.durationSeconds)
                ? Math.max(0, parsedExp.durationSeconds)
                : 0,
            licenseCost:
              typeof parsedExp.licenseCost === 'number' && Number.isFinite(parsedExp.licenseCost)
                ? Math.max(0, Math.floor(parsedExp.licenseCost))
                : 0,
            completedCount:
              typeof parsedExp.completedCount === 'number' && Number.isFinite(parsedExp.completedCount)
                ? Math.max(0, Math.floor(parsedExp.completedCount))
                : 0,
          }
        : expFallback;

    const migratedSawSlots =
      typeof parsed.sawSlots === 'number' && Number.isFinite(parsed.sawSlots)
        ? Math.max(1, Math.min(MAX_SAW_SLOTS, Math.floor(parsed.sawSlots)))
        : unlockedBays.includes('kesish_2')
          ? 2
          : fallback.sawSlots;

    const migratedCrusherSlots =
      typeof parsed.crusherSlots === 'number' && Number.isFinite(parsed.crusherSlots)
        ? Math.max(1, Math.min(MAX_CRUSHER_SLOTS, Math.floor(parsed.crusherSlots)))
        : unlockedBays.includes('maydalash_2')
          ? 2
          : fallback.crusherSlots;

    const migratedPulverizerSlots =
      typeof parsed.pulverizerSlots === 'number' && Number.isFinite(parsed.pulverizerSlots)
        ? Math.max(1, Math.min(MAX_PULVERIZER_SLOTS, Math.floor(parsed.pulverizerSlots)))
        : unlockedBays.includes('maydalash_2')
          ? 2
          : fallback.pulverizerSlots;

    const migratedRackSlots =
      typeof parsed.rackSlots === 'number' && Number.isFinite(parsed.rackSlots)
        ? Math.max(2, Math.min(MAX_RACK_SLOTS, Math.floor(parsed.rackSlots)))
        : unlockedBays.includes('ombor_ext')
          ? 4
          : fallback.rackSlots;

    const migratedFurnaceSlots =
      typeof parsed.furnaceSlots === 'number' && Number.isFinite(parsed.furnaceSlots)
        ? Math.max(1, Math.min(MAX_FURNACE_SLOTS, Math.floor(parsed.furnaceSlots)))
        : unlockedBays.includes('lab_2')
          ? 2
          : fallback.furnaceSlots;

    const migratedAnalyzerSlots =
      typeof parsed.analyzerSlots === 'number' && Number.isFinite(parsed.analyzerSlots)
        ? Math.max(1, Math.min(MAX_ANALYZER_SLOTS, Math.floor(parsed.analyzerSlots)))
        : unlockedBays.includes('lab_2')
          ? 2
          : fallback.analyzerSlots;

    const migratedShelfLevel =
      typeof parsed.shelfLevel === 'number' && Number.isFinite(parsed.shelfLevel)
        ? Math.max(1, Math.floor(parsed.shelfLevel))
        : fallback.shelfLevel;

    const migratedOmborCapacity = getShelfCapacity(migratedShelfLevel, migratedRackSlots);
    const migratedHalfCores =
      typeof parsed.halfCoresStored === 'number' && Number.isFinite(parsed.halfCoresStored)
        ? Math.max(0, Math.floor(parsed.halfCoresStored))
        : fallback.halfCoresStored;
    const migratedCoresStored =
      typeof parsed.coresStored === 'number' && Number.isFinite(parsed.coresStored)
        ? Math.max(0, Math.min(migratedOmborCapacity, Math.floor(parsed.coresStored)))
        : Math.min(migratedOmborCapacity, Math.max(0, Math.floor(migratedHalfCores)));

    const rawRigCount =
      typeof parsed.rigCount === 'number' && Number.isFinite(parsed.rigCount)
        ? Math.max(1, Math.floor(parsed.rigCount))
        : fallback.rigCount;

    const clampRigSlot = (v: unknown, def: number): number =>
      typeof v === 'number' && Number.isFinite(v)
        ? Math.max(1, Math.min(MAX_RIG_SLOTS, Math.floor(v)))
        : def;

    const clampRigLvl = (v: unknown, def: number): number =>
      typeof v === 'number' && Number.isFinite(v) ? Math.max(1, Math.floor(v)) : def;

    const legacyActiveSlots =
      typeof parsed.rigSlots === 'number' && Number.isFinite(parsed.rigSlots)
        ? Math.max(1, Math.min(MAX_RIG_SLOTS, Math.floor(parsed.rigSlots)))
        : Math.max(1, Math.min(MAX_RIG_SLOTS, rawRigCount));

    const parsedMineSlots =
      parsed.mineRigSlots && typeof parsed.mineRigSlots === 'object'
        ? parsed.mineRigSlots
        : undefined;

    const migratedMineRigSlots: Record<MineType, number> = {
      oltin: clampRigSlot(parsedMineSlots?.oltin, activeMine === 'oltin' ? legacyActiveSlots : Math.min(MAX_RIG_SLOTS, rawRigCount)),
      mis: clampRigSlot(parsedMineSlots?.mis, activeMine === 'mis' ? legacyActiveSlots : 1),
      temir: clampRigSlot(parsedMineSlots?.temir, activeMine === 'temir' ? legacyActiveSlots : 1),
    };

    const migratedRigSlots = migratedMineRigSlots[activeMine];

    const legacyRigLevel =
      typeof parsed.rigLevel === 'number' && Number.isFinite(parsed.rigLevel)
        ? Math.max(1, Math.floor(parsed.rigLevel))
        : Math.max(1, rawRigCount > MAX_RIG_SLOTS ? 1 + (rawRigCount - MAX_RIG_SLOTS) : 1);

    const parsedMineLevels =
      parsed.mineRigLevels && typeof parsed.mineRigLevels === 'object'
        ? parsed.mineRigLevels
        : undefined;

    const migratedMineRigLevels: Record<MineType, number> = {
      oltin: clampRigLvl(parsedMineLevels?.oltin, legacyRigLevel),
      mis: clampRigLvl(parsedMineLevels?.mis, unlockedMines.includes('mis') ? legacyRigLevel : 1),
      temir: clampRigLvl(parsedMineLevels?.temir, unlockedMines.includes('temir') ? legacyRigLevel : 1),
    };

    const migratedRigLevel = migratedMineRigLevels[activeMine];

    const migratedRigCount = Math.max(
      rawRigCount,
      migratedMineRigSlots.oltin +
        (unlockedMines.includes('mis') ? migratedMineRigSlots.mis : 0) +
        (unlockedMines.includes('temir') ? migratedMineRigSlots.temir : 0)
    );

    const migratedDriedCount =
      typeof parsed.driedCount === 'number' && Number.isFinite(parsed.driedCount)
        ? Math.max(0, Math.floor(parsed.driedCount))
        : 0;

    const migratedAnalyzedCount =
      typeof parsed.analyzedCount === 'number' && Number.isFinite(parsed.analyzedCount)
        ? Math.max(0, Math.floor(parsed.analyzedCount))
        : 0;

    const migratedArbitrationCompleted =
      typeof parsed.arbitrationCompletedCount === 'number' && Number.isFinite(parsed.arbitrationCompletedCount)
        ? Math.max(0, Math.floor(parsed.arbitrationCompletedCount))
        : 0;

    const migratedDiscoveredMines = {
      mis:
        unlockedMines.includes('mis') ||
        Boolean(parsed.discoveredMines?.mis) ||
        (explorationState.status === 'discovered' && explorationState.outcome === 'mis'),
      temir:
        unlockedMines.includes('temir') ||
        Boolean(parsed.discoveredMines?.temir) ||
        (explorationState.status === 'discovered' && explorationState.outcome === 'temir'),
    };

    return {
      ...fallback,
      ...parsed,
      version: 10,
      activeStage: validStage,
      cash: typeof parsed.cash === 'number' && Number.isFinite(parsed.cash) ? parsed.cash : fallback.cash,
      totalEarned:
        typeof parsed.totalEarned === 'number' && Number.isFinite(parsed.totalEarned)
          ? parsed.totalEarned
          : fallback.totalEarned,
      rawCoreQueue:
        typeof parsed.rawCoreQueue === 'number' && Number.isFinite(parsed.rawCoreQueue)
          ? Math.max(0, Math.floor(parsed.rawCoreQueue))
          : fallback.rawCoreQueue,
      halfCoresStored: migratedHalfCores,
      coresStored: migratedCoresStored,
      omborCapacity: migratedOmborCapacity,
      driedCount: migratedDriedCount,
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
      analyzedCount: migratedAnalyzedCount,
      reputation:
        typeof parsed.reputation === 'number' && Number.isFinite(parsed.reputation)
          ? Math.max(0, Math.floor(parsed.reputation))
          : fallback.reputation,
      shelfLevel: migratedShelfLevel,
      qaqcLevel:
        typeof parsed.qaqcLevel === 'number' && Number.isFinite(parsed.qaqcLevel)
          ? Math.max(1, Math.floor(parsed.qaqcLevel))
          : fallback.qaqcLevel,
      analyzerLevel:
        typeof parsed.analyzerLevel === 'number' && Number.isFinite(parsed.analyzerLevel)
          ? Math.max(1, Math.floor(parsed.analyzerLevel))
          : fallback.analyzerLevel,
      furnaceLevel:
        typeof parsed.furnaceLevel === 'number' && Number.isFinite(parsed.furnaceLevel)
          ? Math.max(1, Math.floor(parsed.furnaceLevel))
          : fallback.furnaceLevel,
      geologistCount:
        typeof parsed.geologistCount === 'number' && Number.isFinite(parsed.geologistCount)
          ? Math.max(1, Math.min(MAX_GEOLOGISTS, Math.floor(parsed.geologistCount)))
          : fallback.geologistCount,
      geologistXp:
        typeof parsed.geologistXp === 'number' && Number.isFinite(parsed.geologistXp)
          ? Math.max(0, Math.floor(parsed.geologistXp))
          : 0,
      geologistLevel:
        typeof parsed.geologistLevel === 'number' && Number.isFinite(parsed.geologistLevel)
          ? Math.max(1, Math.floor(parsed.geologistLevel))
          : fallback.geologistLevel,
      rigCount: migratedRigCount,
      rigLevel: migratedRigLevel,
      rigSlots: migratedRigSlots,
      mineRigSlots: migratedMineRigSlots,
      mineRigLevels: migratedMineRigLevels,
      markingLevel:
        typeof parsed.markingLevel === 'number' && Number.isFinite(parsed.markingLevel)
          ? Math.max(1, Math.floor(parsed.markingLevel))
          : fallback.markingLevel,
      truckCount:
        typeof parsed.truckCount === 'number' && Number.isFinite(parsed.truckCount)
          ? Math.max(1, Math.floor(parsed.truckCount))
          : fallback.truckCount,
      mechanicCount:
        typeof parsed.mechanicCount === 'number' && Number.isFinite(parsed.mechanicCount)
          ? Math.max(0, Math.min(5, Math.floor(parsed.mechanicCount)))
          : fallback.mechanicCount,
      sawSlots: migratedSawSlots,
      crusherSlots: migratedCrusherSlots,
      pulverizerSlots: migratedPulverizerSlots,
      rackSlots: migratedRackSlots,
      furnaceSlots: migratedFurnaceSlots,
      analyzerSlots: migratedAnalyzerSlots,
      pendingLogistics:
        typeof parsed.pendingLogistics === 'number' && Number.isFinite(parsed.pendingLogistics)
          ? Math.max(0, Math.floor(parsed.pendingLogistics))
          : fallback.pendingLogistics,
      activeMine,
      unlockedMines,
      discoveredMines: migratedDiscoveredMines,
      unlockedBays,
      richGoldBonus:
        typeof parsed.richGoldBonus === 'number' && Number.isFinite(parsed.richGoldBonus)
          ? Math.max(0, parsed.richGoldBonus)
          : 0,
      explorationState,
      arbitrationPending:
        typeof parsed.arbitrationPending === 'boolean'
          ? parsed.arbitrationPending
          : fallback.arbitrationPending,
      arbitrationCooldown:
        typeof parsed.arbitrationCooldown === 'number' && Number.isFinite(parsed.arbitrationCooldown)
          ? Math.max(0, parsed.arbitrationCooldown)
          : fallback.arbitrationCooldown,
      arbitrationCompletedCount: migratedArbitrationCompleted,
      totalCoresProcessed:
        typeof parsed.totalCoresProcessed === 'number' && Number.isFinite(parsed.totalCoresProcessed)
          ? Math.max(migratedDriedCount, Math.floor(parsed.totalCoresProcessed))
          : migratedDriedCount,
      totalSamplesAnalyzed:
        typeof parsed.totalSamplesAnalyzed === 'number' && Number.isFinite(parsed.totalSamplesAnalyzed)
          ? Math.max(migratedAnalyzedCount, Math.floor(parsed.totalSamplesAnalyzed))
          : migratedAnalyzedCount,
      totalArbitrajPassed:
        typeof parsed.totalArbitrajPassed === 'number' && Number.isFinite(parsed.totalArbitrajPassed)
          ? Math.max(migratedArbitrationCompleted, Math.floor(parsed.totalArbitrajPassed))
          : migratedArbitrationCompleted,
      breakdownsSeen:
        typeof parsed.breakdownsSeen === 'number' && Number.isFinite(parsed.breakdownsSeen)
          ? Math.max(0, Math.floor(parsed.breakdownsSeen))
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
        omborWorkers: Math.min(
          MAX_VISIBLE_WORKERS,
          Math.max(2, Math.floor(parsed.upgrades?.omborWorkers ?? fallback.upgrades.omborWorkers))
        ),
        furnaceWorkers: Math.min(
          MAX_VISIBLE_WORKERS,
          Math.max(2, Math.floor(parsed.upgrades?.furnaceWorkers ?? fallback.upgrades.furnaceWorkers))
        ),
        labWorkers: Math.min(
          MAX_VISIBLE_WORKERS,
          Math.max(2, Math.floor(parsed.upgrades?.labWorkers ?? fallback.upgrades.labWorkers))
        ),
        konWorkers: Math.min(
          MAX_VISIBLE_WORKERS,
          Math.max(2, Math.floor(parsed.upgrades?.konWorkers ?? fallback.upgrades.konWorkers))
        ),
      },
      boostRemaining: 0,
      bonusRewardRemaining: 0,
      boostCooldown: 0,
      shiftDay:
        typeof parsed.shiftDay === 'number' && Number.isFinite(parsed.shiftDay)
          ? Math.max(1, Math.floor(parsed.shiftDay))
          : fallback.shiftDay,
      shiftElapsed:
        typeof parsed.shiftElapsed === 'number' && Number.isFinite(parsed.shiftElapsed)
          ? Math.max(0, Math.min(59, parsed.shiftElapsed))
          : 0,
      shiftRevenue:
        typeof parsed.shiftRevenue === 'number' && Number.isFinite(parsed.shiftRevenue)
          ? Math.max(0, parsed.shiftRevenue)
          : 0,
      shiftVariableCosts:
        typeof parsed.shiftVariableCosts === 'number' && Number.isFinite(parsed.shiftVariableCosts)
          ? Math.max(0, parsed.shiftVariableCosts)
          : 0,
      lastShiftSummary: parsed.lastShiftSummary ?? null,
      contracts:
        Array.isArray(parsed.contracts) && parsed.contracts.length > 0
          ? parsed.contracts
          : fallback.contracts,
      contractsCompleted:
        typeof parsed.contractsCompleted === 'number' && Number.isFinite(parsed.contractsCompleted)
          ? Math.max(0, Math.floor(parsed.contractsCompleted))
          : 0,
      isBankrupt: Boolean(parsed.isBankrupt),
      muted: Boolean(parsed.muted),
      audioVolume:
        typeof parsed.audioVolume === 'number' ? Math.min(1, Math.max(0, parsed.audioVolume)) : 0.8,
      language: parsed.language === 'ru' || parsed.language === 'en' ? parsed.language : 'uz',
      tutorialCompleted:
        typeof parsed.tutorialCompleted === 'boolean'
          ? parsed.tutorialCompleted
          : (typeof parsed.shiftDay === 'number' && Number.isFinite(parsed.shiftDay) && parsed.shiftDay > 2) ||
            (typeof parsed.totalEarned === 'number' && Number.isFinite(parsed.totalEarned) && parsed.totalEarned >= 500),
      credit: {
        ...fallback.credit,
        ...(parsed.credit ?? {}),
        warningShifts:
          typeof parsed.credit?.warningShifts === 'number' && Number.isFinite(parsed.credit.warningShifts)
            ? Math.max(0, Math.floor(parsed.credit.warningShifts))
            : 0,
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

export function hasSavedProgress(): boolean {
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as Partial<GameState>;
    return Boolean(
      parsed &&
        typeof parsed === 'object' &&
        ((parsed.totalEarned ?? 0) > 0 || (parsed.shiftDay ?? 1) > 1 || (parsed.driedCount ?? 0) > 0)
    );
  } catch {
    return false;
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

export function resetGameState(
  keep?: Pick<GameState, 'muted' | 'audioVolume' | 'language'>
): GameState {
  const fresh = { ...createInitialState(), ...(keep ?? {}) };
  saveGameState(fresh);
  return fresh;
}
