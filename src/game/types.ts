export type StageId =
  | 'kon'
  | 'kesish'
  | 'ombor'
  | 'maydalash'
  | 'lab';

export interface FloatingPopup {
  id: number;
  text: string;
  screenX: number;
  screenY: number;
  accent?: 'cash' | 'archive' | 'upgrade';
}

export interface UpgradeLevels {
  saw: number;
  oven: number;
  workers: number;
  crusher: number;
  pulverizer: number;
  maydalashWorkers: number;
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
  halfCoresStored: number;
  driedCount: number;
  driedQueue: number;
  duplicateCount: number;
  pulverizedCount: number;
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
  halfCoresStored: number;
  driedCount: number;
  driedQueue: number;
  duplicateCount: number;
  pulverizedCount: number;
  cash: number;
}
