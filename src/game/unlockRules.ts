import {
  EXPLORATION_SECTORS,
  formatMoney,
  getAnalyzerSlotCost,
  getCrusherSlotCost,
  getCurrentQaqcAccuracy,
  getFurnaceSlotCost,
  getPulverizerSlotCost,
  getRackSlotCost,
  getRigSlotCost,
  getSawSlotCost,
  getShelfCapacity,
  MINE_CONFIGS,
} from './state';
import type { ComplexRoomId, ExplorationSectorId, GameState } from './types';

export type UnlockTargetId =
  | 'saw_slot_2'
  | 'saw_slot_3'
  | 'saw_slot_4'
  | 'crusher_slot_2'
  | 'crusher_slot_3'
  | 'crusher_slot_4'
  | 'pulverizer_slot_2'
  | 'pulverizer_slot_3'
  | 'pulverizer_slot_4'
  | 'rack_slot_2'
  | 'rack_slot_3'
  | 'rack_slot_4'
  | 'rack_slot_5'
  | 'rack_slot_6'
  | 'repair_workshop'
  | 'geolog_room'
  | 'furnace_slot_2'
  | 'furnace_slot_3'
  | 'analyzer_slot_2'
  | 'analyzer_slot_3'
  | 'razvedka_mis'
  | 'mine_mis'
  | 'razvedka_temir'
  | 'mine_temir'
  | 'razvedka_vodi'
  | 'rig_slot_2'
  | 'rig_slot_3'
  | 'rig_slot_4';

export interface UnlockCondition {
  label: string;
  current: number | string;
  target: number | string;
  met: boolean;
}

export interface UnlockEvaluation {
  allMet: boolean;
  cost: number;
  conditions: UnlockCondition[];
}

function getOltinDrillLevel(state: GameState): number {
  return state.mineRigLevels?.oltin ?? state.rigLevel;
}

function getMisDrillLevel(state: GameState): number {
  if (!state.unlockedMines.includes('mis')) return 0;
  return state.mineRigLevels?.mis ?? 1;
}

function getOmborCap(state: GameState): number {
  return state.omborCapacity ?? getShelfCapacity(state.shelfLevel, state.rackSlots);
}

function makeCashCond(cash: number, cost: number): UnlockCondition {
  return {
    label: 'Mablag‘',
    current: formatMoney(cash),
    target: formatMoney(cost),
    met: cash >= cost,
  };
}

export function getBayUnlockTargetId(roomId: ComplexRoomId): UnlockTargetId | null {
  switch (roomId) {
    case 'tamir_ustaxonasi':
      return 'repair_workshop';
    case 'geologlar_xonasi':
      return 'geolog_room';
    case 'kon_mis':
      return 'mine_mis';
    case 'kon_temir':
      return 'mine_temir';
    default:
      return null;
  }
}

export function getSectorUnlockTargetId(sectorId: ExplorationSectorId): UnlockTargetId {
  if (sectorId === 'shimol') return 'razvedka_mis';
  if (sectorId === 'tog') return 'razvedka_temir';
  return 'razvedka_vodi';
}

export function getNextSawSlotTargetId(currentSlots: number): UnlockTargetId | null {
  if (currentSlots === 1) return 'saw_slot_2';
  if (currentSlots === 2) return 'saw_slot_3';
  if (currentSlots === 3) return 'saw_slot_4';
  return null;
}

export function getNextCrusherSlotTargetId(currentSlots: number): UnlockTargetId | null {
  if (currentSlots === 1) return 'crusher_slot_2';
  if (currentSlots === 2) return 'crusher_slot_3';
  if (currentSlots === 3) return 'crusher_slot_4';
  return null;
}

export function getNextPulverizerSlotTargetId(currentSlots: number): UnlockTargetId | null {
  if (currentSlots === 1) return 'pulverizer_slot_2';
  if (currentSlots === 2) return 'pulverizer_slot_3';
  if (currentSlots === 3) return 'pulverizer_slot_4';
  return null;
}

