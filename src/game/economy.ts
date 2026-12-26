import type {
  ActiveRandomEvent,
  ContractItem,
  GameState,
  ShiftSummaryReport,
  StageId,
} from './types';

export const SHIFT_DURATION_SECONDS = 60;
export const BANKRUPTCY_CASH_FLOOR = -2000;
export const MAX_MECHANICS = 5;

export interface LoanOffer {
  id: string;
  amount: number;
  interestRate: number;
  label: string;
  note: string;
}

export const LOAN_OFFERS: LoanOffer[] = [
  {
    id: 'loan-small',
    amount: 1000,
    interestRate: 0.06,
    label: '$1,000',
    note: '6% / smena · Tezkor aylanma mablag‘',
  },
  {
    id: 'loan-mid',
    amount: 3000,
    interestRate: 0.08,
    label: '$3,000',
    note: '8% / smena · Uskuna va razvedka',
  },
  {
    id: 'loan-large',
    amount: 7500,
    interestRate: 0.1,
    label: '$7,500',
    note: '10% / smena · Yirik kon kengaytirish',
  },
];

export interface ResistanceProfile {
  scaleIndex: number;
  rockHardness: number;
  wageEnergyMult: number;
  breakdownRiskPerCycle: number;
  minQaqcAccuracy: number;
}

export function getTotalWorkers(state: GameState): number {
  const u = state.upgrades;
  return (
    u.workers +
    u.maydalashWorkers +
    u.omborWorkers +
    u.furnaceWorkers +
    u.labWorkers +
    u.konWorkers +
    state.geologistCount
  );
}

export function getTotalMachineUnits(state: GameState): number {
  const u = state.upgrades;
  return (
    state.rigCount +
    Math.max(0, state.rigLevel - 1) +
    state.truckCount +
    u.saw +
    u.oven +
    u.crusher +
    u.pulverizer +
    state.shelfLevel +
    state.qaqcLevel +
    state.furnaceLevel +
    state.analyzerLevel +
    state.markingLevel +
    Math.max(0, state.sawSlots - 1) +
    Math.max(0, state.crusherSlots - 1) +
    Math.max(0, state.pulverizerSlots - 1) +
    Math.max(0, state.rackSlots - 2) +
    Math.max(0, state.furnaceSlots - 1) +
    Math.max(0, state.analyzerSlots - 1)
  );
}

export function getMaxCreditLimit(reputation: number): number {
  return 10000 + Math.min(15000, Math.floor(reputation * 120));
}

export function getMechanicHireCost(mechanicCount: number): number {
  return Math.round(420 * Math.pow(1.68, Math.max(0, mechanicCount)));
}

export function getResistanceProfile(state: GameState): ResistanceProfile {
  const machineUnits = getTotalMachineUnits(state);
  const scaleIndex =
    Math.max(0, state.shiftDay - 1) * 0.45 +
    Math.max(0, machineUnits - 10) * 0.08 +
    Math.max(0, state.unlockedMines.length - 1) * 0.6;

  return {
    scaleIndex,
    rockHardness: Number(Math.min(1.85, 1.0 + scaleIndex * 0.07).toFixed(2)),
    wageEnergyMult: Number(Math.min(1.7, 1.0 + scaleIndex * 0.055).toFixed(2)),
    breakdownRiskPerCycle: Math.min(0.68, Math.max(0.18, 0.24 + scaleIndex * 0.03 - state.mechanicCount * 0.04)),
    minQaqcAccuracy: Number(Math.min(96.5, 72.0 + scaleIndex * 1.4).toFixed(1)),
  };
}

export function getLabBatchVariableCost(state: GameState): number {
  const res = getResistanceProfile(state);
  const base = 14 + (state.analyzerLevel - 1) * 3 + Math.floor(state.shiftDay * 1.2);
  return Math.round(base * res.wageEnergyMult);
}

export interface FixedCostBreakdown {
  salaries: number;
  electricity: number;
  maintenance: number;
  loanInterest: number;
  totalFixed: number;
}

