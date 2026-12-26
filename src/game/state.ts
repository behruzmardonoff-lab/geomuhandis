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
export const MAX_CRUSHER_SLOTS = 3;
export const MAX_PULVERIZER_SLOTS = 3;
export const MAX_RACK_SLOTS = 6;
export const MAX_GEOLOGISTS = 5;
export const MAX_FURNACE_SLOTS = 3;
export const MAX_ANALYZER_SLOTS = 3;

export const UPGRADE_BASE_COST = {
  saw: 180,
  sawSlot: 310,
  oven: 220,
  workers: 150,
  crusher: 250,
  crusherSlot: 410,
  pulverizer: 310,
  pulverizerSlot: 470,
  maydalashWorkers: 190,
  shelf: 230,
  rackSlot: 280,
  omborWorkers: 180,
  geologist: 230,
  geologistLevel: 260,
  furnace: 280,
  furnaceSlot: 430,
  furnaceWorkers: 200,
  qaqc: 290,
  analyzer: 350,
  analyzerSlot: 500,
  labWorkers: 220,
  rig: 270,
  rigSlot: 310,
  marking: 200,
  konWorkers: 170,
  truck: 300,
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
    payoutMult: 1.35,
    hardness: 1.15,
    directBuyCost: 1400,
    accentHex: '#ea7b3c',
  },
  temir: {
    id: 'temir',
    label: 'Temir',
    oreLabel: 'Fe magnetit qatlami',
    payoutMult: 1.75,
    hardness: 1.3,
    directBuyCost: 2400,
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
    subtitle: 'Mis porfiri ehtimoli yuqori',
    surveyCost: 350,
    durationSeconds: 10,
    discoveryChance: 0.78,
    preferredTarget: 'mis',
  },
  {
    id: 'tog',
    name: 'Qizil Tog‘ tizmasi',
    subtitle: 'Temir magnetit qatlami',
    surveyCost: 520,
    durationSeconds: 12,
    discoveryChance: 0.74,
    preferredTarget: 'temir',
  },
  {
    id: 'vodi',
    name: 'Oltin Vodiy',
    subtitle: 'Boy oltin tomiri (+25% daromad)',
    surveyCost: 680,
    durationSeconds: 14,
    discoveryChance: 0.72,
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

export function createInitialState(): GameState {
  return {
    version: 9,
    companyName: 'GeoMuhandis',
    storyNote:
      'Bankrot bo‘lgan geologik partiya qo‘lingizda. $2,500 boshlang‘ich sarmoya bilan 9 bosqichli majmuani tiklang.',
    activeStage: 'majmua',
    cash: 2500,
    totalEarned: 0,
    rawCoreQueue: INITIAL_RAW_CORE_QUEUE,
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
    furnaceLevel: 1,
    geologistCount: 1,
    geologistLevel: 1,
    rigCount: 1,
    rigLevel: 1,
    rigSlots: 1,
    mineRigSlots: {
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
    unlockedBays: [],
    richGoldBonus: 0,
    explorationState: createInitialExplorationState(),
    arbitrationPending: true,
    arbitrationCooldown: 0,
    arbitrationCompletedCount: 0,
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

export function getSawUpgradeCost(level: number): number {
  return Math.round(UPGRADE_BASE_COST.saw * Math.pow(1.55, level - 1));
}

export function getSawSlotCost(sawSlots: number): number {
  return Math.round(UPGRADE_BASE_COST.sawSlot * Math.pow(1.75, Math.max(0, sawSlots - 1)));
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

export function getCrusherSlotCost(crusherSlots: number): number {
  return Math.round(UPGRADE_BASE_COST.crusherSlot * Math.pow(1.75, Math.max(0, crusherSlots - 1)));
}

export function getPulverizerUpgradeCost(level: number): number {
  return Math.round(UPGRADE_BASE_COST.pulverizer * Math.pow(1.6, level - 1));
}

export function getPulverizerSlotCost(pulverizerSlots: number): number {
  return Math.round(
    UPGRADE_BASE_COST.pulverizerSlot * Math.pow(1.75, Math.max(0, pulverizerSlots - 1))
  );
}

export function getMaydalashWorkerUpgradeCost(count: number): number {
  const extra = Math.max(0, count - 2);
  return Math.round(UPGRADE_BASE_COST.maydalashWorkers * Math.pow(1.62, extra));
}

export function getShelfUpgradeCost(level: number): number {
  return Math.round(UPGRADE_BASE_COST.shelf * Math.pow(1.56, level - 1));
}

export function getRackSlotCost(rackSlots: number): number {
  return Math.round(UPGRADE_BASE_COST.rackSlot * Math.pow(1.65, Math.max(0, rackSlots - 2)));
}

export function getShelfCapacity(level: number, rackSlots = 2): number {
  return 24 + (level - 1) * 16 + Math.max(0, rackSlots - 2) * 18;
}

export function getOmborWorkerUpgradeCost(count: number): number {
  const extra = Math.max(0, count - 2);
  return Math.round(UPGRADE_BASE_COST.omborWorkers * Math.pow(1.62, extra));
}

export function getGeologistHireCost(geologistCount: number): number {
  return Math.round(UPGRADE_BASE_COST.geologist * Math.pow(1.68, Math.max(0, geologistCount - 1)));
}

export function getGeologistUpgradeCost(level: number): number {
  return Math.round(UPGRADE_BASE_COST.geologistLevel * Math.pow(1.58, Math.max(0, level - 1)));
}

export function getFurnaceUpgradeCost(level: number): number {
  return Math.round(UPGRADE_BASE_COST.furnace * Math.pow(1.58, Math.max(0, level - 1)));
}

export function getFurnaceSlotCost(furnaceSlots: number): number {
  return Math.round(UPGRADE_BASE_COST.furnaceSlot * Math.pow(1.75, Math.max(0, furnaceSlots - 1)));
}

export function getFurnaceWorkerUpgradeCost(count: number): number {
  const extra = Math.max(0, count - 2);
  return Math.round(UPGRADE_BASE_COST.furnaceWorkers * Math.pow(1.62, extra));
}

export function getQaqcUpgradeCost(level: number): number {
  return Math.round(UPGRADE_BASE_COST.qaqc * Math.pow(1.58, level - 1));
}

export function getAnalyzerUpgradeCost(level: number): number {
  return Math.round(UPGRADE_BASE_COST.analyzer * Math.pow(1.62, level - 1));
}

export function getAnalyzerSlotCost(analyzerSlots: number): number {
  return Math.round(UPGRADE_BASE_COST.analyzerSlot * Math.pow(1.75, Math.max(0, analyzerSlots - 1)));
}

export function getLabWorkerUpgradeCost(count: number): number {
  const extra = Math.max(0, count - 2);
  return Math.round(UPGRADE_BASE_COST.labWorkers * Math.pow(1.62, extra));
}

export function getRigUpgradeCost(rigCount: number): number {
  return Math.round(UPGRADE_BASE_COST.rig * Math.pow(1.65, Math.max(0, rigCount - 1)));
}

export function getRigLevelUpgradeCost(rigLevel: number): number {
  return Math.round(UPGRADE_BASE_COST.rig * Math.pow(1.58, Math.max(0, rigLevel - 1)));
}

export function getRigSlotCost(rigSlots: number): number {
  return Math.round(UPGRADE_BASE_COST.rigSlot * Math.pow(1.75, Math.max(0, rigSlots - 1)));
}

export function getMarkingUpgradeCost(level: number): number {
  return Math.round(UPGRADE_BASE_COST.marking * Math.pow(1.56, Math.max(0, level - 1)));
}

export function getKonWorkerUpgradeCost(count: number): number {
  const extra = Math.max(0, count - 2);
  return Math.round(UPGRADE_BASE_COST.konWorkers * Math.pow(1.62, extra));
}

export function getTruckUpgradeCost(truckCount: number): number {
  return Math.round(UPGRADE_BASE_COST.truck * Math.pow(1.62, Math.max(0, truckCount - 1)));
}

export function getMinePayoutMultiplier(activeMine: MineType, richGoldBonus: number): number {
  const base = MINE_CONFIGS[activeMine]?.payoutMult ?? 1.0;
  return base + richGoldBonus;
}

export function getCoreBoxPayout(markingLevel: number, activeMine: MineType, richGoldBonus: number): number {
  const raw = BASE_CORE_BOX_PAYOUT + (markingLevel - 1) * 8;
  return Math.round(raw * getMinePayoutMultiplier(activeMine, richGoldBonus));
}

export function getCratePayout(
  ovenLevel: number,
  sawLevel: number,
  activeMine: MineType = 'oltin',
  richGoldBonus = 0
): number {
  const bonus = (ovenLevel - 1) * 10 + (sawLevel - 1) * 5;
  return Math.round((BASE_CRATE_PAYOUT + bonus) * getMinePayoutMultiplier(activeMine, richGoldBonus));
}

export function getPouchPayout(
  pulverizerLevel: number,
  crusherLevel: number,
  activeMine: MineType = 'oltin',
  richGoldBonus = 0
): number {
  const bonus = (pulverizerLevel - 1) * 12 + (crusherLevel - 1) * 6;
  return Math.round((BASE_POUCH_PAYOUT + bonus) * getMinePayoutMultiplier(activeMine, richGoldBonus));
}

export function getAssayPayout(
  analyzerLevel: number,
  qaqcLevel: number,
  activeMine: MineType = 'oltin',
  richGoldBonus = 0,
  furnaceLevel = 1
): number {
  const bonus = (analyzerLevel - 1) * 25 + (qaqcLevel - 1) * 12 + (furnaceLevel - 1) * 16;
  return Math.round((BASE_ASSAY_PAYOUT + bonus) * getMinePayoutMultiplier(activeMine, richGoldBonus));
}

export function getGeologistAccuracyBonus(geologistCount: number, geologistLevel: number): number {
  return Number((Math.max(0, geologistCount - 1) * 0.85 + Math.max(0, geologistLevel - 1) * 0.55).toFixed(2));
}

export function getErrorPenaltyReductionPct(geologistCount: number, geologistLevel: number): number {
  return Math.min(85, Math.max(0, geologistCount) * 14 + Math.max(0, geologistLevel - 1) * 8);
}

export function getExpectedQaqcAccuracy(
  qaqcLevel: number,
  geologistCount = 1,
  geologistLevel = 1
): number {
  return Math.min(
    99.9,
    Number(
      (
        94.1 +
        (qaqcLevel - 1) * 1.15 +
        getGeologistAccuracyBonus(geologistCount, geologistLevel)
      ).toFixed(1)
    )
  );
}

export function getQaqcAccuracy(
  qaqcLevel: number,
  geologistCount = 1,
  geologistLevel = 1
): number {
  return Math.min(
    99.9,
    Number(
      (
        93.6 +
        (qaqcLevel - 1) * 1.15 +
        getGeologistAccuracyBonus(geologistCount, geologistLevel) +
        Math.random() * 0.95
      ).toFixed(1)
    )
  );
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
  minRequiredAccuracy = 94.0
): AssayReport {
  const mult = getMinePayoutMultiplier(activeMine, richGoldBonus);
  const auVal = ((1.6 + Math.random() * 4.2 + (analyzerLevel - 1) * 0.25) * (activeMine === 'oltin' ? mult : 0.7)).toFixed(2);
  const cuVal = ((0.65 + Math.random() * 1.95) * (activeMine === 'mis' ? 2.1 : 1.0)).toFixed(2);
  const feVal = ((14.2 + Math.random() * 24.5) * (activeMine === 'temir' ? 1.55 : 1.0)).toFixed(1);
  const accuracyPct = getQaqcAccuracy(qaqcLevel, geologistCount, geologistLevel);
  const grossPayout = Math.round(
    getAssayPayout(analyzerLevel, qaqcLevel, activeMine, richGoldBonus, furnaceLevel) * bonusMult
  );
  let errorPenalty = 0;
  if (accuracyPct < minRequiredAccuracy) {
    const shortfall = minRequiredAccuracy - accuracyPct;
    const rawPenalty = Math.round(grossPayout * Math.min(0.32, 0.08 + shortfall * 0.06));
    const reduction = getErrorPenaltyReductionPct(geologistCount, geologistLevel) / 100;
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
  unlockedMines: MineType[]
): { outcome: ExplorationOutcome; targetMine: MineType | null; licenseCost: number } {
  const sector = EXPLORATION_SECTORS.find((s) => s.id === sectorId) ?? EXPLORATION_SECTORS[0];
  const roll = Math.random();
  if (roll > sector.discoveryChance) {
    return { outcome: 'dry', targetMine: null, licenseCost: 0 };
  }

  if (sector.preferredTarget === 'mis' && !unlockedMines.includes('mis')) {
    return { outcome: 'mis', targetMine: 'mis', licenseCost: 850 };
  }
  if (sector.preferredTarget === 'temir' && !unlockedMines.includes('temir')) {
    return { outcome: 'temir', targetMine: 'temir', licenseCost: 1350 };
  }
  if (!unlockedMines.includes('mis') && Math.random() < 0.45) {
    return { outcome: 'mis', targetMine: 'mis', licenseCost: 850 };
  }
  if (!unlockedMines.includes('temir') && Math.random() < 0.45) {
    return { outcome: 'temir', targetMine: 'temir', licenseCost: 1350 };
  }
  return { outcome: 'rich_gold', targetMine: 'oltin', licenseCost: 950 };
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
      'razvedka_ofisi',
    ];
    const unlockedBays: ExpandableBayId[] = Array.isArray(parsed.unlockedBays)
      ? parsed.unlockedBays.filter((b): b is ExpandableBayId => validBayIds.includes(b as ExpandableBayId))
      : [];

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

    const rawRigCount =
      typeof parsed.rigCount === 'number' && Number.isFinite(parsed.rigCount)
        ? Math.max(1, Math.floor(parsed.rigCount))
        : fallback.rigCount;

    const clampRigSlot = (v: unknown, def: number): number =>
      typeof v === 'number' && Number.isFinite(v)
        ? Math.max(1, Math.min(MAX_RIG_SLOTS, Math.floor(v)))
        : def;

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

    const migratedRigLevel =
      typeof parsed.rigLevel === 'number' && Number.isFinite(parsed.rigLevel)
        ? Math.max(1, Math.floor(parsed.rigLevel))
        : Math.max(1, rawRigCount > MAX_RIG_SLOTS ? 1 + (rawRigCount - MAX_RIG_SLOTS) : 1);

    const migratedRigCount = Math.max(
      rawRigCount,
      migratedMineRigSlots.oltin +
        (unlockedMines.includes('mis') ? migratedMineRigSlots.mis : 0) +
        (unlockedMines.includes('temir') ? migratedMineRigSlots.temir : 0)
    );

    return {
      ...fallback,
      ...parsed,
      version: 9,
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
      furnaceLevel:
        typeof parsed.furnaceLevel === 'number' && Number.isFinite(parsed.furnaceLevel)
          ? Math.max(1, Math.floor(parsed.furnaceLevel))
          : fallback.furnaceLevel,
      geologistCount:
        typeof parsed.geologistCount === 'number' && Number.isFinite(parsed.geologistCount)
          ? Math.max(1, Math.min(MAX_GEOLOGISTS, Math.floor(parsed.geologistCount)))
          : fallback.geologistCount,
      geologistLevel:
        typeof parsed.geologistLevel === 'number' && Number.isFinite(parsed.geologistLevel)
          ? Math.max(1, Math.floor(parsed.geologistLevel))
          : fallback.geologistLevel,
      rigCount: migratedRigCount,
      rigLevel: migratedRigLevel,
      rigSlots: migratedRigSlots,
      mineRigSlots: migratedMineRigSlots,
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
      arbitrationCompletedCount:
        typeof parsed.arbitrationCompletedCount === 'number' && Number.isFinite(parsed.arbitrationCompletedCount)
          ? Math.max(0, Math.floor(parsed.arbitrationCompletedCount))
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