export function getNextRackSlotTargetId(currentSlots: number): UnlockTargetId | null {
  if (currentSlots === 1) return 'rack_slot_2';
  if (currentSlots === 2) return 'rack_slot_3';
  if (currentSlots === 3) return 'rack_slot_4';
  if (currentSlots === 4) return 'rack_slot_5';
  if (currentSlots === 5) return 'rack_slot_6';
  return null;
}

export function getNextFurnaceSlotTargetId(currentSlots: number): UnlockTargetId | null {
  if (currentSlots === 1) return 'furnace_slot_2';
  if (currentSlots === 2) return 'furnace_slot_3';
  return null;
}

export function getNextAnalyzerSlotTargetId(currentSlots: number): UnlockTargetId | null {
  if (currentSlots === 1) return 'analyzer_slot_2';
  if (currentSlots === 2) return 'analyzer_slot_3';
  return null;
}

export function getNextRigSlotTargetId(currentSlots: number): UnlockTargetId | null {
  if (currentSlots === 1) return 'rig_slot_2';
  if (currentSlots === 2) return 'rig_slot_3';
  if (currentSlots === 3) return 'rig_slot_4';
  return null;
}

export function evaluateUnlockConditions(
  state: GameState,
  targetId: UnlockTargetId
): UnlockEvaluation {
  const oltinDrill = getOltinDrillLevel(state);
  const misDrill = getMisDrillLevel(state);
  const omborCap = getOmborCap(state);
  const qaqcAcc = getCurrentQaqcAccuracy(state);
  const geologUnlocked = state.unlockedBays.includes('geologlar_xonasi');

  const finalize = (cost: number, conditions: UnlockCondition[]): UnlockEvaluation => ({
    allMet: conditions.every((c) => c.met),
    cost,
    conditions,
  });

  switch (targetId) {
    // --- Saw Slots (Arra +) ---
    case 'saw_slot_2':
    case 'saw_slot_3':
    case 'saw_slot_4': {
      const slotNum = targetId === 'saw_slot_2' ? 2 : targetId === 'saw_slot_3' ? 3 : 4;
      const cost = getSawSlotCost(slotNum - 1);
      const reqDrill = slotNum === 2 ? 2 : slotNum === 3 ? 4 : 6;
      const reqOmbor = slotNum === 2 ? 20 : slotNum === 3 ? 40 : 70;
      return finalize(cost, [
        makeCashCond(state.cash, cost),
        {
          label: 'Oltin burg‘u darajasi',
          current: `D${oltinDrill}`,
          target: `D${reqDrill}`,
          met: oltinDrill >= reqDrill,
        },
        {
          label: 'Ombor sig‘imi',
          current: omborCap,
          target: reqOmbor,
          met: omborCap >= reqOmbor,
        },
      ]);
    }

    // --- Crusher Slots (Maydalagich +) ---
    case 'crusher_slot_2':
    case 'crusher_slot_3':
    case 'crusher_slot_4': {
      const slotNum = targetId === 'crusher_slot_2' ? 2 : targetId === 'crusher_slot_3' ? 3 : 4;
      const cost = getCrusherSlotCost(slotNum - 1);
      const reqSaw = slotNum === 2 ? 2 : slotNum === 3 ? 4 : 6;
      const reqGeo = slotNum === 2 ? 2 : slotNum === 3 ? 4 : 6;
      return finalize(cost, [
        makeCashCond(state.cash, cost),
        {
          label: 'Arra darajasi',
          current: `Lv.${state.upgrades.saw}`,
          target: `Lv.${reqSaw}`,
          met: state.upgrades.saw >= reqSaw,
        },
        {
          label: 'Geolog darajasi',
          current: `G${state.geologistLevel}`,
          target: `G${reqGeo}`,
          met: state.geologistLevel >= reqGeo,
        },
      ]);
    }

    // --- Pulverizer Slots (Kukunlagich +) ---
    case 'pulverizer_slot_2':
    case 'pulverizer_slot_3':
    case 'pulverizer_slot_4': {
      const slotNum = targetId === 'pulverizer_slot_2' ? 2 : targetId === 'pulverizer_slot_3' ? 3 : 4;
      const cost = getPulverizerSlotCost(slotNum - 1);
      const reqSaw = slotNum === 2 ? 2 : slotNum === 3 ? 4 : 6;
      const reqGeo = slotNum === 2 ? 2 : slotNum === 3 ? 4 : 6;
      return finalize(cost, [
        makeCashCond(state.cash, cost),
        {
          label: 'Arra darajasi',
          current: `Lv.${state.upgrades.saw}`,
          target: `Lv.${reqSaw}`,
          met: state.upgrades.saw >= reqSaw,
        },
        {
          label: 'Geolog darajasi',
          current: `G${state.geologistLevel}`,
          target: `G${reqGeo}`,
          met: state.geologistLevel >= reqGeo,
        },
      ]);
    }

    // --- Rack Slots (Stelaj +) ---
    case 'rack_slot_2':
    case 'rack_slot_3':
    case 'rack_slot_4':
    case 'rack_slot_5':
    case 'rack_slot_6': {
      const slotNum =
        targetId === 'rack_slot_2'
          ? 2
          : targetId === 'rack_slot_3'
            ? 3
            : targetId === 'rack_slot_4'
              ? 4
              : targetId === 'rack_slot_5'
                ? 5
                : 6;
      const cost = getRackSlotCost(slotNum - 1);
      const reqMarkMap: Record<number, number> = { 2: 2, 3: 2, 4: 3, 5: 4, 6: 5 };
      const reqCoresMap: Record<number, number> = { 2: 15, 3: 40, 4: 80, 5: 140, 6: 220 };
      const reqMark = reqMarkMap[slotNum];
      const reqCores = reqCoresMap[slotNum];
      return finalize(cost, [
        makeCashCond(state.cash, cost),
        {
          label: 'Markirovka darajasi',
          current: `D${state.markingLevel}`,
          target: `D${reqMark}`,
          met: state.markingLevel >= reqMark,
        },
        {
          label: 'Qayta ishlangan kern',
          current: state.totalCoresProcessed,
          target: reqCores,
          met: state.totalCoresProcessed >= reqCores,
        },
      ]);
    }

    // --- Repair Workshop (Ta’mir ustaxonasi) ---
    case 'repair_workshop': {
      const cost = 6000;
      const mayLvl = Math.max(state.upgrades.crusher, state.upgrades.pulverizer);
      const shiftOrBreakdownMet = state.shiftDay >= 5 || state.breakdownsSeen >= 1;
      return finalize(cost, [
        makeCashCond(state.cash, cost),
        {
          label: 'Maydalash darajasi',
          current: `Lv.${mayLvl}`,
          target: 'Lv.2+',
          met: mayLvl >= 2,
        },
        {
          label: 'Smena 5+ yoki buzilish',
          current: state.breakdownsSeen >= 1 ? `${state.breakdownsSeen} buzilish` : `S${state.shiftDay}`,
          target: 'S5 / 1 buzilish',
          met: shiftOrBreakdownMet,
        },
      ]);
    }

    // --- Geologists Room (Geologlar xonasi) ---
    case 'geolog_room': {
      const cost = 8000;
      const labActive = state.totalSamplesAnalyzed >= 1 || state.analyzedCount >= 1;
      return finalize(cost, [
        makeCashCond(state.cash, cost),
        {
          label: 'Laboratoriya faol',
          current: labActive ? 'Faol' : 'Kutilmoqda',
          target: 'Faol',
          met: labActive,
        },
        {
          label: 'Tahlil qilingan namuna',
          current: state.totalSamplesAnalyzed,
          target: 25,
          met: state.totalSamplesAnalyzed >= 25,
        },
        {
          label: 'QA/QC aniqligi',
          current: `${qaqcAcc.toFixed(1)}%`,
          target: '80%',
          met: qaqcAcc >= 80,
        },
      ]);
    }

    // --- Furnace Slots (Eritish pechi +) ---
    case 'furnace_slot_2':
    case 'furnace_slot_3': {
      const slotNum = targetId === 'furnace_slot_2' ? 2 : 3;
      const cost = getFurnaceSlotCost(slotNum - 1);
      const reqPulv = slotNum === 2 ? 3 : 5;
      const reqGeo = slotNum === 2 ? 3 : 6;
      const reqArb = slotNum === 2 ? 1 : 3;
      return finalize(cost, [
        makeCashCond(state.cash, cost),
        {
          label: 'Kukunlash darajasi',
          current: `Lv.${state.upgrades.pulverizer}`,
          target: `Lv.${reqPulv}`,
          met: state.upgrades.pulverizer >= reqPulv,
        },
        {
          label: 'Ombor stelajlari',
          current: state.rackSlots,
          target: 3,
          met: state.rackSlots >= 3,
        },
        {
          label: 'Geolog darajasi',
          current: `G${state.geologistLevel}`,
          target: `G${reqGeo}`,
          met: state.geologistLevel >= reqGeo,
        },
        {
          label: 'Arbitraj auditlari',
          current: state.totalArbitrajPassed,
          target: reqArb,
          met: state.totalArbitrajPassed >= reqArb,
        },
      ]);
    }

    // --- Analyzer Slots (Spektrometr +) ---
    case 'analyzer_slot_2':
    case 'analyzer_slot_3': {
      const slotNum = targetId === 'analyzer_slot_2' ? 2 : 3;
      const cost = getAnalyzerSlotCost(slotNum - 1);
      const reqPulv = slotNum === 2 ? 3 : 5;
      const reqGeo = slotNum === 2 ? 3 : 6;
      const reqArb = slotNum === 2 ? 1 : 3;
      return finalize(cost, [
        makeCashCond(state.cash, cost),
        {
          label: 'Kukunlash darajasi',
          current: `Lv.${state.upgrades.pulverizer}`,
          target: `Lv.${reqPulv}`,
          met: state.upgrades.pulverizer >= reqPulv,
        },
        {
          label: 'Ombor stelajlari',
          current: state.rackSlots,
          target: 3,
          met: state.rackSlots >= 3,
        },
        {
          label: 'Geolog darajasi',
          current: `G${state.geologistLevel}`,
          target: `G${reqGeo}`,
          met: state.geologistLevel >= reqGeo,
        },
        {
          label: 'Arbitraj auditlari',
          current: state.totalArbitrajPassed,
          target: reqArb,
          met: state.totalArbitrajPassed >= reqArb,
        },
      ]);
    }

    // --- Razvedka Mis ---
    case 'razvedka_mis': {
      const cost = 9000;
      return finalize(cost, [
        makeCashCond(state.cash, cost),
        {
          label: 'Oltin burg‘u darajasi',
          current: `D${oltinDrill}`,
          target: 'D3+',
          met: oltinDrill >= 3,
        },
        {
          label: 'Geologlar xonasi',
          current: geologUnlocked ? 'Ochiq' : 'Yopiq',
          target: 'Ochiq',
          met: geologUnlocked,
        },
        {
          label: 'Geolog darajasi',
          current: `G${state.geologistLevel}`,
          target: 'G3',
          met: state.geologistLevel >= 3,
        },
        {
          label: 'Obro‘',
          current: state.reputation,
          target: 25,
          met: state.reputation >= 25,
        },
      ]);
    }

    // --- Mine Mis License ---
    case 'mine_mis': {
      const cost = MINE_CONFIGS.mis.directBuyCost;
      return finalize(cost, [
        makeCashCond(state.cash, cost),
        {
          label: 'Mis koni razvedkasi',
          current: state.discoveredMines.mis ? 'Topildi' : 'Topilmagan',
          target: 'Topildi',
          met: state.discoveredMines.mis === true,
        },
        {
          label: 'Oltin burg‘u darajasi',
          current: `D${oltinDrill}`,
          target: 'D4+',
          met: oltinDrill >= 4,
        },
        {
          label: 'Ombor stelajlari',
          current: state.rackSlots,
          target: 3,
          met: state.rackSlots >= 3,
        },
        {
          label: 'Geolog darajasi',
          current: `G${state.geologistLevel}`,
          target: 'G4',
          met: state.geologistLevel >= 4,
        },
        {
          label: 'Obro‘',
          current: state.reputation,
          target: 40,
          met: state.reputation >= 40,
        },
      ]);
    }

    // --- Razvedka Temir ---
    case 'razvedka_temir': {
      const cost = 35000;
      return finalize(cost, [
        makeCashCond(state.cash, cost),
        {
          label: 'Mis burg‘u darajasi',
          current: misDrill > 0 ? `D${misDrill}` : 'Yopiq',
          target: 'D4+',
          met: misDrill >= 4,
        },
        {
          label: 'Tahlil apparatlari',
          current: state.analyzerSlots,
          target: 2,
          met: state.analyzerSlots >= 2,
        },
        {
          label: 'Geolog darajasi',
          current: `G${state.geologistLevel}`,
          target: 'G6',
          met: state.geologistLevel >= 6,
        },
        {
          label: 'Obro‘',
          current: state.reputation,
          target: 80,
          met: state.reputation >= 80,
        },
      ]);
    }

    // --- Mine Temir License ---
    case 'mine_temir': {
      const cost = MINE_CONFIGS.temir.directBuyCost;
      return finalize(cost, [
        makeCashCond(state.cash, cost),
        {
          label: 'Temir koni razvedkasi',
          current: state.discoveredMines.temir ? 'Topildi' : 'Topilmagan',
          target: 'Topildi',
          met: state.discoveredMines.temir === true,
        },
        {
          label: 'Mis burg‘u darajasi',
          current: misDrill > 0 ? `D${misDrill}` : 'Yopiq',
          target: 'D5+',
          met: misDrill >= 5,
        },
        {
          label: 'Ombor stelajlari',
          current: state.rackSlots,
          target: 4,
          met: state.rackSlots >= 4,
        },
        {
          label: 'Geolog darajasi',
          current: `G${state.geologistLevel}`,
          target: 'G8',
          met: state.geologistLevel >= 8,
        },
        {
          label: 'Obro‘',
          current: state.reputation,
          target: 120,
          met: state.reputation >= 120,
        },
      ]);
    }

    // --- Razvedka Oltin Vodiy (Rich Gold Vein) ---
    case 'razvedka_vodi': {
      const sector = EXPLORATION_SECTORS.find((s) => s.id === 'vodi');
      const cost = sector?.surveyCost ?? 16000;
      return finalize(cost, [
        makeCashCond(state.cash, cost),
        {
          label: 'Geologlar xonasi',
          current: geologUnlocked ? 'Ochiq' : 'Yopiq',
          target: 'Ochiq',
          met: geologUnlocked,
        },
        {
          label: 'Geolog darajasi',
          current: `G${state.geologistLevel}`,
          target: 'G4',
          met: state.geologistLevel >= 4,
        },
        {
          label: 'Obro‘',
          current: state.reputation,
          target: 35,
          met: state.reputation >= 35,
        },
      ]);
    }

    // --- Kon Drill Rig Slots (Burg‘u +) ---
    case 'rig_slot_2':
    case 'rig_slot_3':
    case 'rig_slot_4': {
      const slotNum = targetId === 'rig_slot_2' ? 2 : targetId === 'rig_slot_3' ? 3 : 4;
      const cost = getRigSlotCost(slotNum - 1);
      const reqRigLvl = slotNum === 2 ? 2 : slotNum === 3 ? 4 : 6;
      const reqTrucks = slotNum === 2 ? 2 : slotNum === 3 ? 3 : 4;
      const activeDrillLvl = state.mineRigLevels?.[state.activeMine] ?? state.rigLevel;
      return finalize(cost, [
        makeCashCond(state.cash, cost),
        {
          label: 'Burg‘u darajasi',
          current: `D${activeDrillLvl}`,
          target: `D${reqRigLvl}`,
          met: activeDrillLvl >= reqRigLvl,
        },
        {
          label: 'Yuk mashinalari',
          current: state.truckCount,
          target: reqTrucks,
          met: state.truckCount >= reqTrucks,
        },
      ]);
    }
  }
}
