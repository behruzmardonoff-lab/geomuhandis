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
    benefitTitle: '×2.15 (+115%) ruda qiymati va 2-chi kon oqimi',
    description:
      'Mis porfiri qatlamini ishga tushiradi. Razvedka orqali topilgach, barcha tahlil daromadlari keskin oshadi.',
    supportsRazvedka: true,
  },
  kon_temir: {
    roomId: 'kon_temir',
    mineId: 'temir',
    title: 'Kon #3 (Temir)',
    shortLabel: 'Kon #3 (Temir)',
    cost: MINE_CONFIGS.temir.directBuyCost,
    benefitTitle: '×4.20 (+320%) ruda qiymati va yirik kon quvvati',
    description:
      'Boy temir magnetit konini majmuaga ulaydi va yuqori bosqichli eksport daromadini ochadi.',
    supportsRazvedka: true,
  },
  razvedka_ofisi: {
    roomId: 'razvedka_ofisi',
    bayId: 'razvedka_ofisi',
    title: 'Razvedka ofisi',
    shortLabel: 'Razvedka ofisi',
    cost: 4500,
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
    cost: 4800,
    benefitTitle: 'Kesish va 105°C quritish quvvati ×1.8',
    description:
      'Qo‘shimcha olmosli arra va ikkinchi 105°C sanoat pechini ishga tushirib, kern oqimini tezlatadi.',
  },
  ombor_ext: {
    roomId: 'ombor_ext',
    bayId: 'ombor_ext',
    title: 'Ombor kengaytma',
    shortLabel: 'Ombor kengaytma',
    cost: 3800,
    benefitTitle: '+32 arxiv sig‘imi va Arbitraj mukofoti +35%',
    description:
      'Qo‘shimcha kobalt va eman javonlar majmuasi. Ko‘proq 1/2 kern hamda dublikat saqlab, arbitraj to‘lovlarini oshiradi.',
  },
  maydalash_2: {
    roomId: 'maydalash_2',
    bayId: 'maydalash_2',
    title: 'Maydalash #2',
    shortLabel: 'Maydalash #2',
    cost: 6500,
    benefitTitle: '2–3 mm va 0.074 mm kukunlash quvvati ×1.8',
    description:
      'Ikkinchi jag‘li maydalagich, bo‘lgich va halqali tegirmon liniyasini ulab, Laboratoriyani uzluksiz kukun bilan ta’minlaydi.',
  },
  geologlar_xonasi: {
    roomId: 'geologlar_xonasi',
    bayId: 'geologlar_xonasi',
    title: 'Geologlar xonasi',
    shortLabel: 'Geologlar xonasi',
    cost: 8000,
    benefitTitle: 'Geolog XP tezlashuvi, QA/QC +4% aniqlik va Mis razvedkasi kaliti',
    description:
      'Bosh geologlar shtabi. Laboratoriya aniqligini oshiradi, xato jarimalarini kamaytiradi va Mis koni razvedkasini ochishga yo‘l beradi.',
  },
  tamir_ustaxonasi: {
    roomId: 'tamir_ustaxonasi',
    bayId: 'tamir_ustaxonasi',
    title: 'Ta’mir ustaxonasi',
    shortLabel: 'Ta’mir ustaxonasi',
    cost: 6000,
    benefitTitle: '+1 Ta’mirlovchi usta, 2× avto-ta’mir va −25% texnik xarajat',
    description:
      'Mexanika va ehtiyot qismlar sexi. Darhol bitta malakali ustani ishga oladi va texnik xizmat xarajatini 25% kamaytiradi.',
  },
  lab_2: {
    roomId: 'lab_2',
    bayId: 'lab_2',
    title: 'Lab #2',
    shortLabel: 'Lab #2',
    cost: 12000,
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
    case 'lab_eritish':
    case 'lab_tahlil':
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
    case 'geologlar_xonasi':
    case 'tamir_ustaxonasi':
    case 'lab_2':
      return state.unlockedBays.includes(roomId);
  }
}

export const COMPLEX_ROOM_ORDER: ComplexRoomId[] = [
  'kesish_1',
  'maydalash_1',
  'geologlar_xonasi',
  'ombor_1',
  'tamir_ustaxonasi',
  'lab_eritish',
  'lab_tahlil',
];

export function getUnlockedInspectableRooms(state: GameState): ComplexRoomId[] {
  return COMPLEX_ROOM_ORDER.filter((id) => isComplexRoomUnlocked(state, id));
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
    case 'geologlar_xonasi':
    case 'lab_eritish':
    case 'lab_tahlil':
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
      let m = 1.0 + Math.max(0, state.rigSlots - 1) * 0.36;
      if (state.unlockedMines.includes('mis')) m += 0.35;
      if (state.unlockedMines.includes('temir')) m += 0.5;
      return m;
    }
    case 'kesish':
      return 1.0 + Math.max(0, state.sawSlots - 1) * 0.42;
    case 'ombor':
      return 1.0 + Math.max(0, state.rackSlots - 2) * 0.16;
    case 'maydalash':
      return (
        1.0 +
        Math.max(0, state.crusherSlots - 1) * 0.32 +
        Math.max(0, state.pulverizerSlots - 1) * 0.32
      );
    case 'lab':
      return (
        1.0 +
        Math.max(0, state.furnaceSlots - 1) * 0.36 +
        Math.max(0, state.analyzerSlots - 1) * 0.42
      );
  }
}

