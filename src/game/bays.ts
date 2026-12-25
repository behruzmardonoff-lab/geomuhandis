import {
  getAssayPayout,
  getCoreBoxPayout,
  getCratePayout,
  getPouchPayout,
  MINE_CONFIGS,
} from './state';
import type {
  ComplexRoomId,
  ExpandableBayId,
  GameState,
  MineType,
  StageId,
} from './types';

export interface LockedBayInfo {
  roomId: ComplexRoomId;
  bayId?: ExpandableBayId;
  mineId?: MineType;
  title: string;
  shortLabel: string;
  cost: number;
  benefitTitle: string;
  description: string;
  supportsRazvedka?: boolean;
}

export const LOCKED_BAY_CATALOG: Record<string, LockedBayInfo> = {
  kon_mis: {
    roomId: 'kon_mis',
    mineId: 'mis',
    title: 'Kon #2 (Mis)',
    shortLabel: 'Kon #2 (Mis)',
    cost: MINE_CONFIGS.mis.directBuyCost,
    benefitTitle: '+35% ruda qiymati va 2-chi kon oqimi',
    description:
      'Mis porfiri qatlamini ishga tushiradi. Qo‘shimcha burg‘ulash maydoni ochilib, barcha tahlil daromadlari oshadi.',
    supportsRazvedka: true,
  },
  kon_temir: {
    roomId: 'kon_temir',
    mineId: 'temir',
    title: 'Kon #3 (Temir)',
    shortLabel: 'Kon #3 (Temir)',
    cost: MINE_CONFIGS.temir.directBuyCost,
    benefitTitle: '+75% ruda qiymati va yuqori quvvatli kon',
    description:
      'Boy temir magnetit konini majmuaga ulaydi va eksport shartnomalari daromadini keskin oshiradi.',
    supportsRazvedka: true,
  },
  razvedka_ofisi: {
    roomId: 'razvedka_ofisi',
    bayId: 'razvedka_ofisi',
    title: 'Razvedka ofisi',
    shortLabel: 'Razvedka ofisi',
    cost: 650,
    benefitTitle: 'Qidiruv tezligi +30% va yangi konlar xaritasi',
    description:
      'Geofizik seysmik stansiya va xarita bo‘limi. Yangi konlarni tezroq va yuqori aniqlikda kashf etadi.',
    supportsRazvedka: true,
  },
  kesish_2: {
    roomId: 'kesish_2',
    bayId: 'kesish_2',
    title: 'Kesish #2',
    shortLabel: 'Kesish #2',
    cost: 1100,
    benefitTitle: 'Kesish va 105°C quritish quvvati ×1.8',
    description:
      'Qo‘shimcha olmosli arra va ikkinchi 105°C sanoat pechini ishga tushirib, kern oqimini ikki barobarga yaqin tezlatadi.',
  },
  ombor_ext: {
    roomId: 'ombor_ext',
    bayId: 'ombor_ext',
    title: 'Ombor kengaytma',
    shortLabel: 'Ombor kengaytma',
    cost: 950,
    benefitTitle: '+32 arxiv sig‘imi va Arbitraj mukofoti +35%',
    description:
      'Qo‘shimcha kobalt va eman javonlar majmuasi. Ko‘proq 1/2 kern hamda dublikat saqlab, arbitraj to‘lovlarini oshiradi.',
  },
  maydalash_2: {
    roomId: 'maydalash_2',
    bayId: 'maydalash_2',
    title: 'Maydalash #2',
    shortLabel: 'Maydalash #2',
    cost: 1350,
    benefitTitle: '2–3 mm va 0.074 mm kukunlash quvvati ×1.8',
    description:
      'Ikkinchi jag‘li maydalagich, bo‘lgich va halqali tegirmon liniyasini ulab, Laboratoriyani uzluksiz kukun bilan ta’minlaydi.',
  },
  tamir_ustaxonasi: {
    roomId: 'tamir_ustaxonasi',
    bayId: 'tamir_ustaxonasi',
    title: 'Ta’mir ustaxonasi',
    shortLabel: 'Ta’mir ustaxonasi',
    cost: 850,
    benefitTitle: '+1 Ta’mirlovchi usta va 2× tezkor avto-ta’mir',
    description:
      'Mexanika va ehtiyot qismlar sexi. Darhol bitta malakali ustani ishga oladi va texnik xizmat xarajatini 25% kamaytiradi.',
  },
  lab_2: {
    roomId: 'lab_2',
    bayId: 'lab_2',
    title: 'Lab #2',
    shortLabel: 'Lab #2',
    cost: 1650,
    benefitTitle: 'QA/QC va Kimyoviy tahlil daromadi ×1.85',
    description:
      'Yuqori aniqlikdagi ikkinchi spektrometr va QA/QC stansiyasi. Sertifikatlangan Au/Cu/Fe tahlillar oqimini keskin ko‘paytiradi.',
  },
};