export function calculateShiftFixedCosts(state: GameState): FixedCostBreakdown {
  const res = getResistanceProfile(state);
  const workers = getTotalWorkers(state);
  const machines = getTotalMachineUnits(state);

  const salaries = Math.round((workers * 18 + state.mechanicCount * 32) * res.wageEnergyMult);
  const electricity = Math.round((machines * 10 + state.unlockedBays.length * 8) * res.wageEnergyMult);
  const rawMaint = Math.round(machines * 7 * res.wageEnergyMult);
  const mechanicSavings = state.mechanicCount * 16;
  const workshopMult = state.unlockedBays.includes('tamir_ustaxonasi') ? 0.75 : 1.0;
  const maintenance = Math.max(12, Math.round((rawMaint - mechanicSavings) * workshopMult));
  const loanInterest =
    state.credit.debt > 0 ? Math.round(state.credit.debt * state.credit.interestRate) : 0;

  return {
    salaries,
    electricity,
    maintenance,
    loanInterest,
    totalFixed: salaries + electricity + maintenance + loanInterest,
  };
}

export function settleEndOfShift(state: GameState): {
  nextState: GameState;
  summary: ShiftSummaryReport;
} {
  const fixed = calculateShiftFixedCosts(state);
  const nextCash = state.cash - fixed.totalFixed;
  const totalExpenses = state.shiftVariableCosts + fixed.totalFixed;
  const netProfit = state.shiftRevenue - totalExpenses;

  const creditHeadroom = Math.max(0, getMaxCreditLimit(state.reputation) - state.credit.debt);
  const isCashNegative = nextCash < 0;
  const nextWarningShifts = isCashNegative ? state.credit.warningShifts + 1 : 0;

  // Bankruptcy occurs if cash plunges past -$2,000 beyond available credit OR defaults after warning shifts
  const severeInsolvency = nextCash < BANKRUPTCY_CASH_FLOOR && creditHeadroom < Math.abs(nextCash);
  const defaultAfterWarning = nextWarningShifts >= 2 && nextCash < -500 && state.credit.debt > 0;
  const hardFloorBreach = nextCash < BANKRUPTCY_CASH_FLOOR - 1500;
  const isBankrupt = severeInsolvency || defaultAfterWarning || hardFloorBreach;

  const summary: ShiftSummaryReport = {
    shiftDay: state.shiftDay,
    revenue: Math.round(state.shiftRevenue),
    variableCosts: Math.round(state.shiftVariableCosts),
    salaries: fixed.salaries,
    electricity: fixed.electricity,
    maintenance: fixed.maintenance,
    loanInterest: fixed.loanInterest,
    totalExpenses: Math.round(totalExpenses),
    netProfit: Math.round(netProfit),
    endingDebt: Math.round(state.credit.debt),
    warningActive: isCashNegative && !isBankrupt,
  };

  const res = getResistanceProfile({
    ...state,
    shiftDay: state.shiftDay + 1,
  });

  return {
    summary,
    nextState: {
      ...state,
      cash: nextCash,
      shiftDay: state.shiftDay + 1,
      shiftElapsed: 0,
      shiftRevenue: 0,
      shiftVariableCosts: 0,
      lastShiftSummary: summary,
      isBankrupt,
      rockHardness: res.rockHardness,
      credit: {
        ...state.credit,
        isAtRisk: isCashNegative,
        warningShifts: nextWarningShifts,
        daysUntilDue: Math.max(1, state.credit.daysUntilDue - 1),
      },
    },
  };
}

export function createInitialContracts(): ContractItem[] {
  return [
    {
      id: 'c-analyze-1',
      kind: 'analyze_batches',
      title: '3 ta kimyoviy tahlil yakunlang',
      target: 3,
      progress: 0,
      rewardCash: 420,
      rewardRep: 6,
      claimed: false,
    },
    {
      id: 'c-accuracy-1',
      kind: 'high_accuracy',
      title: 'Lab QA/QC aniqligini 78%+ ga yetkazing',
      target: 1,
      progress: 0,
      rewardCash: 420,
      rewardRep: 8,
      minAccuracy: 78.0,
      claimed: false,
    },
    {
      id: 'c-arbitration-1',
      kind: 'pass_arbitration',
      title: 'Omborda 1 ta Arbitraj tekshiruvidan o‘ting',
      target: 1,
      progress: 0,
      rewardCash: 450,
      rewardRep: 10,
      claimed: false,
    },
  ];
}

