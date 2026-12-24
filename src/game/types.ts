export type StageId =
  | 'xarita'
  | 'kon'
  | 'kesish'
  | 'ombor'
  | 'maydalash'
  | 'lab';

export type MineType = 'oltin' | 'mis' | 'temir';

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
  accent?: 'cash' | 'archive' | 'upgrade' | 'arbitration' | 'assay';
}

export interface AssayReport {
  id: number;
  auGpt: string;
  cuPct: string;
  fePct: string;
  accuracyPct: number;
  payout: number;
}

export interface UpgradeLevels {
  saw: number;
  oven: number;
  workers: number;
  crusher: number;
  pulverizer: number;
  maydalashWorkers: number;
  omborWorkers: number;
  labWorkers: number;
  konWorkers: number;
}

export interface CreditState {
  debt: number;
  interestRate: number;
  daysUntilDue: number;
  isAtRisk: boolean;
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
  rigCount: number;
  markingLevel: number;
  truckCount: number;
  pendingLogistics: number;
  activeMine: MineType;
  unlockedMines: MineType[];
  richGoldBonus: number;
  explorationState: ExplorationState;
  arbitrationPending: boolean;
  arbitrationCooldown: number; // seconds until next arbitration audit is ready
  rawCoresDelivered: number;
  upgrades: UpgradeLevels;
  boostRemaining: number; // seconds remaining for 2x Tezlik boost
  boostCooldown: number; // seconds remaining before next free boost (or 0)
  muted: boolean;
  credit: CreditState;
  rockHardness: number; // escalating resistance multiplier (starts 1.0)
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