export function isComplexRoomUnlocked(state: GameState, roomId: ComplexRoomId): boolean {
  switch (roomId) {
    case 'kon_1':
    case 'kesish_1':
    case 'ombor_1':
    case 'maydalash_1':
    case 'lab_1':
      return true;
    case 'kon_mis':
      return state.unlockedMines.includes('mis');
    case 'kon_temir':
      return state.unlockedMines.includes('temir');
    case 'razvedka_ofisi':
    case 'kesish_2':
    case 'ombor_ext':
    case 'maydalash_2':
    case 'tamir_ustaxonasi':
    case 'lab_2':
      return state.unlockedBays.includes(roomId);
  }
}

export const COMPLEX_ROOM_ORDER: ComplexRoomId[] = [
  'kon_1',
  'kon_mis',
  'kon_temir',
  'razvedka_ofisi',
  'kesish_1',
  'kesish_2',
  'ombor_1',
  'ombor_ext',
  'maydalash_1',
  'maydalash_2',
  'tamir_ustaxonasi',
  'lab_1',
  'lab_2',
];

export function getUnlockedInspectableRooms(state: GameState): ComplexRoomId[] {
  return COMPLEX_ROOM_ORDER.filter(
    (id) => id !== 'razvedka_ofisi' && isComplexRoomUnlocked(state, id)
  );
}

export function getFullViewStageForRoom(roomId: ComplexRoomId): StageId {
  switch (roomId) {
    case 'kon_1':
    case 'kon_mis':
    case 'kon_temir':
      return 'kon';
    case 'kesish_1':
    case 'kesish_2':
      return 'kesish';
    case 'ombor_1':
    case 'ombor_ext':
      return 'ombor';
    case 'maydalash_1':
    case 'maydalash_2':
      return 'maydalash';
    case 'lab_1':
    case 'lab_2':
      return 'lab';
    case 'razvedka_ofisi':
    case 'tamir_ustaxonasi':
      return 'xarita';
  }
}

export function getStageBayMultiplier(state: GameState, stage: 'kon' | 'kesish' | 'ombor' | 'maydalash' | 'lab'): number {
  switch (stage) {
    case 'kon': {
      let m = 1.0;
      if (state.unlockedMines.includes('mis')) m += 0.35;
      if (state.unlockedMines.includes('temir')) m += 0.5;
      return m;
    }
    case 'kesish':
      return state.unlockedBays.includes('kesish_2') ? 1.8 : 1.0;
    case 'ombor':
      return state.unlockedBays.includes('ombor_ext') ? 1.35 : 1.0;
    case 'maydalash':
      return state.unlockedBays.includes('maydalash_2') ? 1.8 : 1.0;
    case 'lab':
      return state.unlockedBays.includes('lab_2') ? 1.85 : 1.0;
  }
}

export function getRoomStarRating(state: GameState, roomId: ComplexRoomId): number {
  switch (roomId) {
    case 'kon_1':
    case 'kon_mis':
    case 'kon_temir': {
      const score = state.rigCount + state.markingLevel + (state.upgrades.konWorkers - 1) + (state.unlockedMines.length - 1);
      return Math.min(5, Math.max(1, Math.floor(score / 2)));
    }
    case 'kesish_1':
    case 'kesish_2': {
      const score = state.upgrades.saw + state.upgrades.oven + (state.upgrades.workers - 1) + (state.unlockedBays.includes('kesish_2') ? 2 : 0);
      return Math.min(5, Math.max(1, Math.floor(score / 2)));
    }
    case 'ombor_1':
    case 'ombor_ext': {
      const score = state.shelfLevel + state.truckCount + (state.upgrades.omborWorkers - 1) + (state.unlockedBays.includes('ombor_ext') ? 2 : 0);
      return Math.min(5, Math.max(1, Math.floor(score / 2)));
    }
    case 'maydalash_1':
    case 'maydalash_2': {
      const score = state.upgrades.crusher + state.upgrades.pulverizer + (state.upgrades.maydalashWorkers - 1) + (state.unlockedBays.includes('maydalash_2') ? 2 : 0);
      return Math.min(5, Math.max(1, Math.floor(score / 2)));
    }
    case 'lab_1':
    case 'lab_2': {
      const score = state.qaqcLevel + state.analyzerLevel + (state.upgrades.labWorkers - 1) + (state.unlockedBays.includes('lab_2') ? 2 : 0);
      return Math.min(5, Math.max(1, Math.floor(score / 2)));
    }
    case 'tamir_ustaxonasi':
      return Math.min(5, Math.max(2, 1 + state.mechanicCount));
    case 'razvedka_ofisi':
      return Math.min(5, Math.max(2, 2 + state.explorationState.completedCount));
  }
}