export function createNextContract(tier: number, unlockedMinesCount: number): ContractItem {
  const id = `c-${Date.now()}-${tier}`;
  const scale = 1 + tier * 0.32;

  if (unlockedMinesCount < 2 && tier % 3 === 1) {
    return {
      id,
      kind: 'discover_mine',
      title: 'Razvedka orqali Mis yoki Temir konini oching',
      target: 1,
      progress: 0,
      rewardCash: Math.round(1400 * scale),
      rewardRep: 18,
      claimed: false,
    };
  }

  const pick = tier % 4;
  if (pick === 0) {
    const target = 4 + Math.min(12, Math.floor(tier * 1.5));
    return {
      id,
      kind: 'analyze_batches',
      title: `${target} ta kimyoviy tahlil partiyasini topshiring`,
      target,
      progress: 0,
      rewardCash: Math.round(520 * scale),
      rewardRep: 8 + Math.min(12, tier * 2),
      claimed: false,
    };
  }
  if (pick === 1) {
    const minAcc = Number(Math.min(96.0, 80.0 + tier * 1.5).toFixed(1));
    return {
      id,
      kind: 'high_accuracy',
      title: `Laboratoriyada ${minAcc}%+ aniqlik qayd eting`,
      target: 1,
      progress: 0,
      rewardCash: Math.round(480 * scale),
      rewardRep: 8 + Math.min(10, tier * 2),
      minAccuracy: minAcc,
      claimed: false,
    };
  }
  if (pick === 2) {
    const target = 5 + Math.min(12, tier * 2);
    return {
      id,
      kind: 'dry_crates',
      title: `Kesish sexida ${target} ta kern qutisini quriting`,
      target,
      progress: 0,
      rewardCash: Math.round(350 * scale),
      rewardRep: 5 + Math.min(8, tier),
      claimed: false,
    };
  }
  return {
    id,
    kind: 'pass_arbitration',
    title: 'Omborda 1 ta Arbitraj auditini muvaffaqiyatli yoping',
    target: 1,
    progress: 0,
    rewardCash: Math.round(440 * scale),
    rewardRep: 8 + Math.min(8, tier),
    claimed: false,
  };
}

export function createRandomEvent(
  eventId: number,
  state: GameState
): ActiveRandomEvent {
  const baseRepair =
    state.mechanicCount > 0 ? Math.max(4, Math.round(18 - state.mechanicCount * 3.2)) : 28;
  const autoRepairSec = state.unlockedBays.includes('tamir_ustaxonasi')
    ? Math.max(3, Math.round(baseRepair * 0.5))
    : baseRepair;

  const roll = Math.random();
  if (roll < 0.34) {
    const targets: StageId[] = ['kesish', 'maydalash', 'lab'];
    const targetStage = targets[Math.floor(Math.random() * targets.length)];
    const stageName =
      targetStage === 'kesish'
        ? 'Kesish sexi'
        : targetStage === 'maydalash'
          ? 'Maydalash sexi'
          : 'Laboratoriya';
    return {
      id: eventId,
      kind: 'breakdown',
      targetStage,
      title: 'Uskuna buzilishi',
      description: `${stageName} vaqtincha to‘xtadi`,
      remainingSeconds: autoRepairSec,
      autoRepairSeconds: autoRepairSec,
    };
  }

  if (roll < 0.58) {
    return {
      id: eventId,
      kind: 'power_outage',
      targetStage: state.activeStage,
      title: 'Elektr uzilishi',
      description: 'Zaxira generatorni yoqing',
      remainingSeconds: 16,
      autoRepairSeconds: 16,
    };
  }

  if (roll < 0.8) {
    return {
      id: eventId,
      kind: 'dust_storm',
      targetStage: 'kon',
      title: 'Chang bo‘roni (Kon)',
      description: 'Konda burg‘ulash tezligi pasaydi',
      remainingSeconds: 14,
      autoRepairSeconds: 14,
    };
  }

  return {
    id: eventId,
    kind: 'arbitration_alert',
    targetStage: 'ombor',
    title: 'QA/QC Arbitraj',
    description: 'Omborda bonus qayta tahlil tayyor!',
    remainingSeconds: 15,
    autoRepairSeconds: 15,
  };
}