export function getRoomStarRating(state: GameState, roomId: ComplexRoomId): number {
  switch (roomId) {
    case 'kon_1':
    case 'kon_mis':
    case 'kon_temir': {
      const targetMine: MineType =
        roomId === 'kon_mis' ? 'mis' : roomId === 'kon_temir' ? 'temir' : 'oltin';
      const slotsForMine = state.mineRigSlots?.[targetMine] ?? state.rigSlots;
      const score =
        slotsForMine +
        state.rigLevel +
        state.markingLevel +
        (state.upgrades.konWorkers - 1) +
        (state.unlockedMines.length - 1);
      return Math.min(5, Math.max(1, Math.floor(score / 2)));
    }
    case 'kesish_1':
    case 'kesish_2': {
      const score =
        state.upgrades.saw +
        state.upgrades.oven +
        (state.upgrades.workers - 1) +
        Math.max(0, state.sawSlots - 1);
      return Math.min(5, Math.max(1, Math.floor(score / 2)));
    }
    case 'ombor_1':
    case 'ombor_ext': {
      const score =
        state.shelfLevel +
        state.truckCount +
        (state.upgrades.omborWorkers - 1) +
        Math.max(0, state.rackSlots - 2);
      return Math.min(5, Math.max(1, Math.floor(score / 2)));
    }
    case 'maydalash_1':
    case 'maydalash_2': {
      const score =
        state.upgrades.crusher +
        state.upgrades.pulverizer +
        (state.upgrades.maydalashWorkers - 1) +
        Math.max(0, state.crusherSlots - 1) +
        Math.max(0, state.pulverizerSlots - 1);
      return Math.min(5, Math.max(1, Math.floor(score / 2)));
    }
    case 'geologlar_xonasi': {
      const score = state.geologistCount + state.geologistLevel + state.qaqcLevel;
      return Math.min(5, Math.max(1, Math.floor(score / 2)));
    }
    case 'lab_eritish': {
      const score =
        state.furnaceLevel +
        state.furnaceSlots +
        (state.upgrades.furnaceWorkers - 1) +
        state.qaqcLevel;
      return Math.min(5, Math.max(1, Math.floor(score / 2)));
    }
    case 'lab_tahlil':
    case 'lab_1':
    case 'lab_2': {
      const score =
        state.qaqcLevel +
        state.analyzerLevel +
        state.analyzerSlots +
        (state.upgrades.labWorkers - 1);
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
      const slotsForMine = state.mineRigSlots?.[mine] ?? state.rigSlots;
      const boxPay = getCoreBoxPayout(state.markingLevel, mine, state.richGoldBonus);
      const cyclesPer30s =
        4.2 *
        (1 +
          Math.max(0, slotsForMine - 1) * 0.36 +
          Math.max(0, state.rigLevel - 1) * 0.22 +
          (state.upgrades.konWorkers - 2) * 0.16) *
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
      const speed =
        (1 +
          (state.upgrades.saw - 1) * 0.2 +
          (state.upgrades.oven - 1) * 0.2 +
          (state.upgrades.workers - 2) * 0.15) *
        getStageBayMultiplier(state, 'kesish');
      return Math.round(cratePay * 4.5 * speed * boostMult);
    }
    case 'ombor_1':
    case 'ombor_ext': {
      const baseArb =
        (210 + (state.shelfLevel - 1) * 35 + state.truckCount * 22 + Math.max(0, state.rackSlots - 2) * 45) *
        getStageBayMultiplier(state, 'ombor');
      return Math.round(baseArb * boostMult);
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
        (1 +
          (state.upgrades.crusher - 1) * 0.2 +
          (state.upgrades.pulverizer - 1) * 0.22 +
          (state.upgrades.maydalashWorkers - 2) * 0.15) *
        getStageBayMultiplier(state, 'maydalash');
      return Math.round(pouchPay * 4.2 * speed * boostMult);
    }
    case 'geologlar_xonasi': {
      const qaBonus = (state.geologistCount * 55 + state.geologistLevel * 38 + state.qaqcLevel * 28);
      return Math.round(qaBonus * boostMult);
    }
    case 'lab_eritish': {
      const assayPay = getAssayPayout(
        state.analyzerLevel,
        state.qaqcLevel,
        state.activeMine,
        state.richGoldBonus,
        state.furnaceLevel
      );
      const speed =
        (1 +
          (state.furnaceLevel - 1) * 0.22 +
          (state.upgrades.furnaceWorkers - 2) * 0.16) *
        (1 + Math.max(0, state.furnaceSlots - 1) * 0.42);
      return Math.round(assayPay * 1.9 * speed * boostMult);
    }
    case 'lab_tahlil':
    case 'lab_1':
    case 'lab_2': {
      const assayPay = getAssayPayout(
        state.analyzerLevel,
        state.qaqcLevel,
        state.activeMine,
        state.richGoldBonus,
        state.furnaceLevel
      );
      const speed =
        (1 +
          (state.qaqcLevel - 1) * 0.2 +
          (state.analyzerLevel - 1) * 0.24 +
          (state.upgrades.labWorkers - 2) * 0.16) *
        (1 + Math.max(0, state.analyzerSlots - 1) * 0.48);
      return Math.round(assayPay * 2.6 * speed * boostMult);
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
    getRoomIncomePer30s(state, 'lab_eritish') +
    getRoomIncomePer30s(state, 'lab_tahlil');

  if (state.unlockedMines.includes('mis')) total += getRoomIncomePer30s(state, 'kon_mis');
  if (state.unlockedMines.includes('temir')) total += getRoomIncomePer30s(state, 'kon_temir');

  return Math.round(total);
}