export function getRoomIncomePer30s(state: GameState, roomId: ComplexRoomId): number {
  const boostMult = (state.boostRemaining > 0 ? 2.0 : 1.0) * (state.bonusRewardRemaining > 0 ? 1.25 : 1.0);

  switch (roomId) {
    case 'kon_1':
    case 'kon_mis':
    case 'kon_temir': {
      const mine: MineType =
        roomId === 'kon_mis' ? 'mis' : roomId === 'kon_temir' ? 'temir' : state.activeMine;
      const boxPay = getCoreBoxPayout(state.markingLevel, mine, state.richGoldBonus);
      const cyclesPer30s =
        4.2 *
        (1 + (state.rigCount - 1) * 0.32 + (state.upgrades.konWorkers - 2) * 0.16) *
        (roomId === 'kon_1' ? 1.0 : 0.75);
      return Math.round(boxPay * cyclesPer30s * boostMult);
    }
    case 'kesish_1':
    case 'kesish_2': {
      const cratePay = getCratePayout(
        state.upgrades.oven,
        state.upgrades.saw,
        state.activeMine,
        state.richGoldBonus
      );
      const speed = 1 + (state.upgrades.saw - 1) * 0.2 + (state.upgrades.oven - 1) * 0.2 + (state.upgrades.workers - 2) * 0.15;
      const factor = roomId === 'kesish_2' ? 0.8 : 1.0;
      return Math.round(cratePay * 4.5 * speed * factor * boostMult);
    }
    case 'ombor_1':
    case 'ombor_ext': {
      const baseArb = 210 + (state.shelfLevel - 1) * 35 + state.truckCount * 22;
      const factor = roomId === 'ombor_ext' ? 0.55 : 1.0;
      return Math.round(baseArb * factor * boostMult);
    }
    case 'maydalash_1':
    case 'maydalash_2': {
      const pouchPay = getPouchPayout(
        state.upgrades.pulverizer,
        state.upgrades.crusher,
        state.activeMine,
        state.richGoldBonus
      );
      const speed =
        1 +
        (state.upgrades.crusher - 1) * 0.2 +
        (state.upgrades.pulverizer - 1) * 0.22 +
        (state.upgrades.maydalashWorkers - 2) * 0.15;
      const factor = roomId === 'maydalash_2' ? 0.8 : 1.0;
      return Math.round(pouchPay * 4.2 * speed * factor * boostMult);
    }
    case 'lab_1':
    case 'lab_2': {
      const assayPay = getAssayPayout(
        state.analyzerLevel,
        state.qaqcLevel,
        state.activeMine,
        state.richGoldBonus
      );
      const speed =
        1 +
        (state.qaqcLevel - 1) * 0.2 +
        (state.analyzerLevel - 1) * 0.24 +
        (state.upgrades.labWorkers - 2) * 0.16;
      const factor = roomId === 'lab_2' ? 0.85 : 1.0;
      return Math.round(assayPay * 3.8 * speed * factor * boostMult);
    }
    case 'tamir_ustaxonasi':
      return Math.round((85 + state.mechanicCount * 45) * boostMult);
    case 'razvedka_ofisi':
      return Math.round((95 + state.unlockedMines.length * 55) * boostMult);
  }
}

export function getTotalComplexIncomePer30s(state: GameState): number {
  let total =
    getRoomIncomePer30s(state, 'kon_1') +
    getRoomIncomePer30s(state, 'kesish_1') +
    getRoomIncomePer30s(state, 'maydalash_1') +
    getRoomIncomePer30s(state, 'lab_1');

  if (state.unlockedMines.includes('mis')) total += getRoomIncomePer30s(state, 'kon_mis');
  if (state.unlockedMines.includes('temir')) total += getRoomIncomePer30s(state, 'kon_temir');
  if (state.unlockedBays.includes('kesish_2')) total += getRoomIncomePer30s(state, 'kesish_2');
  if (state.unlockedBays.includes('ombor_ext')) total += getRoomIncomePer30s(state, 'ombor_ext');
  if (state.unlockedBays.includes('maydalash_2')) total += getRoomIncomePer30s(state, 'maydalash_2');
  if (state.unlockedBays.includes('lab_2')) total += getRoomIncomePer30s(state, 'lab_2');

  return Math.round(total);
}
