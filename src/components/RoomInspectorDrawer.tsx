import { useEffect, useState } from 'react';
import {
  getRoomIncomePer30s,
  getRoomStarRating,
} from '../game/bays';
import { getMechanicHireCost, MAX_MECHANICS } from '../game/economy';
import {
  formatMoney,
  getAnalyzerSlotCost,
  getAnalyzerUpgradeCost,
  getCrusherSlotCost,
  getCrusherUpgradeCost,
  getErrorPenaltyReductionPct,
  getExpectedQaqcAccuracy,
  getFurnaceSlotCost,
  getFurnaceUpgradeCost,
  getFurnaceWorkerUpgradeCost,
  getGeologistHireCost,
  getGeologistUpgradeCost,
  getGeologistXpThreshold,
  getKonWorkerUpgradeCost,
  getLabWorkerUpgradeCost,
  getMarkingUpgradeCost,
  getMaydalashWorkerUpgradeCost,
  getOmborWorkerUpgradeCost,
  getOvenUpgradeCost,
  getPulverizerSlotCost,
  getPulverizerUpgradeCost,
  getQaqcUpgradeCost,
  getRackSlotCost,
  getRigLevelUpgradeCost,
  getRigSlotCost,
  getSawSlotCost,
  getSawUpgradeCost,
  getShelfCapacity,
  getShelfUpgradeCost,
  getTruckUpgradeCost,
  getWorkerUpgradeCost,
  isOmborFull,
  MAX_ANALYZER_SLOTS,
  MAX_CRUSHER_SLOTS,
  MAX_FURNACE_SLOTS,
  MAX_GEOLOGISTS,
  MAX_PULVERIZER_SLOTS,
  MAX_RACK_SLOTS,
  MAX_RIG_SLOTS,
  MAX_SAW_SLOTS,
  MAX_VISIBLE_WORKERS,
  MINE_CONFIGS,
} from '../game/state';
import {
  evaluateUnlockConditions,
  getNextAnalyzerSlotTargetId,
  getNextCrusherSlotTargetId,
  getNextFurnaceSlotTargetId,
  getNextPulverizerSlotTargetId,
  getNextRackSlotTargetId,
  getNextRigSlotTargetId,
  getNextSawSlotTargetId,
  type UnlockEvaluation,
} from '../game/unlockRules';
import type { AssayReport, ComplexRoomId, GameState, MineType, StageId } from '../game/types';
import { UnlockChecklist } from './UnlockChecklist';

interface RoomInspectorDrawerProps {
  open: boolean;
  roomId: ComplexRoomId | null;
  state: GameState;
  lastAssay?: AssayReport | null;
  onClose: () => void;
  onPrevRoom: () => void;
  onNextRoom: () => void;
  onOpenMiniGame: (stage: StageId) => void;
  onRequestUnlockBay: (roomId: ComplexRoomId) => void;
  onBuyRigSlot: () => void;
  onUpgradeRig: () => void;
  onUpgradeMarking: () => void;
  onAddKonWorker: () => void;
  onSelectMine: (mine: MineType) => void;
  onOpenRazvedka: () => void;
  onUpgradeSaw: () => void;
  onBuySawSlot: () => void;
  onUpgradeOven: () => void;
  onAddWorker: () => void;
  onUpgradeCrusher: () => void;
  onBuyCrusherSlot: () => void;
  onUpgradePulverizer: () => void;
  onBuyPulverizerSlot: () => void;
  onAddMaydalashWorker: () => void;
  onUpgradeShelf: () => void;
  onBuyRackSlot: () => void;
  onTriggerArbitration: () => void;
  onAddOmborWorker: () => void;
  onBuyTruck: () => void;
  onHireGeologist: () => void;
  onUpgradeGeologist: () => void;
  onUpgradeFurnace: () => void;
  onBuyFurnaceSlot: () => void;
  onAddFurnaceWorker: () => void;
  onUpgradeQaqc: () => void;
  onUpgradeAnalyzer: () => void;
  onBuyAnalyzerSlot: () => void;
  onAddLabWorker: () => void;
  onHireMechanic: () => void;
}

interface StationCardSpec {
  id: string;
  name: string;
  badge: string;
  subLabel: string;
  icon: 'rig' | 'mark' | 'mine' | 'saw' | 'oven' | 'crusher' | 'splitter' | 'pulverizer' | 'shelf' | 'arbitraj' | 'truck' | 'qaqc' | 'analyzer' | 'bay' | 'mechanic';
  actionLabel: string;
  cost: number | null;
  canAct: boolean;
  highlight?: boolean;
  unlockEval?: UnlockEvaluation | null;
  onTrigger: () => void;
}

const ROOM_TITLES: Record<ComplexRoomId, string> = {
  kon_1: 'Kon #1 (Oltin)',
  kon_mis: 'Kon #2 (Mis)',
  kon_temir: 'Kon #3 (Temir)',
  razvedka_ofisi: 'Razvedka ofisi',
  kesish_1: 'Kesish va Quritish #1',
  kesish_2: 'Kesish va Quritish #2',
  ombor_1: 'Markaziy Omborxona',
  ombor_ext: 'Ombor kengaytmasi #2',
  maydalash_1: 'Maydalash sexi #1',
  maydalash_2: 'Maydalash sexi #2',
  geologlar_xonasi: 'Geologlar xonasi',
  tamir_ustaxonasi: 'Ta’mir ustaxonasi',
  lab_eritish: 'Eritish xonasi (Lab)',
  lab_tahlil: 'Tahlil xonasi (Lab)',
  lab_1: 'Laboratoriya #1',
  lab_2: 'Laboratoriya #2',
};

