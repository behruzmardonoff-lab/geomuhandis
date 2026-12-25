import { useEffect, useState } from 'react';
import {
  getFullViewStageForRoom,
  getRoomIncomePer30s,
  getRoomStarRating,
  LOCKED_BAY_CATALOG,
} from '../game/bays';
import { getMechanicHireCost, MAX_MECHANICS } from '../game/economy';
import {
  formatMoney,
  getAnalyzerUpgradeCost,
  getCrusherUpgradeCost,
  getKonWorkerUpgradeCost,
  getLabWorkerUpgradeCost,
  getMarkingUpgradeCost,
  getMaydalashWorkerUpgradeCost,
  getOmborWorkerUpgradeCost,
  getOvenUpgradeCost,
  getPulverizerUpgradeCost,
  getQaqcUpgradeCost,
  getRigUpgradeCost,
  getSawUpgradeCost,
  getShelfCapacity,
  getShelfUpgradeCost,
  getTruckUpgradeCost,
  getWorkerUpgradeCost,
  MAX_VISIBLE_WORKERS,
  MINE_CONFIGS,
} from '../game/state';
import type { ComplexRoomId, GameState, MineType, StageId } from '../game/types';

interface RoomInspectorDrawerProps {
  open: boolean;
  roomId: ComplexRoomId | null;
  state: GameState;
  onClose: () => void;
  onPrevRoom: () => void;
  onNextRoom: () => void;
  onOpenFullView: (stage: StageId, mine?: MineType) => void;
  onOpenMiniGame: (stage: StageId) => void;
  onRequestUnlockBay: (roomId: ComplexRoomId) => void;
  onBuyRig: () => void;
  onUpgradeMarking: () => void;
  onAddKonWorker: () => void;
  onSelectMine: (mine: MineType) => void;
  onOpenRazvedka: () => void;
  onUpgradeSaw: () => void;
  onUpgradeOven: () => void;
  onAddWorker: () => void;
  onUpgradeCrusher: () => void;
  onUpgradePulverizer: () => void;
  onAddMaydalashWorker: () => void;
  onUpgradeShelf: () => void;
  onTriggerArbitration: () => void;
  onAddOmborWorker: () => void;
  onBuyTruck: () => void;
  onUpgradeQaqc: () => void;
  onUpgradeAnalyzer: () => void;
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
  tamir_ustaxonasi: 'Ta’mir ustaxonasi',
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
  onClose,
  onPrevRoom,
  onNextRoom,
  onOpenFullView,
  onOpenMiniGame,
  onRequestUnlockBay,
  onBuyRig,
  onUpgradeMarking,
  onAddKonWorker,
  onSelectMine,
  onOpenRazvedka,
  onUpgradeSaw,
  onUpgradeOven,
  onAddWorker,
  onUpgradeCrusher,
  onUpgradePulverizer,
  onAddMaydalashWorker,
  onUpgradeShelf,
  onTriggerArbitration,
  onAddOmborWorker,
  onBuyTruck,
  onUpgradeQaqc,
  onUpgradeAnalyzer,
  onAddLabWorker,
  onHireMechanic,
}: RoomInspectorDrawerProps) {
  const [selectedIdx, setSelectedIdx] = useState(0);

  useEffect(() => {
    setSelectedIdx(0);
  }, [roomId]);

  if (!open || !roomId) return null;

  const stars = getRoomStarRating(state, roomId);
  const income30s = getRoomIncomePer30s(state, roomId);
  const fullStage = getFullViewStageForRoom(roomId);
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
  let miniGameStage: StageId = fullStage === 'xarita' ? 'kon' : fullStage;

  let cards: StationCardSpec[] = [];

  if (roomId === 'kon_1' || roomId === 'kon_mis' || roomId === 'kon_temir') {
    staffRole = 'Tog‘-kon geologlari';
    staffCount = state.upgrades.konWorkers;
    staffEfficiencyPct = 100 + (staffCount - 2) * 18 + (state.rigCount - 1) * 15;
    staffHireCost = getKonWorkerUpgradeCost(staffCount);
    onHireStaff = onAddKonWorker;
    miniGameStage = 'kon';

    const rigCost = getRigUpgradeCost(state.rigCount);
    const markCost = getMarkingUpgradeCost(state.markingLevel);
    const targetMine: MineType = roomMine ?? 'oltin';
    const isThisMineActive = state.activeMine === targetMine;

    cards = [
      {
        id: 'rig',
        name: 'Burg‘u',
        badge: `${state.rigCount} ta`,
        subLabel: 'Kern qazish',
        icon: 'rig',
        actionLabel: `Burg‘u qo‘shish (${formatMoney(rigCost)})`,
        cost: rigCost,
        canAct: state.cash >= rigCost,
        onTrigger: onBuyRig,
      },
      {
        id: 'mark',
        name: 'Markirovka',
        badge: `D${state.markingLevel}`,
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
    staffEfficiencyPct = 100 + (staffCount - 2) * 18 + (state.unlockedBays.includes('kesish_2') ? 80 : 0);
    staffHireCost = getWorkerUpgradeCost(staffCount);
    onHireStaff = onAddWorker;
    miniGameStage = 'kesish';

    const sawCost = getSawUpgradeCost(state.upgrades.saw);
    const ovenCost = getOvenUpgradeCost(state.upgrades.oven);
    const bay2Unlocked = state.unlockedBays.includes('kesish_2');
    const bay2Cost = LOCKED_BAY_CATALOG.kesish_2.cost;

    cards = [
      {
        id: 'saw',
        name: 'Arra',
        badge: `D${state.upgrades.saw}`,
        subLabel: '1/2 kern kesish',
        icon: 'saw',
        actionLabel: `Daraja oshirish (${formatMoney(sawCost)})`,
        cost: sawCost,
        canAct: state.cash >= sawCost,
        onTrigger: onUpgradeSaw,
      },
      {
        id: 'oven',
        name: '105°C Pech',
        badge: `D${state.upgrades.oven}`,
        subLabel: 'Namlik quritish',
        icon: 'oven',
        actionLabel: `Daraja oshirish (${formatMoney(ovenCost)})`,
        cost: ovenCost,
        canAct: state.cash >= ovenCost,
        onTrigger: onUpgradeOven,
      },
      {
        id: 'kesish_2_card',
        name: 'Kesish #2',
        badge: bay2Unlocked ? '×1.8 Faol' : '🔒 Yopiq',
        subLabel: bay2Unlocked ? 'Qo‘sh liniya' : formatMoney(bay2Cost),
        icon: 'bay',
        actionLabel: bay2Unlocked
          ? `Arra daraja oshirish (${formatMoney(sawCost)})`
          : `Kesish #2 ochish (${formatMoney(bay2Cost)})`,
        cost: bay2Unlocked ? sawCost : bay2Cost,
        canAct: bay2Unlocked ? state.cash >= sawCost : true,
        highlight: !bay2Unlocked && state.cash >= bay2Cost,
        onTrigger: () => {
          if (bay2Unlocked) onUpgradeSaw();
          else onRequestUnlockBay('kesish_2');
        },
      },
    ];
  } else if (roomId === 'ombor_1' || roomId === 'ombor_ext') {
    staffRole = 'Ombor va arxiv logistlari';
    staffCount = state.upgrades.omborWorkers;
    staffEfficiencyPct = 100 + (staffCount - 2) * 18 + (state.unlockedBays.includes('ombor_ext') ? 35 : 0);
    staffHireCost = getOmborWorkerUpgradeCost(staffCount);
    onHireStaff = onAddOmborWorker;
    miniGameStage = 'ombor';

    const shelfCost = getShelfUpgradeCost(state.shelfLevel);
    const truckCost = getTruckUpgradeCost(state.truckCount);
    const extBonus = state.unlockedBays.includes('ombor_ext') ? 32 : 0;
    const totalCap = getShelfCapacity(state.shelfLevel) + extBonus;

    cards = [
      {
        id: 'shelf',
        name: 'Javonlar',
        badge: `D${state.shelfLevel}`,
        subLabel: `Sig‘im: ${totalCap}`,
        icon: 'shelf',
        actionLabel: `Daraja oshirish (${formatMoney(shelfCost)})`,
        cost: shelfCost,
        canAct: state.cash >= shelfCost,
        onTrigger: onUpgradeShelf,
      },
      {
        id: 'arbitraj',
        name: 'Arbitraj',
        badge: state.arbitrationPending ? 'Tayyor!' : `${Math.ceil(state.arbitrationCooldown)}s`,
        subLabel: 'Qayta tahlil',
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
        subLabel: `Navbat: ${state.pendingLogistics}`,
        icon: 'truck',
        actionLabel: `Yuk mashinasi + (${formatMoney(truckCost)})`,
        cost: truckCost,
        canAct: state.cash >= truckCost,
        onTrigger: onBuyTruck,
      },
    ];
  } else if (roomId === 'maydalash_1' || roomId === 'maydalash_2') {
    staffRole = 'Maydalash operatorlari';
    staffCount = state.upgrades.maydalashWorkers;
    staffEfficiencyPct = 100 + (staffCount - 2) * 18 + (state.unlockedBays.includes('maydalash_2') ? 80 : 0);
    staffHireCost = getMaydalashWorkerUpgradeCost(staffCount);
    onHireStaff = onAddMaydalashWorker;
    miniGameStage = 'maydalash';

    const crusherCost = getCrusherUpgradeCost(state.upgrades.crusher);
    const pulvCost = getPulverizerUpgradeCost(state.upgrades.pulverizer);
    const bay2Unlocked = state.unlockedBays.includes('maydalash_2');
    const bay2Cost = LOCKED_BAY_CATALOG.maydalash_2.cost;

    cards = [
      {
        id: 'crusher',
        name: '2–3 mm',
        badge: `D${state.upgrades.crusher}`,
        subLabel: 'Jag‘li mayd.',
        icon: 'crusher',
        actionLabel: `Daraja oshirish (${formatMoney(crusherCost)})`,
        cost: crusherCost,
        canAct: state.cash >= crusherCost,
        onTrigger: onUpgradeCrusher,
      },
      {
        id: 'splitter',
        name: 'Bo‘lgich',
        badge: `${state.duplicateCount} dub.`,
        subLabel: bay2Unlocked ? '2-liniya faol' : 'Dublikat oqimi',
        icon: 'splitter',
        actionLabel: bay2Unlocked
          ? `Oqimni tezlatish (${formatMoney(crusherCost)})`
          : `Maydalash #2 ochish (${formatMoney(bay2Cost)})`,
        cost: bay2Unlocked ? crusherCost : bay2Cost,
        canAct: bay2Unlocked ? state.cash >= crusherCost : true,
        highlight: !bay2Unlocked && state.cash >= bay2Cost,
        onTrigger: () => {
          if (bay2Unlocked) onUpgradeCrusher();
          else onRequestUnlockBay('maydalash_2');
        },
      },
      {
        id: 'pulverizer',
        name: '0.074 mm',
        badge: `D${state.upgrades.pulverizer}`,
        subLabel: 'Kukunlash',
        icon: 'pulverizer',
        actionLabel: `Daraja oshirish (${formatMoney(pulvCost)})`,
        cost: pulvCost,
        canAct: state.cash >= pulvCost,
        onTrigger: onUpgradePulverizer,
      },
    ];
  } else if (roomId === 'lab_1' || roomId === 'lab_2') {
    staffRole = 'Kimyogar laborantlar';
    staffCount = state.upgrades.labWorkers;
    staffEfficiencyPct = 100 + (staffCount - 2) * 18 + (state.unlockedBays.includes('lab_2') ? 85 : 0);
    staffHireCost = getLabWorkerUpgradeCost(staffCount);
    onHireStaff = onAddLabWorker;
    miniGameStage = 'lab';

    const qaqcCost = getQaqcUpgradeCost(state.qaqcLevel);
    const analyzerCost = getAnalyzerUpgradeCost(state.analyzerLevel);
    const bay2Unlocked = state.unlockedBays.includes('lab_2');
    const bay2Cost = LOCKED_BAY_CATALOG.lab_2.cost;

    cards = [
      {
        id: 'qaqc',
        name: 'QA/QC',
        badge: `D${state.qaqcLevel}`,
        subLabel: 'Standart/Blank',
        icon: 'qaqc',
        actionLabel: `Daraja oshirish (${formatMoney(qaqcCost)})`,
        cost: qaqcCost,
        canAct: state.cash >= qaqcCost,
        onTrigger: onUpgradeQaqc,
      },
      {
        id: 'analyzer',
        name: 'Tahlil',
        badge: `D${state.analyzerLevel}`,
        subLabel: 'Au · Cu · Fe',
        icon: 'analyzer',
        actionLabel: `Daraja oshirish (${formatMoney(analyzerCost)})`,
        cost: analyzerCost,
        canAct: state.cash >= analyzerCost,
        onTrigger: onUpgradeAnalyzer,
      },
      {
        id: 'lab_2_card',
        name: 'Lab #2',
        badge: bay2Unlocked ? '×1.85 Faol' : '🔒 Yopiq',
        subLabel: bay2Unlocked ? '2-spektrometr' : formatMoney(bay2Cost),
        icon: 'bay',
        actionLabel: bay2Unlocked
          ? `Spektrometr + (${formatMoney(analyzerCost)})`
          : `Lab #2 ochish (${formatMoney(bay2Cost)})`,
        cost: bay2Unlocked ? analyzerCost : bay2Cost,
        canAct: bay2Unlocked ? state.cash >= analyzerCost : true,
        highlight: !bay2Unlocked && state.cash >= bay2Cost,
        onTrigger: () => {
          if (bay2Unlocked) onUpgradeAnalyzer();
          else onRequestUnlockBay('lab_2');
        },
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

  return (
    <section
      id="room-inspector-drawer"
      aria-label="Xona boshqaruv paneli"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center px-2 pb-2 sm:px-4 sm:pb-3"
    >
      <div className="hud-glass pointer-events-auto w-full max-w-md rounded-2xl p-2.5 text-amber-50 shadow-2xl sm:p-3.5">
        {/* Header Row: Prev < | Room Title + Stars + Income + To‘liq ko‘rish | Next > + Close × */}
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
            <div className="flex items-center justify-center gap-1.5">
              <h2 className="truncate text-xs font-extrabold tracking-tight text-amber-50 sm:text-sm">
                {ROOM_TITLES[roomId]}
              </h2>
              <button
                id="inspector-full-view-btn"
                type="button"
                onClick={() => onOpenFullView(fullStage, roomMine)}
                className="shrink-0 rounded-full border border-amber-300/55 bg-amber-500/20 px-2 py-0.5 text-[9.5px] font-bold text-amber-200 transition hover:bg-amber-500/35"
              >
                To‘liq ko‘rish ↗
              </button>
            </div>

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

        {/* Assigned Staff Strip */}
        <div className="mt-2 flex items-center justify-between gap-2 rounded-xl border border-amber-300/25 bg-black/35 px-2.5 py-1.5">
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

        {/* Horizontal Grid of Square Machine Icon Cards */}
        <div className="mt-2 grid grid-cols-3 gap-2">
          {cards.map((card, idx) => {
            const isSelected = idx === safeIdx;
            return (
              <button
                key={card.id}
                id={`inspector-card-${card.id}`}
                type="button"
                onClick={() => setSelectedIdx(idx)}
                className={`relative flex flex-col items-center justify-between rounded-xl border p-2 text-center transition ${
                  isSelected
                    ? 'border-amber-300 bg-gradient-to-b from-amber-500/30 to-amber-900/40 shadow-[0_0_12px_rgba(245,184,46,0.3)]'
                    : 'border-amber-300/25 bg-black/30 hover:border-amber-300/55 hover:bg-amber-500/10'
                }`}
              >
                <span
                  className={`font-mono-num rounded-full px-1.5 py-0.2 text-[9px] font-extrabold ${
                    card.highlight
                      ? 'bg-emerald-500/85 text-white'
                      : isSelected
                        ? 'bg-amber-400/30 text-amber-200'
                        : 'bg-white/10 text-amber-100/75'
                  }`}
                >
                  {card.badge}
                </span>

                <div className="my-1 flex h-8 w-8 items-center justify-center rounded-lg bg-black/30">
                  <StationSvgIcon kind={card.icon} />
                </div>

                <div className="w-full leading-tight">
                  <div className="truncate text-[10.5px] font-extrabold text-amber-50">
                    {card.name}
                  </div>
                  <div className="truncate text-[8.5px] font-medium text-amber-200/65">
                    {card.subLabel}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Dedicated Selected Station Upgrade + Optional Mini-Game Row */}
        {activeCard && (
          <div className="mt-2 flex items-center gap-2">
            <button
              id="inspector-upgrade-station-btn"
              type="button"
              disabled={!activeCard.canAct}
              onClick={activeCard.onTrigger}
              className={`flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-[11px] font-extrabold transition disabled:cursor-not-allowed disabled:opacity-45 ${
                activeCard.highlight
                  ? 'hud-btn-arbitration text-amber-50'
                  : 'hud-btn-boost-active text-amber-50'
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
