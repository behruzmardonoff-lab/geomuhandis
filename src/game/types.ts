export type StageId =
  | 'majmua'
  | 'xarita'
  | 'kon'
  | 'kesish'
  | 'ombor'
  | 'maydalash'
  | 'lab';

export type MineType = 'oltin' | 'mis' | 'temir';

export type ExpandableBayId =
  | 'kesish_2'
  | 'maydalash_2'
  | 'ombor_ext'
  | 'lab_2'
  | 'tamir_ustaxonasi'
  | 'geologlar_xonasi'
  | 'razvedka_ofisi';

export type ComplexRoomId =
  | 'kon_1'
  | 'kon_mis'
  | 'kon_temir'
  | 'razvedka_ofisi'
  | 'kesish_1'
  | 'ombor_1'
  | 'maydalash_1'
  | 'kesish_2'
  | 'ombor_ext'
  | 'maydalash_2'
  | 'tamir_ustaxonasi'
  | 'geologlar_xonasi'
  | 'lab_eritish'
  | 'lab_tahlil'
  | 'lab_1'
  | 'lab_2';

export type ExplorationSectorId = 'shimol' | 'tog' | 'vodi';

export type ExplorationOutcome = 'none' | 'dry' | 'mis' | 'temir' | 'rich_gold';

export interface ExplorationState {
  status: 'idle' | 'surveying' | 'discovered' | 'dry';
  sectorId: ExplorationSectorId | null;
  remainingSeconds: number;
  durationSeconds: number;
  outcome: ExplorationOutcome;
  licenseCost: number;
  targetMine: MineType | null;
  completedCount: number;
}

export interface FloatingPopup {
  id: number;
  text: string;
  screenX: number;
  screenY: number;
  accent?: 'cash' | 'archive' | 'upgrade' | 'arbitration' | 'assay' | 'expense';
}

export interface AssayReport {
  id: number;
  auGpt: string;
  cuPct: string;
  fePct: string;
  accuracyPct: number;
  payout: number;
  variableCost: number;
  errorPenalty?: number;
}

export type RandomEventKind =
  | 'breakdown'
  | 'power_outage'
  | 'dust_storm'
  | 'arbitration_alert';

export interface ActiveRandomEvent {
  id: number;
  kind: RandomEventKind;
  targetStage: StageId;
  title: string;
  description: string;
  remainingSeconds: number;
  autoRepairSeconds: number;
}

export type ContractKind =
  | 'analyze_batches'
  | 'high_accuracy'
  | 'pass_arbitration'
  | 'discover_mine'
  | 'dry_crates';

export interface ContractItem {
  id: string;
  kind: ContractKind;
  title: string;
  target: number;
  progress: number;
  rewardCash: number;
  rewardRep: number;
  minAccuracy?: number;
  claimed: boolean;
}

export interface ShiftSummaryReport {
  shiftDay: number;
  revenue: number;
  variableCosts: number;
  salaries: number;
  electricity: number;
  maintenance: number;
  loanInterest: number;
  totalExpenses: number;
  netProfit: number;
  endingDebt: number;
  warningActive: boolean;
}

export interface UpgradeLevels {
  saw: number;
  oven: number;
  workers: number;
  crusher: number;
  pulverizer: number;
  maydalashWorkers: number;
  omborWorkers: number;
  furnaceWorkers: number;
  labWorkers: number;
  konWorkers: number;
}

export interface CreditState {
  debt: number;
  interestRate: number;
  daysUntilDue: number;
  isAtRisk: boolean;
  warningShifts: number;
}

export interface GameState {
  version: number;
  companyName: string;
  storyNote: string;
  activeStage: StageId;
  cash: number;
  totalEarned: number;
  rawCoreQueue: number;
  halfCoresStored: number;
  coresStored: number;
  omborCapacity: number;
  driedCount: number;
  driedQueue: number;
  duplicateCount: number;
  pulverizedCount: number;
  labQueue: number;
  analyzedCount: number;
  reputation: number;
  shelfLevel: number;
  qaqcLevel: number;
  analyzerLevel: number;
  furnaceLevel: number;
  geologistCount: number;
  geologistXp: number;
  geologistLevel: number;
  rigCount: number;
  rigLevel: number;
  rigSlots: number;
  mineRigSlots: Record<MineType, number>;
  mineRigLevels: Record<MineType, number>;
  markingLevel: number;
  truckCount: number;
  mechanicCount: number;
  sawSlots: number;
  crusherSlots: number;
  pulverizerSlots: number;
  rackSlots: number;
  furnaceSlots: number;
  analyzerSlots: number;
  pendingLogistics: number;
  activeMine: MineType;
  unlockedMines: MineType[];
  discoveredMines: { mis: boolean; temir: boolean };
  unlockedBays: ExpandableBayId[];
  richGoldBonus: number;
  explorationState: ExplorationState;
  arbitrationPending: boolean;
  arbitrationCooldown: number;
  arbitrationCompletedCount: number;
  totalCoresProcessed: number;
  totalSamplesAnalyzed: number;
  totalArbitrajPassed: number;
  breakdownsSeen: number;
  rawCoresDelivered: number;
  upgrades: UpgradeLevels;
  boostRemaining: number; // seconds remaining for 2x Tezlik boost
  bonusRewardRemaining: number; // seconds remaining for +25% mini-game payout bonus
  boostCooldown: number;
  shiftDay: number;
  shiftElapsed: number; // 0..60s
  shiftRevenue: number;
  shiftVariableCosts: number;
  lastShiftSummary: ShiftSummaryReport | null;
  contracts: ContractItem[];
  contractsCompleted: number;
  isBankrupt: boolean;
  muted: boolean;
  audioVolume: number;
  language: 'uz' | 'ru' | 'en';
  tutorialCompleted: boolean;
  credit: CreditState;
  rockHardness: number;
  savedAt: number;
}

export interface SceneMetricsSnapshot {
  rawCoreQueue: number;
  halfCoresStored: number;
  driedCount: number;
  driedQueue: number;
  duplicateCount: number;
  pulverizedCount: number;
  labQueue: number;
  analyzedCount: number;
  reputation: number;
  cash: number;
}