function StationSvgIcon({ kind }: { kind: StationCardSpec['icon'] }) {
  switch (kind) {
    case 'rig':
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5 text-yellow-300" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M12 3l5 15H7L12 3z" strokeLinejoin="round" />
          <path d="M12 7v14M5 20h14" strokeLinecap="round" />
        </svg>
      );
    case 'mark':
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5 text-amber-300" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="4" y="6" width="16" height="12" rx="2" />
          <path d="M8 10h8M8 14h5" strokeLinecap="round" />
        </svg>
      );
    case 'mine':
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5 text-orange-300" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M3 19l6-11 4 6 3-4 5 9H3z" strokeLinejoin="round" />
        </svg>
      );
    case 'saw':
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5 text-yellow-300" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="12" cy="12" r="7" />
          <circle cx="12" cy="12" r="2.2" />
          <path d="M12 3v2M12 19v2M3 12h2M19 12h2" strokeLinecap="round" />
        </svg>
      );
    case 'oven':
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5 text-orange-400" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="4" y="5" width="16" height="15" rx="2" />
          <path d="M9 15c0-2 1.5-3 3-4.5 1.5 1.5 3 2.5 3 4.5a3 3 0 0 1-6 0z" />
        </svg>
      );
    case 'crusher':
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5 text-amber-300" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M4 5h16l-3 8H7L4 5z" strokeLinejoin="round" />
          <path d="M8 13v6h8v-6" strokeLinejoin="round" />
        </svg>
      );
    case 'splitter':
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5 text-sky-300" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M12 4v6m0 0l-6 8m6-8l6 8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'pulverizer':
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5 text-teal-300" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="12" cy="12" r="7" />
          <circle cx="12" cy="12" r="3.5" />
        </svg>
      );
    case 'shelf':
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5 text-sky-300" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M4 5h16v14H4zM4 10h16M4 15h16" />
        </svg>
      );
    case 'arbitraj':
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5 text-amber-300" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M12 4v16M6 8h12M5 8l-2 5h4l-2-5zm14 0l-2 5h4l-2-5z" strokeLinejoin="round" />
        </svg>
      );
    case 'truck':
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5 text-yellow-300" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="2" y="7" width="12" height="9" rx="1" />
          <path d="M14 10h4l3 3v3h-7v-6z" strokeLinejoin="round" />
          <circle cx="6.5" cy="17.5" r="1.8" />
          <circle cx="17.5" cy="17.5" r="1.8" />
        </svg>
      );
    case 'qaqc':
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5 text-emerald-300" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M9 3h6M10 3v6l-5 8a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3l-5-8V3" strokeLinejoin="round" />
        </svg>
      );
    case 'analyzer':
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5 text-teal-300" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="3" y="5" width="18" height="14" rx="2" />
          <path d="M7 13l2.5-3 3 4 2.5-3 2 2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'mechanic':
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5 text-amber-300" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L4 17l3 3 5.3-5.3a4 4 0 0 0 5.4-5.4l-2.3 2.3-2.4-2.4 2.3-2.3z" strokeLinejoin="round" />
        </svg>
      );
    case 'bay':
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5 text-amber-200" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M4 9l8-5 8 5v10H4V9z" strokeLinejoin="round" />
          <path d="M12 11v6M9 14h6" strokeLinecap="round" />
        </svg>
      );
  }
}

export function RoomInspectorDrawer({
  open,
  roomId,
  state,
  lastAssay,
  onClose,
  onPrevRoom,
  onNextRoom,
  onOpenMiniGame,
  onRequestUnlockBay,
  onBuyRigSlot,
  onUpgradeRig,
  onUpgradeMarking,
  onAddKonWorker,
  onSelectMine,
  onOpenRazvedka,
  onUpgradeSaw,
  onBuySawSlot,
  onUpgradeOven,
  onAddWorker,
  onUpgradeCrusher,
  onBuyCrusherSlot,
  onUpgradePulverizer,
  onBuyPulverizerSlot,
  onAddMaydalashWorker,
  onUpgradeShelf,
  onBuyRackSlot,
  onTriggerArbitration,
  onAddOmborWorker,
  onBuyTruck,
  onHireGeologist,
  onUpgradeGeologist,
  onUpgradeFurnace,
  onBuyFurnaceSlot,
  onAddFurnaceWorker,
  onUpgradeQaqc,
  onUpgradeAnalyzer,
  onBuyAnalyzerSlot,
  onAddLabWorker,
  onHireMechanic,
}: RoomInspectorDrawerProps) {
  void onRequestUnlockBay;
  const [selectedIdx, setSelectedIdx] = useState(0);

  useEffect(() => {
    setSelectedIdx(0);
  }, [roomId]);

  if (!open || !roomId) return null;

  const tierTag = (lvl: number) => (lvl >= 5 ? `D${lvl} ★` : lvl >= 3 ? `D${lvl} ◆` : `D${lvl}`);

  const stars = getRoomStarRating(state, roomId);
  const income30s = getRoomIncomePer30s(state, roomId);
  const roomMine: MineType | undefined =
    roomId === 'kon_mis' ? 'mis' : roomId === 'kon_temir' ? 'temir' : roomId === 'kon_1' ? 'oltin' : undefined;

  // Build Staff Info & Station Cards for the active room
  let staffRole = 'Sex operatorlari';
  let staffCount = 2;
  let staffMax = MAX_VISIBLE_WORKERS;
  let staffEfficiencyPct = 100;
  let staffHireCost = 0;
  let onHireStaff = onAddWorker;
  let staffBtnLabel = 'Ishchi +';
  let miniGameStage: StageId = 'kesish';

  let cards: StationCardSpec[] = [];

  if (roomId === 'kon_1' || roomId === 'kon_mis' || roomId === 'kon_temir') {
    const targetMine: MineType = roomMine ?? 'oltin';
    const slotsForMine = state.mineRigSlots?.[targetMine] ?? state.rigSlots;
    const drillLvlForMine = state.mineRigLevels?.[targetMine] ?? state.rigLevel;
    const rigSlotCost = getRigSlotCost(slotsForMine);
    const rigSlotsAtMax = slotsForMine >= MAX_RIG_SLOTS;
    const rigNextTarget = !rigSlotsAtMax ? getNextRigSlotTargetId(slotsForMine) : null;
    const rigSlotEval = rigNextTarget ? evaluateUnlockConditions(state, rigNextTarget) : null;
    const rigLevelCost = getRigLevelUpgradeCost(drillLvlForMine);
    const markCost = getMarkingUpgradeCost(state.markingLevel);
    const isThisMineActive = state.activeMine === targetMine;

    staffRole = 'Tog‘-kon geologlari';
    staffCount = state.upgrades.konWorkers;
    staffEfficiencyPct = 100 + (staffCount - 2) * 18 + Math.max(0, slotsForMine - 1) * 36;
    staffHireCost = getKonWorkerUpgradeCost(staffCount);
    onHireStaff = onAddKonWorker;
    miniGameStage = 'kon';

    cards = [
      {
        id: 'rig_level',
        name: 'Burg‘u',
        badge: tierTag(drillLvlForMine),
        subLabel: 'Kern qazish',
        icon: 'rig',
        actionLabel: `Burg‘u daraja oshirish (${formatMoney(rigLevelCost)})`,
        cost: rigLevelCost,
        canAct: state.cash >= rigLevelCost,
        onTrigger: onUpgradeRig,
      },
      {
        id: 'rig_slot',
        name: 'Burg‘u +',
        badge: rigSlotsAtMax
          ? `${slotsForMine}/${MAX_RIG_SLOTS}`
          : rigSlotEval?.allMet
            ? `${slotsForMine}/${MAX_RIG_SLOTS}`
            : `🔒 ${slotsForMine}/${MAX_RIG_SLOTS}`,
        subLabel: rigSlotsAtMax ? 'Barcha slot faol' : 'Qo‘shimcha burg‘u',
        icon: 'bay',
        actionLabel: rigSlotsAtMax
          ? 'Maksimal burg‘u o‘rnatilgan'
          : rigSlotEval?.allMet
            ? `Ochish (${formatMoney(rigSlotCost)})`
            : 'Shartlar bajarilmagan',
        cost: rigSlotsAtMax ? null : rigSlotCost,
        canAct: !rigSlotsAtMax && Boolean(rigSlotEval?.allMet),
        highlight: !rigSlotsAtMax && Boolean(rigSlotEval?.allMet),
        unlockEval: rigSlotEval,
        onTrigger: onBuyRigSlot,
      },
      {
        id: 'mark',
        name: 'Markirovka',
        badge: tierTag(state.markingLevel),
        subLabel: 'Hujjatlashtirish',
        icon: 'mark',
        actionLabel: `Daraja oshirish (${formatMoney(markCost)})`,
        cost: markCost,
        canAct: state.cash >= markCost,
        onTrigger: onUpgradeMarking,
      },
      {
        id: 'mine',
        name: MINE_CONFIGS[targetMine].label,
        badge: isThisMineActive ? 'Faol' : 'Tanlash',
        subLabel: `×${MINE_CONFIGS[targetMine].payoutMult.toFixed(2)} qiymat`,
        icon: 'mine',
        actionLabel: isThisMineActive ? 'Razvedka oynasi' : `${MINE_CONFIGS[targetMine].label} koniga o‘tish`,
        cost: null,
        canAct: true,
        highlight: !isThisMineActive,
        onTrigger: () => {
          if (isThisMineActive) {
            onOpenRazvedka();
          } else {
            onSelectMine(targetMine);
          }
        },
      },
    ];
  } else if (roomId === 'kesish_1' || roomId === 'kesish_2') {
    staffRole = 'Arra va pech operatorlari';
    staffCount = state.upgrades.workers;
    staffEfficiencyPct = 100 + (staffCount - 2) * 18 + (state.sawSlots - 1) * 42;
    staffHireCost = getWorkerUpgradeCost(staffCount);
    onHireStaff = onAddWorker;
    miniGameStage = 'kesish';

    const sawCost = getSawUpgradeCost(state.upgrades.saw);
    const sawSlotCost = getSawSlotCost(state.sawSlots);
    const sawAtMax = state.sawSlots >= MAX_SAW_SLOTS;
    const sawNextTarget = !sawAtMax ? getNextSawSlotTargetId(state.sawSlots) : null;
    const sawSlotEval = sawNextTarget ? evaluateUnlockConditions(state, sawNextTarget) : null;
    const ovenCost = getOvenUpgradeCost(state.upgrades.oven);

    cards = [
      {
        id: 'saw',
        name: 'Arra',
        badge: tierTag(state.upgrades.saw),
        subLabel: '1/2 kern kesish',
        icon: 'saw',
        actionLabel: `Arra daraja oshirish (${formatMoney(sawCost)})`,
        cost: sawCost,
        canAct: state.cash >= sawCost,
        onTrigger: onUpgradeSaw,
      },
      {
        id: 'saw_slot',
        name: 'Arra +',
        badge: sawAtMax
          ? `${state.sawSlots}/${MAX_SAW_SLOTS}`
          : sawSlotEval?.allMet
            ? `${state.sawSlots}/${MAX_SAW_SLOTS}`
            : `🔒 ${state.sawSlots}/${MAX_SAW_SLOTS}`,
        subLabel: sawAtMax ? 'Barcha slot faol' : 'Qo‘shimcha arra',
        icon: 'bay',
        actionLabel: sawAtMax
          ? 'Maksimal arra o‘rnatilgan'
          : sawSlotEval?.allMet
            ? `Ochish (${formatMoney(sawSlotCost)})`
            : 'Shartlar bajarilmagan',
        cost: sawAtMax ? null : sawSlotCost,
        canAct: !sawAtMax && Boolean(sawSlotEval?.allMet),
        highlight: !sawAtMax && Boolean(sawSlotEval?.allMet),
        unlockEval: sawSlotEval,
        onTrigger: onBuySawSlot,
      },
      {
        id: 'oven',
        name: '105°C Pech',
        badge: tierTag(state.upgrades.oven),
        subLabel: '1 ta umumiy pech',
        icon: 'oven',
        actionLabel: `Pech daraja oshirish (${formatMoney(ovenCost)})`,
        cost: ovenCost,
        canAct: state.cash >= ovenCost,
        onTrigger: onUpgradeOven,
      },
    ];
  } else if (roomId === 'ombor_1' || roomId === 'ombor_ext') {
    staffRole = 'Ombor va Yuk Qabul logistlari';
    staffCount = state.upgrades.omborWorkers;
    staffEfficiencyPct = 100 + (staffCount - 2) * 18 + Math.max(0, state.rackSlots - 2) * 16;
    staffHireCost = getOmborWorkerUpgradeCost(staffCount);
    onHireStaff = onAddOmborWorker;
    miniGameStage = 'ombor';

    const rackSlotCost = getRackSlotCost(state.rackSlots);
    const rackAtMax = state.rackSlots >= MAX_RACK_SLOTS;
    const rackNextTarget = !rackAtMax ? getNextRackSlotTargetId(state.rackSlots) : null;
    const rackSlotEval = rackNextTarget ? evaluateUnlockConditions(state, rackNextTarget) : null;
    const shelfCost = getShelfUpgradeCost(state.shelfLevel);
    const truckCost = getTruckUpgradeCost(state.truckCount);
    const totalCap = getShelfCapacity(state.shelfLevel, state.rackSlots);

    cards = [
      {
        id: 'rack_slot',
        name: 'Stelaj +',
        badge: rackAtMax
          ? `${state.rackSlots}/${MAX_RACK_SLOTS}`
          : rackSlotEval?.allMet
            ? `${state.rackSlots}/${MAX_RACK_SLOTS}`
            : `🔒 ${state.rackSlots}/${MAX_RACK_SLOTS}`,
        subLabel: rackAtMax ? 'To‘liq' : '+14 sig‘im',
        icon: 'bay',
        actionLabel: rackAtMax
          ? 'Barcha stelajlar o‘rnatilgan'
          : rackSlotEval?.allMet
            ? `Ochish (${formatMoney(rackSlotCost)})`
            : 'Shartlar bajarilmagan',
        cost: rackAtMax ? null : rackSlotCost,
        canAct: !rackAtMax && Boolean(rackSlotEval?.allMet),
        highlight: !rackAtMax && Boolean(rackSlotEval?.allMet),
        unlockEval: rackSlotEval,
        onTrigger: onBuyRackSlot,
      },
      {
        id: 'shelf',
        name: 'Javonlar',
        badge: tierTag(state.shelfLevel),
        subLabel: `Sig‘im ${state.coresStored}/${totalCap}`,
        icon: 'shelf',
        actionLabel: `Javon daraja oshirish (${formatMoney(shelfCost)})`,
        cost: shelfCost,
        canAct: state.cash >= shelfCost,
        onTrigger: onUpgradeShelf,
      },
      {
        id: 'arbitraj',
        name: 'Arbitraj',
        badge: state.arbitrationPending ? 'Tayyor!' : `${Math.ceil(state.arbitrationCooldown)}s`,
        subLabel: 'Obro‘ + XP',
        icon: 'arbitraj',
        actionLabel: state.arbitrationPending
          ? '⚖ Arbitraj tekshiruvini boshlash'
          : `Arbitraj kutilmoqda (${Math.ceil(state.arbitrationCooldown)}s)`,
        cost: null,
        canAct: state.arbitrationPending,
        highlight: state.arbitrationPending,
        onTrigger: onTriggerArbitration,
      },
      {
        id: 'truck',
        name: 'Yuk mash.',
        badge: `${state.truckCount} ta`,
        subLabel: `Navb. ${state.pendingLogistics}`,
        icon: 'truck',
        actionLabel: `Yuk mashinasi + (${formatMoney(truckCost)})`,
        cost: truckCost,
        canAct: state.cash >= truckCost,
        onTrigger: onBuyTruck,
      },
    ];
  } else if (roomId === 'maydalash_1' || roomId === 'maydalash_2') {
    staffRole = `Maydalash · Bo‘lgich (${state.duplicateCount} dub.)`;
    staffCount = state.upgrades.maydalashWorkers;
    staffEfficiencyPct =
      100 +
      (staffCount - 2) * 18 +
      (state.crusherSlots - 1) * 32 +
      (state.pulverizerSlots - 1) * 32;
    staffHireCost = getMaydalashWorkerUpgradeCost(staffCount);
    onHireStaff = onAddMaydalashWorker;
    miniGameStage = 'maydalash';

    const crusherCost = getCrusherUpgradeCost(state.upgrades.crusher);
    const crusherSlotCost = getCrusherSlotCost(state.crusherSlots);
    const crusherAtMax = state.crusherSlots >= MAX_CRUSHER_SLOTS;
    const crusherNextTarget = !crusherAtMax ? getNextCrusherSlotTargetId(state.crusherSlots) : null;
    const crusherSlotEval = crusherNextTarget ? evaluateUnlockConditions(state, crusherNextTarget) : null;

    const pulvCost = getPulverizerUpgradeCost(state.upgrades.pulverizer);
    const pulvSlotCost = getPulverizerSlotCost(state.pulverizerSlots);
    const pulvAtMax = state.pulverizerSlots >= MAX_PULVERIZER_SLOTS;
    const pulvNextTarget = !pulvAtMax ? getNextPulverizerSlotTargetId(state.pulverizerSlots) : null;
    const pulvSlotEval = pulvNextTarget ? evaluateUnlockConditions(state, pulvNextTarget) : null;

    cards = [
      {
        id: 'crusher',
        name: '2–3 mm',
        badge: tierTag(state.upgrades.crusher),
        subLabel: 'Chap · Daraja',
        icon: 'crusher',
        actionLabel: `2–3 mm daraja oshirish (${formatMoney(crusherCost)})`,
        cost: crusherCost,
        canAct: state.cash >= crusherCost,
        onTrigger: onUpgradeCrusher,
      },
      {
        id: 'crusher_slot',
        name: 'Mayd. +',
        badge: crusherAtMax
          ? `${state.crusherSlots}/${MAX_CRUSHER_SLOTS}`
          : crusherSlotEval?.allMet
            ? `${state.crusherSlots}/${MAX_CRUSHER_SLOTS}`
            : `🔒 ${state.crusherSlots}/${MAX_CRUSHER_SLOTS}`,
        subLabel: crusherAtMax ? 'To‘liq' : 'Chap slot',
        icon: 'bay',
        actionLabel: crusherAtMax
          ? 'Chap maydalagichlar to‘liq'
          : crusherSlotEval?.allMet
            ? `Ochish (${formatMoney(crusherSlotCost)})`
            : 'Shartlar bajarilmagan',
        cost: crusherAtMax ? null : crusherSlotCost,
        canAct: !crusherAtMax && Boolean(crusherSlotEval?.allMet),
        highlight: !crusherAtMax && Boolean(crusherSlotEval?.allMet),
        unlockEval: crusherSlotEval,
        onTrigger: onBuyCrusherSlot,
      },
      {
        id: 'pulverizer',
        name: '0.074 mm',
        badge: tierTag(state.upgrades.pulverizer),
        subLabel: 'O‘ng · Daraja',
        icon: 'pulverizer',
        actionLabel: `0.074 mm daraja oshirish (${formatMoney(pulvCost)})`,
        cost: pulvCost,
        canAct: state.cash >= pulvCost,
        onTrigger: onUpgradePulverizer,
      },
      {
        id: 'pulverizer_slot',
        name: 'Kukun. +',
        badge: pulvAtMax
          ? `${state.pulverizerSlots}/${MAX_PULVERIZER_SLOTS}`
          : pulvSlotEval?.allMet
            ? `${state.pulverizerSlots}/${MAX_PULVERIZER_SLOTS}`
            : `🔒 ${state.pulverizerSlots}/${MAX_PULVERIZER_SLOTS}`,
        subLabel: pulvAtMax ? 'To‘liq' : 'O‘ng slot',
        icon: 'bay',
        actionLabel: pulvAtMax
          ? 'O‘ng kukunlagichlar to‘liq'
          : pulvSlotEval?.allMet
            ? `Ochish (${formatMoney(pulvSlotCost)})`
            : 'Shartlar bajarilmagan',
        cost: pulvAtMax ? null : pulvSlotCost,
        canAct: !pulvAtMax && Boolean(pulvSlotEval?.allMet),
        highlight: !pulvAtMax && Boolean(pulvSlotEval?.allMet),
        unlockEval: pulvSlotEval,
        onTrigger: onBuyPulverizerSlot,
      },
    ];
  } else if (roomId === 'geologlar_xonasi') {
    const geologUnlocked = state.unlockedBays.includes('geologlar_xonasi');
    const expectedAcc = getExpectedQaqcAccuracy(
      state.qaqcLevel,
      state.geologistCount,
      state.geologistLevel,
      geologUnlocked
    );
    const penaltyRedPct = getErrorPenaltyReductionPct(state.geologistCount, state.geologistLevel);
    const geoHireCost = getGeologistHireCost(state.geologistCount);
    const geoAtMax = state.geologistCount >= MAX_GEOLOGISTS;
    const geoLvlCost = getGeologistUpgradeCost(state.geologistLevel);
    const qaqcCost = getQaqcUpgradeCost(state.qaqcLevel);

    staffRole = `Bosh geologlar · Jarima −${penaltyRedPct}%`;
    staffCount = state.geologistCount;
    staffMax = MAX_GEOLOGISTS;
    staffEfficiencyPct = Math.round(expectedAcc);
    staffHireCost = geoHireCost;
    onHireStaff = onHireGeologist;
    staffBtnLabel = 'Geolog +';
    miniGameStage = 'lab';

    cards = [
      {
        id: 'geolog_hire',
        name: 'Geolog +',
        badge: `${state.geologistCount}/${MAX_GEOLOGISTS}`,
        subLabel: `+${state.geologistCount * 15}% XP tezlik`,
        icon: 'mark',
        actionLabel: geoAtMax
          ? 'Maksimal geolog yollangan'
          : `Geolog + yollash (${formatMoney(geoHireCost)})`,
        cost: geoAtMax ? null : geoHireCost,
        canAct: !geoAtMax && state.cash >= geoHireCost,
        highlight: !geoAtMax && state.cash >= geoHireCost,
        onTrigger: onHireGeologist,
      },
      {
        id: 'geolog_lvl',
        name: 'Trening',
        badge: `G${state.geologistLevel}`,
        subLabel: `XP +40% · ${expectedAcc}%`,
        icon: 'mine',
        actionLabel: `Geolog malaka oshirish (${formatMoney(geoLvlCost)})`,
        cost: geoLvlCost,
        canAct: state.cash >= geoLvlCost,
        onTrigger: onUpgradeGeologist,
      },
      {
        id: 'qaqc_geo',
        name: 'QA/QC',
        badge: tierTag(state.qaqcLevel),
        subLabel: 'Standart/Blank',
        icon: 'qaqc',
        actionLabel: `QA/QC darajasi (${formatMoney(qaqcCost)})`,
        cost: qaqcCost,
        canAct: state.cash >= qaqcCost,
        onTrigger: onUpgradeQaqc,
      },
    ];
  } else if (roomId === 'lab_eritish') {
    staffRole = 'Eritish pechi operatorlari';
    staffCount = state.upgrades.furnaceWorkers;
    staffEfficiencyPct =
      100 + (staffCount - 2) * 18 + Math.max(0, state.furnaceSlots - 1) * 36;
    staffHireCost = getFurnaceWorkerUpgradeCost(staffCount);
    onHireStaff = onAddFurnaceWorker;
    staffBtnLabel = 'Operator +';
    miniGameStage = 'lab';

    const furnaceCost = getFurnaceUpgradeCost(state.furnaceLevel);
    const furnaceSlotCost = getFurnaceSlotCost(state.furnaceSlots);
    const furnaceAtMax = state.furnaceSlots >= MAX_FURNACE_SLOTS;
    const furnaceNextTarget = !furnaceAtMax ? getNextFurnaceSlotTargetId(state.furnaceSlots) : null;
    const furnaceSlotEval = furnaceNextTarget ? evaluateUnlockConditions(state, furnaceNextTarget) : null;
    const qaqcCost = getQaqcUpgradeCost(state.qaqcLevel);

    cards = [
      {
        id: 'furnace',
        name: 'Eritish pechi',
        badge: tierTag(state.furnaceLevel),
        subLabel: '1100°C eritish',
        icon: 'oven',
        actionLabel: `Pech darajasi (${formatMoney(furnaceCost)})`,
        cost: furnaceCost,
        canAct: state.cash >= furnaceCost,
        onTrigger: onUpgradeFurnace,
      },
      {
        id: 'furnace_slot',
        name: 'Pech +',
        badge: furnaceAtMax
          ? `${state.furnaceSlots}/${MAX_FURNACE_SLOTS}`
          : furnaceSlotEval?.allMet
            ? `${state.furnaceSlots}/${MAX_FURNACE_SLOTS}`
            : `🔒 ${state.furnaceSlots}/${MAX_FURNACE_SLOTS}`,
        subLabel: furnaceAtMax ? 'Barcha slot faol' : 'Qo‘shimcha pech',
        icon: 'bay',
        actionLabel: furnaceAtMax
          ? 'Maksimal pech o‘rnatilgan'
          : furnaceSlotEval?.allMet
            ? `Ochish (${formatMoney(furnaceSlotCost)})`
            : 'Shartlar bajarilmagan',
        cost: furnaceAtMax ? null : furnaceSlotCost,
        canAct: !furnaceAtMax && Boolean(furnaceSlotEval?.allMet),
        highlight: !furnaceAtMax && Boolean(furnaceSlotEval?.allMet),
        unlockEval: furnaceSlotEval,
        onTrigger: onBuyFurnaceSlot,
      },
      {
        id: 'eritish_qaqc',
        name: '0.074 mm',
        badge: `${state.labQueue} paket`,
        subLabel: 'Darvoza oqimi',
        icon: 'qaqc',
        actionLabel: `QA/QC darajasi (${formatMoney(qaqcCost)})`,
        cost: qaqcCost,
        canAct: state.cash >= qaqcCost,
        onTrigger: onUpgradeQaqc,
      },
    ];
  } else if (roomId === 'lab_tahlil' || roomId === 'lab_1' || roomId === 'lab_2') {
    const geologUnlocked = state.unlockedBays.includes('geologlar_xonasi');
    const expectedAcc = getExpectedQaqcAccuracy(
      state.qaqcLevel,
      state.geologistCount,
      state.geologistLevel,
      geologUnlocked
    );
    const penaltyRedPct = geologUnlocked
      ? getErrorPenaltyReductionPct(state.geologistCount, state.geologistLevel)
      : 10;

    staffRole = 'Kimyogar olimlar';
    staffCount = state.upgrades.labWorkers;
    staffEfficiencyPct =
      100 + (staffCount - 2) * 18 + Math.max(0, state.analyzerSlots - 1) * 42;
    staffHireCost = getLabWorkerUpgradeCost(staffCount);
    onHireStaff = onAddLabWorker;
    staffBtnLabel = 'Olim +';
    miniGameStage = 'lab';

    const qaqcCost = getQaqcUpgradeCost(state.qaqcLevel);
    const analyzerCost = getAnalyzerUpgradeCost(state.analyzerLevel);
    const analyzerSlotCost = getAnalyzerSlotCost(state.analyzerSlots);
    const analyzerAtMax = state.analyzerSlots >= MAX_ANALYZER_SLOTS;
    const analyzerNextTarget = !analyzerAtMax ? getNextAnalyzerSlotTargetId(state.analyzerSlots) : null;
    const analyzerSlotEval = analyzerNextTarget ? evaluateUnlockConditions(state, analyzerNextTarget) : null;

    cards = [
      {
        id: 'analyzer',
        name: 'Spektrometr',
        badge: tierTag(state.analyzerLevel),
        subLabel: lastAssay ? `Au ${lastAssay.auGpt} · Cu ${lastAssay.cuPct}%` : 'Au · Cu · Fe',
        icon: 'analyzer',
        actionLabel: `Spektrometr darajasi (${formatMoney(analyzerCost)})`,
        cost: analyzerCost,
        canAct: state.cash >= analyzerCost,
        onTrigger: onUpgradeAnalyzer,
      },
      {
        id: 'analyzer_slot',
        name: 'Tahlil +',
        badge: analyzerAtMax
          ? `${state.analyzerSlots}/${MAX_ANALYZER_SLOTS}`
          : analyzerSlotEval?.allMet
            ? `${state.analyzerSlots}/${MAX_ANALYZER_SLOTS}`
            : `🔒 ${state.analyzerSlots}/${MAX_ANALYZER_SLOTS}`,
        subLabel: analyzerAtMax ? 'Barcha slot faol' : 'Qo‘shimcha apparat',
        icon: 'bay',
        actionLabel: analyzerAtMax
          ? 'Maksimal spektrometr o‘rnatilgan'
          : analyzerSlotEval?.allMet
            ? `Ochish (${formatMoney(analyzerSlotCost)})`
            : 'Shartlar bajarilmagan',
        cost: analyzerAtMax ? null : analyzerSlotCost,
        canAct: !analyzerAtMax && Boolean(analyzerSlotEval?.allMet),
        highlight: !analyzerAtMax && Boolean(analyzerSlotEval?.allMet),
        unlockEval: analyzerSlotEval,
        onTrigger: onBuyAnalyzerSlot,
      },
      {
        id: 'qaqc',
        name: 'QA/QC',
        badge: `${expectedAcc}%`,
        subLabel: `Jarima −${penaltyRedPct}%`,
        icon: 'qaqc',
        actionLabel: `QA/QC darajasi (${formatMoney(qaqcCost)})`,
        cost: qaqcCost,
        canAct: state.cash >= qaqcCost,
        onTrigger: onUpgradeQaqc,
      },
    ];
  } else {
    // tamir_ustaxonasi / razvedka_ofisi
    staffRole = 'Bosh ta’mirlovchi ustalar';
    staffCount = state.mechanicCount;
    staffMax = MAX_MECHANICS;
    staffEfficiencyPct = 120 + staffCount * 35;
    staffHireCost = getMechanicHireCost(staffCount);
    onHireStaff = onHireMechanic;
    staffBtnLabel = 'Usta +';
    miniGameStage = 'kesish';

    const mechCost = getMechanicHireCost(state.mechanicCount);
    const truckCost = getTruckUpgradeCost(state.truckCount);

    cards = [
      {
        id: 'mechanics',
        name: 'Ustalar',
        badge: `${state.mechanicCount}/${MAX_MECHANICS}`,
        subLabel: '2× Avto-ta’mir',
        icon: 'mechanic',
        actionLabel:
          state.mechanicCount >= MAX_MECHANICS
            ? 'Maksimal usta yollangan'
            : `Usta yollash (${formatMoney(mechCost)})`,
        cost: state.mechanicCount >= MAX_MECHANICS ? null : mechCost,
        canAct: state.mechanicCount < MAX_MECHANICS && state.cash >= mechCost,
        onTrigger: onHireMechanic,
      },
      {
        id: 'trucks',
        name: 'Avtopark',
        badge: `${state.truckCount} ta`,
        subLabel: 'Yuk mashinalari',
        icon: 'truck',
        actionLabel: `Yuk mashinasi + (${formatMoney(truckCost)})`,
        cost: truckCost,
        canAct: state.cash >= truckCost,
        onTrigger: onBuyTruck,
      },
      {
        id: 'razvedka_link',
        name: 'Razvedka',
        badge: `${state.unlockedMines.length}/3 kon`,
        subLabel: 'Qidiruv bo‘limi',
        icon: 'mine',
        actionLabel: '🧭 Razvedka oynasini ochish',
        cost: null,
        canAct: true,
        onTrigger: onOpenRazvedka,
      },
    ];
  }

  const safeIdx = Math.min(selectedIdx, Math.max(0, cards.length - 1));
  const activeCard = cards[safeIdx];
  const staffAtMax = staffCount >= staffMax;
  const canHireStaff = !staffAtMax && state.cash >= staffHireCost;
  const effBarWidth = Math.min(100, Math.round((staffCount / staffMax) * 100));
  const omborFull = isOmborFull(state);
  const xpThreshold = getGeologistXpThreshold(state.geologistLevel);
  const isLockedChecklistCard = Boolean(activeCard?.unlockEval && !activeCard.unlockEval.allMet);

  return (
    <section
      id="room-inspector-drawer"
      aria-label="Xona boshqaruv paneli"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center px-2 pb-2 sm:px-4 sm:pb-3"
    >
      <div className="hud-glass pointer-events-auto w-full max-w-md rounded-2xl p-2.5 text-amber-50 shadow-2xl sm:p-3.5">
        {/* Header Row: Prev < | Room Title + Stars + Income | Next > + Close × */}
        <div className="flex items-center justify-between gap-1.5">
          <button
            id="inspector-prev-btn"
            type="button"
            onClick={onPrevRoom}
            aria-label="Oldingi xona"
            className="hud-btn flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-sm font-extrabold text-amber-200"
          >
            ‹
          </button>

          <div className="min-w-0 flex-1 text-center">
            <h2 className="truncate text-xs font-extrabold tracking-tight text-amber-50 sm:text-sm">
              {ROOM_TITLES[roomId]}
            </h2>

            <div className="mt-0.5 flex items-center justify-center gap-2 text-[10px]">
              <span className="tracking-tight text-amber-300" aria-label={`${stars} yulduz`}>
                {'★'.repeat(stars)}
                <span className="text-amber-200/25">{'★'.repeat(Math.max(0, 5 - stars))}</span>
              </span>
              <span className="text-amber-200/30">•</span>
              <span className="font-mono-num font-extrabold text-emerald-300">
                +{formatMoney(income30s)} / 30s
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <button
              id="inspector-next-btn"
              type="button"
              onClick={onNextRoom}
              aria-label="Keyingi xona"
              className="hud-btn flex h-8 w-8 items-center justify-center rounded-xl text-sm font-extrabold text-amber-200"
            >
              ›
            </button>
            <button
              id="inspector-close-btn"
              type="button"
              onClick={onClose}
              aria-label="Panelni yopish"
              className="hud-btn flex h-8 w-8 items-center justify-center rounded-xl text-base font-bold text-amber-200/90"
            >
              ×
            </button>
          </div>
        </div>

        {/* Compact Secondary Resource Strip */}
        <div className="font-mono-num mt-1.5 flex items-center justify-between gap-1 rounded-xl border border-amber-300/20 bg-black/30 px-2.5 py-1 text-[9.5px] font-bold">
          <span className={omborFull ? 'text-orange-300' : 'text-amber-100/85'}>
            📦 {state.coresStored}/{state.omborCapacity}
            {omborFull ? ' · Ombor to‘la' : ''}
          </span>
          <span className="text-sky-200">
            G{state.geologistLevel} ({state.geologistXp}/{xpThreshold})
          </span>
          <span className="text-amber-300">★ {state.reputation}</span>
        </div>

        {/* Assigned Staff Strip */}
        <div className="mt-1.5 flex items-center justify-between gap-2 rounded-xl border border-amber-300/25 bg-black/35 px-2.5 py-1.5">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            {/* Low-poly hardhat worker avatar */}
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-amber-300/50 bg-gradient-to-b from-amber-500/25 to-blue-900/45">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none">
                <path d="M6 10a6 6 0 0 1 12 0H6z" fill="#ffd026" />
                <rect x="5" y="10" width="14" height="2" rx="1" fill="#f59e0b" />
                <circle cx="12" cy="14" r="2.6" fill="#f1c27d" />
                <path d="M7 21c0-2.4 2.2-4 5-4s5 1.6 5 4H7z" fill="#2f75c4" />
              </svg>
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-1 text-[10.5px]">
                <span className="truncate font-bold text-amber-100">{staffRole}</span>
                <span className="font-mono-num shrink-0 text-[9.5px] font-bold text-amber-300">
                  {staffCount}/{staffMax} · {staffEfficiencyPct}%
                </span>
              </div>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-amber-950/80">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-amber-400 to-emerald-400 transition-all duration-300"
                  style={{ width: `${effBarWidth}%` }}
                />
              </div>
            </div>
          </div>

          <button
            id="inspector-hire-worker-btn"
            type="button"
            disabled={!canHireStaff}
            onClick={onHireStaff}
            className="hud-btn flex h-8 shrink-0 flex-col items-center justify-center rounded-lg px-2.5 leading-tight disabled:opacity-45"
          >
            <span className="text-[10px] font-extrabold text-amber-100">
              {staffAtMax ? 'Maks.' : staffBtnLabel}
            </span>
            {!staffAtMax && (
              <span className="font-mono-num text-[9px] font-bold text-amber-300">
                {formatMoney(staffHireCost)}
              </span>
            )}
          </button>
        </div>

        {/* Horizontal Grid of Square Machine / Slot Icon Cards */}
        <div className={`mt-2 grid ${cards.length >= 4 ? 'grid-cols-4 gap-1.5' : 'grid-cols-3 gap-2'}`}>
          {cards.map((card, idx) => {
            const isSelected = idx === safeIdx;
            const isSlotLocked = Boolean(card.unlockEval && !card.unlockEval.allMet);
            return (
              <button
                key={card.id}
                id={`inspector-card-${card.id}`}
                type="button"
                onClick={() => setSelectedIdx(idx)}
                className={`relative flex flex-col items-center justify-between rounded-xl border ${
                  cards.length >= 4 ? 'p-1.5' : 'p-2'
                } text-center transition ${
                  isSelected
                    ? 'border-amber-300 bg-gradient-to-b from-amber-500/30 to-amber-900/40 shadow-[0_0_12px_rgba(245,184,46,0.3)]'
                    : isSlotLocked
                      ? 'border-amber-200/15 bg-black/40 opacity-85 hover:border-amber-300/40'
                      : 'border-amber-300/25 bg-black/30 hover:border-amber-300/55 hover:bg-amber-500/10'
                }`}
              >
                <span
                  className={`font-mono-num rounded-full px-1.5 py-0.2 text-[9px] font-extrabold ${
                    card.highlight
                      ? 'bg-emerald-500/85 text-white'
                      : isSlotLocked
                        ? 'bg-amber-950/70 text-amber-200/65'
                        : isSelected
                          ? 'bg-amber-400/30 text-amber-200'
                          : 'bg-white/10 text-amber-100/75'
                  }`}
                >
                  {card.badge}
                </span>

                <div className="my-1 flex h-7 w-7 items-center justify-center rounded-lg bg-black/30 sm:h-8 sm:w-8">
                  <StationSvgIcon kind={card.icon} />
                </div>

                <div className="w-full leading-tight">
                  <div className="truncate text-[10px] font-extrabold text-amber-50 sm:text-[10.5px]">
                    {card.name}
                  </div>
                  <div className="truncate text-[8px] font-medium text-amber-200/65 sm:text-[8.5px]">
                    {card.subLabel}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Interconnected Unlock Checklist for Selected Slot Card */}
        {activeCard?.unlockEval && (
          <div className="mt-2">
            <UnlockChecklist
              evaluation={activeCard.unlockEval}
              title={`${activeCard.name} — ochish shartlari`}
              compact
            />
          </div>
        )}

        {/* Dedicated Selected Station Upgrade + Optional Mini-Game Row */}
        {activeCard && (
          <div className="mt-2 flex items-center gap-2">
            <button
              id="inspector-upgrade-station-btn"
              type="button"
              disabled={!activeCard.canAct}
              onClick={activeCard.onTrigger}
              className={`flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-[11px] font-extrabold transition ${
                isLockedChecklistCard
                  ? 'cursor-not-allowed border border-amber-200/20 bg-black/40 text-amber-200/50'
                  : activeCard.highlight
                    ? 'hud-btn-arbitration text-amber-50 shadow-[0_0_14px_rgba(245,184,46,0.42)] disabled:cursor-not-allowed disabled:opacity-45'
                    : 'hud-btn-boost-active text-amber-50 disabled:cursor-not-allowed disabled:opacity-45'
              }`}
            >
              <span className="truncate">{activeCard.actionLabel}</span>
            </button>

            <button
              id="inspector-minigame-btn"
              type="button"
              onClick={() => onOpenMiniGame(miniGameStage)}
              className="hud-btn flex h-9 shrink-0 items-center justify-center gap-1 rounded-xl border-emerald-300/55 px-2.5 text-[10.5px] font-extrabold text-emerald-200"
            >
              <span>🎮 Mini-o‘yin (2×)</span>
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
