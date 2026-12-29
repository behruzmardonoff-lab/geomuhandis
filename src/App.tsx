import { useCallback, useEffect, useRef, useState } from 'react';
import { BankruptcyModal } from './components/BankruptcyModal';
import { BayUnlockModal } from './components/BayUnlockModal';
import { BottomBar } from './components/BottomBar';
import { ContractsDrawer } from './components/ContractsDrawer';
import { EventOverlays } from './components/EventOverlays';
import { FinanceModal } from './components/FinanceModal';
import { MiniGameModal } from './components/MiniGameModal';
import { RazvedkaModal } from './components/RazvedkaModal';
import { RoomInspectorDrawer } from './components/RoomInspectorDrawer';
import { TitleScreen } from './components/TitleScreen';
import { TutorialOverlay } from './components/TutorialOverlay';
import { MenuModal } from './components/MenuModal';
import type { Language } from './game/i18n';
import { TUTORIAL_STEPS } from './game/tutorialSteps';
import { TopHud } from './components/TopHud';
import { geoAudio } from './game/audio';
import { FlyingCoins } from './components/FlyingCoins';
import {
  getStageBayMultiplier,
  getTotalComplexIncomePer30s,
  getUnlockedInspectableRooms,
  isComplexRoomUnlocked,
  LOCKED_BAY_CATALOG,
} from './game/bays';
import {
  createNextContract,
  createRandomEvent,
  getLabBatchVariableCost,
  getMaxCreditLimit,
  getMechanicHireCost,
  getResistanceProfile,
  MAX_MECHANICS,
  settleEndOfShift,
  SHIFT_DURATION_SECONDS,
} from './game/economy';
import {
  ARBITRATION_COOLDOWN_SECONDS,
  awardGeologistXp,
  BOOST_DURATION_SECONDS,
  createInitialExplorationState,
  EXPLORATION_SECTORS,
  formatMoney,
  generateAssayReport,
  getAnalyzerUpgradeCost,
  getArbitrationReward,
  getCoreBoxPayout,
  getCratePayout,
  getCrusherUpgradeCost,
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
  getPouchPayout,
  getPulverizerUpgradeCost,
  getQaqcUpgradeCost,
  getRigLevelUpgradeCost,
  getSawUpgradeCost,
  getShelfCapacity,
  getShelfUpgradeCost,
  getTruckUpgradeCost,
  getWorkerUpgradeCost,
  hasSavedProgress,
  isOmborFull,
  loadGameState,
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
  resetGameState,
  resolveExplorationSurvey,
  saveGameState,
} from './game/state';
import {
  evaluateUnlockConditions,
  getBayUnlockTargetId,
  getNextAnalyzerSlotTargetId,
  getNextCrusherSlotTargetId,
  getNextFurnaceSlotTargetId,
  getNextPulverizerSlotTargetId,
  getNextRackSlotTargetId,
  getNextRigSlotTargetId,
  getNextSawSlotTargetId,
  getSectorUnlockTargetId,
} from './game/unlockRules';
import type {
  ActiveRandomEvent,
  AssayReport,
  ComplexRoomId,
  ContractItem,
  ExplorationSectorId,
  FloatingPopup,
  GameState,
  MineType,
  ShiftSummaryReport,
  StageId,
} from './game/types';
import { ComplexScene } from './scenes/ComplexScene';
import { KonScene } from './scenes/KonScene';

function updateContractProgress(
  contracts: ContractItem[],
  update: (c: ContractItem) => number
): ContractItem[] {
  return contracts.map((c) => {
    if (c.progress >= c.target) return c;
    const nextProgress = Math.min(c.target, update(c));
    return nextProgress === c.progress ? c : { ...c, progress: nextProgress };
  });
}

export function App() {
  const [state, setState] = useState<GameState>(() => loadGameState());
  const [showTitle, setShowTitle] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const [quitNotice, setQuitNotice] = useState(false);
  const [tutorialActive, setTutorialActive] = useState(false);
  const [tutorialStepIndex, setTutorialStepIndex] = useState(0);
  const isPaused = showTitle || menuOpen;
  const isSimPaused = isPaused || tutorialActive;
  const [hadExistingSave, setHadExistingSave] = useState(() => hasSavedProgress());

  const [popups, setPopups] = useState<FloatingPopup[]>([]);
  const [lastAssay, setLastAssay] = useState<AssayReport | null>(null);
  const [arbitrationPulseNonce, setArbitrationPulseNonce] = useState(0);

  // Unified Majmua selection & modals
  const [selectedComplexRoom, setSelectedComplexRoom] = useState<ComplexRoomId | null>(null);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [pendingUnlockRoom, setPendingUnlockRoom] = useState<ComplexRoomId | null>(null);

  const [razvedkaOpen, setRazvedkaOpen] = useState(false);
  const [razvedkaTargetMine, setRazvedkaTargetMine] = useState<MineType | null>(null);
  const [financeOpen, setFinanceOpen] = useState(false);
  const [contractsOpen, setContractsOpen] = useState(false);
  const [miniGameOpen, setMiniGameOpen] = useState(false);
  const [miniGameStageOverride, setMiniGameStageOverride] = useState<StageId | null>(null);

  const [activeEvent, setActiveEvent] = useState<ActiveRandomEvent | null>(null);
  const [shiftToast, setShiftToast] = useState<ShiftSummaryReport | null>(null);

  const popupIdRef = useRef(1);
  const assayIdRef = useRef(1);
  const eventIdRef = useRef(1);
  const omborFullPopupAtRef = useRef(0);
  const stateRef = useRef(state);
  stateRef.current = state;
  const eventRef = useRef(activeEvent);
  eventRef.current = activeEvent;
  const tutorialActiveRef = useRef(tutorialActive);
  tutorialActiveRef.current = tutorialActive;

  // Sync mute state with Web Audio engine
  useEffect(() => {
    geoAudio.setMuted(state.muted);
  }, [state.muted]);

  useEffect(() => {
    geoAudio.setVolume(state.audioVolume);
  }, [state.audioVolume]);

  // Auto-save to localStorage whenever core progress changes
  useEffect(() => {
    const timer = window.setTimeout(() => {
      saveGameState(state);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [
    state.activeStage,
    state.cash,
    state.totalEarned,
    state.rawCoreQueue,
    state.halfCoresStored,
    state.coresStored,
    state.omborCapacity,
    state.driedCount,
    state.driedQueue,
    state.duplicateCount,
    state.pulverizedCount,
    state.labQueue,
    state.analyzedCount,
    state.reputation,
    state.shelfLevel,
    state.qaqcLevel,
    state.analyzerLevel,
    state.furnaceLevel,
    state.geologistCount,
    state.geologistXp,
    state.geologistLevel,
    state.rigCount,
    state.rigLevel,
    state.rigSlots,
    state.mineRigSlots,
    state.mineRigLevels,
    state.markingLevel,
    state.truckCount,
    state.mechanicCount,
    state.sawSlots,
    state.crusherSlots,
    state.pulverizerSlots,
    state.rackSlots,
    state.furnaceSlots,
    state.analyzerSlots,
    state.pendingLogistics,
    state.activeMine,
    state.unlockedMines,
    state.discoveredMines,
    state.unlockedBays,
    state.richGoldBonus,
    state.explorationState,
    state.arbitrationPending,
    state.arbitrationCooldown,
    state.arbitrationCompletedCount,
    state.totalCoresProcessed,
    state.totalSamplesAnalyzed,
    state.totalArbitrajPassed,
    state.breakdownsSeen,
    state.shiftDay,
    state.shiftElapsed,
    state.shiftRevenue,
    state.shiftVariableCosts,
    state.contracts,
    state.contractsCompleted,
    state.isBankrupt,
    state.credit,
    state.upgrades.saw,
    state.upgrades.oven,
    state.upgrades.workers,
    state.upgrades.crusher,
    state.upgrades.pulverizer,
    state.upgrades.maydalashWorkers,
    state.upgrades.omborWorkers,
    state.upgrades.furnaceWorkers,
    state.upgrades.labWorkers,
    state.upgrades.konWorkers,
    state.muted,
    state.audioVolume,
    state.language,
    state.tutorialCompleted,
  ]);

  // Smooth countdown timer for 2× Tezlik & +25% Mini-game bonus
  useEffect(() => {
    if (isSimPaused) return;
    if (state.boostRemaining <= 0 && state.bonusRewardRemaining <= 0) return;
    const interval = window.setInterval(() => {
      setState((prev) => ({
        ...prev,
        boostRemaining: prev.boostRemaining <= 0.1 ? 0 : Math.max(0, prev.boostRemaining - 0.1),
        bonusRewardRemaining:
          prev.bonusRewardRemaining <= 0.1 ? 0 : Math.max(0, prev.bonusRewardRemaining - 0.1),
      }));
    }, 100);
    return () => window.clearInterval(interval);
  }, [isSimPaused, state.boostRemaining > 0, state.bonusRewardRemaining > 0]);

  // End-of-Shift 60s clock & fixed expense settlement
  useEffect(() => {
    if (isSimPaused || state.isBankrupt) return;
    const timer = window.setInterval(() => {
      setState((prev) => {
        if (prev.isBankrupt) return prev;
        const nextElapsed = prev.shiftElapsed + 1;
        if (nextElapsed >= SHIFT_DURATION_SECONDS) {
          const { nextState, summary } = settleEndOfShift(prev);
          setShiftToast(summary);
          if (nextState.isBankrupt) {
            geoAudio.playAlertBeep();
          } else {
            geoAudio.playClick();
          }
          return nextState;
        }
        return { ...prev, shiftElapsed: nextElapsed };
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isSimPaused, state.isBankrupt]);

  // Auto-hide shift summary toast after 6s
  useEffect(() => {
    if (!shiftToast) return;
    const t = window.setTimeout(() => setShiftToast(null), 6000);
    return () => window.clearTimeout(t);
  }, [shiftToast]);

  // Dynamic Random Events scheduler & countdown
  useEffect(() => {
    if (isSimPaused || state.isBankrupt) return;

    if (activeEvent) {
      const tick = window.setInterval(() => {
        setActiveEvent((prev) => {
          if (!prev) return null;
          const next = prev.remainingSeconds - 1;
          if (next <= 0) {
            if (prev.kind === 'breakdown' && stateRef.current.mechanicCount > 0) {
              geoAudio.playUpgrade();
            }
            return null;
          }
          return { ...prev, remainingSeconds: next };
        });
      }, 1000);
      return () => window.clearInterval(tick);
    }

    const res = getResistanceProfile(stateRef.current);
    const delayMs = Math.max(18000, Math.round(34000 - res.scaleIndex * 1800));
    const spawnTimer = window.setTimeout(() => {
      if (isSimPaused || stateRef.current.isBankrupt) return;
      const ev = createRandomEvent(eventIdRef.current++, stateRef.current);
      geoAudio.playAlertBeep();
      setActiveEvent(ev);
      if (ev.kind === 'breakdown') {
        setState((prev) => ({ ...prev, breakdownsSeen: prev.breakdownsSeen + 1 }));
      } else if (ev.kind === 'arbitration_alert') {
        setState((prev) => ({ ...prev, arbitrationPending: true, arbitrationCooldown: 0 }));
      }
    }, delayMs);

    return () => window.clearTimeout(spawnTimer);
  }, [isSimPaused, state.isBankrupt, activeEvent?.id]);

  // Exploration (`Razvedka`) countdown timer
  useEffect(() => {
    if (isSimPaused || state.explorationState.status !== 'surveying') return;
    const interval = window.setInterval(() => {
      setState((prev) => {
        if (prev.explorationState.status !== 'surveying') return prev;
        const officeBonus = prev.unlockedBays.includes('razvedka_ofisi') ? 1.3 : 1.0;
        const step = (prev.boostRemaining > 0 ? 0.5 : 0.25) * officeBonus;
        const nextRem = Math.max(0, prev.explorationState.remainingSeconds - step);
        if (nextRem <= 0) {
          const resolved = resolveExplorationSurvey(
            prev.explorationState.sectorId ?? 'shimol',
            prev.unlockedMines,
            prev.discoveredMines
          );
          if (resolved.outcome !== 'dry') {
            geoAudio.playDiscoveryFanfare();
          }
          const xpRes = awardGeologistXp(
            prev.geologistXp,
            prev.geologistLevel,
            resolved.outcome === 'dry' ? 14 : 30,
            prev.geologistCount,
            prev.unlockedBays.includes('geologlar_xonasi')
          );
          const nextDiscovered = {
            mis: prev.discoveredMines.mis || resolved.outcome === 'mis',
            temir: prev.discoveredMines.temir || resolved.outcome === 'temir',
          };
          return {
            ...prev,
            geologistXp: xpRes.geologistXp,
            geologistLevel: xpRes.geologistLevel,
            discoveredMines: nextDiscovered,
            explorationState: {
              ...prev.explorationState,
              status: resolved.outcome === 'dry' ? 'dry' : 'discovered',
              remainingSeconds: 0,
              outcome: resolved.outcome,
              targetMine: resolved.targetMine,
              licenseCost: resolved.licenseCost,
            },
          };
        }
        return {
          ...prev,
          explorationState: {
            ...prev.explorationState,
            remainingSeconds: nextRem,
          },
        };
      });
    }, 250);
    return () => window.clearInterval(interval);
  }, [isSimPaused, state.explorationState.status]);

  // Arbitration audit timer
  useEffect(() => {
    if (state.arbitrationPending || isSimPaused || state.isBankrupt) return;
    const interval = window.setInterval(() => {
      setState((prev) => {
        if (prev.arbitrationPending) return prev;
        const step = prev.boostRemaining > 0 ? 1.6 : 1.0;
        const next = Math.max(0, prev.arbitrationCooldown - step);
        if (next <= 0) {
          return { ...prev, arbitrationCooldown: 0, arbitrationPending: true };
        }
        return { ...prev, arbitrationCooldown: next };
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [state.arbitrationPending, isSimPaused, state.isBankrupt]);

  // Lightweight background upstream flow when viewing a single-room scene
  useEffect(() => {
    if (isSimPaused || state.isBankrupt || state.activeStage === 'majmua') return;
    const boostMult = state.boostRemaining > 0 ? 2 : 1;

    if (state.activeStage === 'kesish') {
      const konRate = (1 + (state.rigCount - 1) * 0.25 + (state.markingLevel - 1) * 0.15) * boostMult;
      const intervalMs = Math.max(1200, Math.round(4400 / konRate));
      const timer = window.setInterval(() => {
        setState((prev) => ({
          ...prev,
          rawCoreQueue: Math.min(30, prev.rawCoreQueue + 1),
          pendingLogistics: Math.min(28, prev.pendingLogistics + 1),
        }));
      }, intervalMs);
      return () => window.clearInterval(timer);
    }

    if (state.activeStage === 'maydalash') {
      const speedFactor =
        (1 +
          (state.upgrades.saw - 1) * 0.18 +
          (state.upgrades.oven - 1) * 0.18 +
          (state.upgrades.workers - 2) * 0.14) *
        getStageBayMultiplier(state, 'kesish') *
        boostMult;
      const intervalMs = Math.max(1000, Math.round(4200 / speedFactor));
      const timer = window.setInterval(() => {
        setState((prev) => {
          if (prev.driedQueue >= 30) return prev;
          return {
            ...prev,
            halfCoresStored: prev.halfCoresStored + 1,
            driedCount: prev.driedCount + 1,
            driedQueue: prev.driedQueue + 1,
          };
        });
      }, intervalMs);
      return () => window.clearInterval(timer);
    }

    if (state.activeStage === 'lab') {
      const speedFactor =
        (1 +
          (state.upgrades.crusher - 1) * 0.18 +
          (state.upgrades.pulverizer - 1) * 0.2 +
          (state.upgrades.maydalashWorkers - 2) * 0.14) *
        getStageBayMultiplier(state, 'maydalash') *
        boostMult;
      const intervalMs = Math.max(1000, Math.round(4000 / speedFactor));
      const timer = window.setInterval(() => {
        setState((prev) => {
          if (prev.labQueue >= 24) return prev;
          return {
            ...prev,
            duplicateCount: prev.duplicateCount + 1,
            pulverizedCount: prev.pulverizedCount + 1,
            labQueue: prev.labQueue + 1,
          };
        });
      }, intervalMs);
      return () => window.clearInterval(timer);
    }

    if (state.activeStage === 'ombor') {
      const intervalMs = Math.max(1800, Math.round(4600 / boostMult));
      const timer = window.setInterval(() => {
        setState((prev) => {
          const cap = getShelfCapacity(prev.shelfLevel, prev.rackSlots);
          return {
            ...prev,
            halfCoresStored: Math.min(cap, prev.halfCoresStored + 1),
            duplicateCount: Math.min(cap, prev.duplicateCount + 1),
            labQueue: Math.min(24, prev.labQueue + 1),
          };
        });
      }, intervalMs);
      return () => window.clearInterval(timer);
    }

    if (state.activeStage === 'xarita') {
      const prodRate = (1 + (state.rigCount - 1) * 0.35 + (state.upgrades.saw - 1) * 0.15) * boostMult;
      const intervalMs = Math.max(1100, Math.round(3200 / prodRate));
      const timer = window.setInterval(() => {
        setState((prev) => ({
          ...prev,
          rawCoreQueue: Math.min(30, prev.rawCoreQueue + 1),
          pendingLogistics: Math.min(30, prev.pendingLogistics + 2),
        }));
      }, intervalMs);
      return () => window.clearInterval(timer);
    }

    return undefined;
  }, [
    isSimPaused,
    state.isBankrupt,
    state.activeStage,
    state.rigCount,
    state.markingLevel,
    state.unlockedBays,
    state.upgrades.saw,
    state.upgrades.oven,
    state.upgrades.workers,
    state.upgrades.crusher,
    state.upgrades.pulverizer,
    state.upgrades.maydalashWorkers,
    state.boostRemaining > 0,
  ]);

  // Sync guided onboarding tour step -> view (Majmua/Konlar) & smooth camera room focus
  useEffect(() => {
    if (!tutorialActive) return;
    const step = TUTORIAL_STEPS[tutorialStepIndex];
    if (!step) return;
    setInspectorOpen(false);
    setPendingUnlockRoom(null);
    setSelectedComplexRoom(step.focusRoomId);
    setState((prev) => (prev.activeStage === step.stage ? prev : { ...prev, activeStage: step.stage }));
  }, [tutorialActive, tutorialStepIndex]);

  const pushPopup = useCallback(
    (text: string, screenX: number, screenY: number, accent: FloatingPopup['accent'] = 'cash') => {
      const id = popupIdRef.current++;
      setPopups((prev) => [...prev.slice(-10), { id, text, screenX, screenY, accent }]);
      window.setTimeout(() => {
        setPopups((prev) => prev.filter((p) => p.id !== id));
      }, 1350);
    },
    []
  );

  // --- Title & Restart Handlers ---
  const handleContinueGame = useCallback(() => {
    geoAudio.playClick();
    setShowTitle(false);
    setMenuOpen(false);
    if (!stateRef.current.tutorialCompleted) {
      setTutorialStepIndex(0);
      setTutorialActive(true);
    }
  }, []);

  const handleLoadLast = useCallback(() => {
    geoAudio.playClick();
    const loaded = loadGameState();
    setState(loaded);
    setActiveEvent(null);
    setShiftToast(null);
    setPopups([]);
    setShowTitle(false);
    setMenuOpen(false);
    if (!loaded.tutorialCompleted) {
      setTutorialStepIndex(0);
      setTutorialActive(true);
    }
  }, []);

  const handleStartNewGame = useCallback(() => {
    geoAudio.playClick();
    const cur = stateRef.current;
    const fresh = resetGameState({
      muted: cur.muted,
      audioVolume: cur.audioVolume,
      language: cur.language,
    });
    setState(fresh);
    setHadExistingSave(false);
    setSelectedComplexRoom(null);
    setInspectorOpen(false);
    setPendingUnlockRoom(null);
    setActiveEvent(null);
    setShiftToast(null);
    setLastAssay(null);
    setPopups([]);
    setShowTitle(false);
    setMenuOpen(false);
    setTutorialStepIndex(0);
    setTutorialActive(true);
  }, []);

  // --- Interactive Guided Onboarding Tour (`Ekskursiya`) Handlers ---
  const handleStartTour = useCallback(() => {
    geoAudio.playClick();
    setShowTitle(false);
    setMenuOpen(false);
    setInspectorOpen(false);
    setPendingUnlockRoom(null);
    setFinanceOpen(false);
    setContractsOpen(false);
    setRazvedkaOpen(false);
    setMiniGameOpen(false);
    setSelectedComplexRoom(null);
    setTutorialStepIndex(0);
    setTutorialActive(true);
  }, []);

  const handleTutorialPrev = useCallback(() => {
    geoAudio.playClick();
    setTutorialStepIndex((prev) => Math.max(0, prev - 1));
  }, []);

  const handleTutorialNext = useCallback(() => {
    geoAudio.playClick();
    setTutorialStepIndex((prev) => Math.min(TUTORIAL_STEPS.length - 1, prev + 1));
  }, []);

  const handleTutorialJump = useCallback((idx: number) => {
    geoAudio.playClick();
    setTutorialStepIndex(Math.max(0, Math.min(TUTORIAL_STEPS.length - 1, idx)));
  }, []);

  const handleFinishOrSkipTour = useCallback(() => {
    geoAudio.playUpgrade();
    setTutorialActive(false);
    setSelectedComplexRoom(null);
    setState((prev) => ({
      ...prev,
      activeStage: 'majmua',
      tutorialCompleted: true,
    }));
  }, []);

  const handleOpenMenu = useCallback(() => {
    geoAudio.playClick();
    setMenuOpen(true);
  }, []);

  const handleCloseMenu = useCallback(() => {
    geoAudio.playClick();
    setMenuOpen(false);
  }, []);

  const handleMenuToTitle = useCallback(() => {
    geoAudio.playClick();
    saveGameState(stateRef.current);
    setHadExistingSave(hasSavedProgress());
    setMenuOpen(false);
    setShowTitle(true);
  }, []);

  const handleVolume = useCallback((v: number) => {
    geoAudio.setVolume(v);
    setState((prev) => ({ ...prev, audioVolume: v }));
  }, []);

  const handleLanguage = useCallback((language: Language) => {
    setState((prev) => ({ ...prev, language }));
  }, []);

  const handleQuit = useCallback(() => {
    saveGameState(stateRef.current);
    setHadExistingSave(hasSavedProgress());
    try {
      window.close();
    } catch {
      // ignored
    }
    setQuitNotice(true);
  }, []);

  const handleToggleMute = useCallback(() => {
    setState((prev) => {
      const nextMuted = !prev.muted;
      geoAudio.setMuted(nextMuted);
      if (!nextMuted) geoAudio.playClick();
      return { ...prev, muted: nextMuted };
    });
  }, []);

  const handleSelectStage = useCallback((stage: StageId) => {
    if (stateRef.current.activeStage === stage) return;
    geoAudio.playClick();
    setPopups([]);
    if (stage !== 'majmua') {
      setInspectorOpen(false);
      setPendingUnlockRoom(null);
    }
    setState((prev) => ({
      ...prev,
      activeStage: stage,
    }));
  }, []);

  // --- Unified Majmua Room Tap, Drawer Cycling & Locked Bay Purchase ---
  const handleSelectComplexRoom = useCallback((roomId: ComplexRoomId) => {
    if (tutorialActiveRef.current) return;
    geoAudio.playClick();
    const curr = stateRef.current;
    if (isComplexRoomUnlocked(curr, roomId)) {
      setSelectedComplexRoom(roomId);
      setPendingUnlockRoom(null);
      if (roomId === 'razvedka_ofisi') {
        setInspectorOpen(false);
        setRazvedkaOpen(true);
      } else {
        setInspectorOpen(true);
      }
    } else {
      setSelectedComplexRoom(roomId);
      setInspectorOpen(false);
      setPendingUnlockRoom(roomId);
    }
  }, []);

  const handleCloseInspector = useCallback(() => {
    geoAudio.playClick();
    setInspectorOpen(false);
    setSelectedComplexRoom(null);
  }, []);

  const handleCycleInspectorRoom = useCallback((dir: -1 | 1) => {
    const rooms = getUnlockedInspectableRooms(stateRef.current);
    if (rooms.length === 0) return;
    geoAudio.playClick();
    setSelectedComplexRoom((prev) => {
      const idx = prev ? rooms.indexOf(prev) : 0;
      const baseIdx = idx >= 0 ? idx : 0;
      const nextIdx = (baseIdx + dir + rooms.length) % rooms.length;
      return rooms[nextIdx];
    });
    setInspectorOpen(true);
  }, []);

  const handleConfirmUnlockBay = useCallback(
    (roomId: ComplexRoomId) => {
      const info = LOCKED_BAY_CATALOG[roomId];
      if (!info) return;
      const curr = stateRef.current;
      const targetId = getBayUnlockTargetId(roomId);
      const evalRes = targetId ? evaluateUnlockConditions(curr, targetId) : null;
      const cost = evalRes ? evalRes.cost : info.cost;
      if (evalRes ? !evalRes.allMet : curr.cash < cost) return;

      geoAudio.playDiscoveryFanfare();
      pushPopup(
        `🔓 ${info.shortLabel}`,
        Math.round(window.innerWidth * 0.5),
        Math.round(window.innerHeight * 0.42),
        'arbitration'
      );

      setState((prev) => {
        const recheck = targetId ? evaluateUnlockConditions(prev, targetId) : null;
        const finalCost = recheck ? recheck.cost : info.cost;
        if (recheck ? !recheck.allMet : prev.cash < finalCost) return prev;
        if (info.mineId) {
          if (prev.unlockedMines.includes(info.mineId)) return prev;
          const nextSlots = prev.mineRigSlots?.[info.mineId] ?? 1;
          const nextLvl = prev.mineRigLevels?.[info.mineId] ?? 1;
          return {
            ...prev,
            cash: prev.cash - finalCost,
            unlockedMines: [...prev.unlockedMines, info.mineId],
            activeMine: info.mineId,
            rigSlots: nextSlots,
            rigLevel: nextLvl,
            rigCount: prev.rigCount + 1,
            rockHardness: MINE_CONFIGS[info.mineId].hardness,
            contracts: updateContractProgress(prev.contracts, (c) =>
              c.kind === 'discover_mine' ? c.progress + 1 : c.progress
            ),
          };
        }
        if (info.bayId) {
          if (prev.unlockedBays.includes(info.bayId)) return prev;
          const bonusMechanic =
            info.bayId === 'tamir_ustaxonasi'
              ? Math.min(MAX_MECHANICS, prev.mechanicCount + 1)
              : prev.mechanicCount;
          return {
            ...prev,
            cash: prev.cash - finalCost,
            unlockedBays: [...prev.unlockedBays, info.bayId],
            mechanicCount: bonusMechanic,
          };
        }
        return prev;
      });

      setPendingUnlockRoom(null);
      setSelectedComplexRoom(roomId);
      if (roomId === 'razvedka_ofisi') {
        setInspectorOpen(false);
        setRazvedkaOpen(true);
      } else {
        setInspectorOpen(true);
      }
    },
    [pushPopup]
  );

  const handleActivateBoost = useCallback(() => {
    if (stateRef.current.boostRemaining > 0) return;
    geoAudio.playBoost();
    setState((prev) => ({
      ...prev,
      boostRemaining: BOOST_DURATION_SECONDS,
    }));
  }, []);

  // --- Finance, Credit & Mechanic Handlers ---
  const handleTakeLoan = useCallback((amount: number, interestRate: number) => {
    setState((prev) => {
      const maxCredit = getMaxCreditLimit(prev.reputation);
      if (prev.credit.debt + amount > maxCredit) return prev;
      geoAudio.playCashDing();
      const totalDebt = prev.credit.debt + amount;
      const blendedRate =
        prev.credit.debt === 0
          ? interestRate
          : Number(
              ((prev.credit.debt * prev.credit.interestRate + amount * interestRate) / totalDebt).toFixed(3)
            );
      return {
        ...prev,
        cash: prev.cash + amount,
        credit: {
          ...prev.credit,
          debt: totalDebt,
          interestRate: blendedRate,
          isAtRisk: false,
        },
      };
    });
  }, []);

  const handleRepayLoan = useCallback((amount: number) => {
    setState((prev) => {
      const pay = Math.min(amount, prev.credit.debt);
      if (pay <= 0 || prev.cash < pay) return prev;
      geoAudio.playUpgrade();
      const nextDebt = prev.credit.debt - pay;
      return {
        ...prev,
        cash: prev.cash - pay,
        credit: {
          ...prev.credit,
          debt: nextDebt,
          warningShifts: nextDebt === 0 ? 0 : prev.credit.warningShifts,
          isAtRisk: nextDebt === 0 ? false : prev.credit.isAtRisk,
        },
      };
    });
  }, []);

  const handleHireMechanic = useCallback(() => {
    setState((prev) => {
      if (prev.mechanicCount >= MAX_MECHANICS) return prev;
      const cost = getMechanicHireCost(prev.mechanicCount);
      if (prev.cash < cost) return prev;
      geoAudio.playUpgrade();
      return {
        ...prev,
        cash: prev.cash - cost,
        mechanicCount: prev.mechanicCount + 1,
      };
    });
  }, []);

  // --- Contracts & Mini-Game Handlers ---
  const handleClaimContract = useCallback(
    (contractId: string) => {
      const curr = stateRef.current;
      const target = curr.contracts.find((c) => c.id === contractId);
      if (!target || target.progress < target.target) return;

      geoAudio.playDiscoveryFanfare();
      pushPopup(
        `+$${target.rewardCash} · +${target.rewardRep}★`,
        Math.round(window.innerWidth * 0.5),
        Math.round(window.innerHeight * 0.38),
        'arbitration'
      );

      setState((prev) => {
        const nextCompleted = prev.contractsCompleted + 1;
        const replacement = createNextContract(nextCompleted, prev.unlockedMines.length);
        return {
          ...prev,
          cash: prev.cash + target.rewardCash,
          totalEarned: prev.totalEarned + target.rewardCash,
          shiftRevenue: prev.shiftRevenue + target.rewardCash,
          reputation: prev.reputation + target.rewardRep,
          contractsCompleted: nextCompleted,
          contracts: prev.contracts.map((c) => (c.id === contractId ? replacement : c)),
        };
      });
    },
    [pushPopup]
  );

  const handleOpenMiniGameForStage = useCallback((stage: StageId) => {
    geoAudio.playClick();
    setMiniGameStageOverride(stage);
    setMiniGameOpen(true);
  }, []);

  const handleMiniGameWin = useCallback(() => {
    geoAudio.playDiscoveryFanfare();
    setState((prev) => ({
      ...prev,
      boostRemaining: Math.max(prev.boostRemaining, 12),
      bonusRewardRemaining: Math.max(prev.bonusRewardRemaining, 20),
    }));
  }, []);

  // --- Dynamic Event Action Handlers ---
  const handleRepairBreakdown = useCallback(() => {
    geoAudio.playUpgrade();
    setActiveEvent(null);
  }, []);

  const handleRestorePower = useCallback(() => {
    geoAudio.playBoost();
    setActiveEvent(null);
  }, []);

  const handleJumpToOmborEvent = useCallback(() => {
    geoAudio.playClick();
    setActiveEvent(null);
    setState((prev) => ({
      ...prev,
      activeStage: 'majmua',
      arbitrationPending: true,
    }));
    setSelectedComplexRoom('ombor_1');
    setInspectorOpen(true);
  }, []);

  // --- Kon & Xarita Upgrade Handlers ---
  const handleBuyRigSlot = useCallback(() => {
    setState((prev) => {
      const currentSlots = prev.mineRigSlots?.[prev.activeMine] ?? prev.rigSlots;
      if (currentSlots >= MAX_RIG_SLOTS) return prev;
      const targetId = getNextRigSlotTargetId(currentSlots);
      if (!targetId) return prev;
      const evalRes = evaluateUnlockConditions(prev, targetId);
      if (!evalRes.allMet) return prev;
      geoAudio.playUpgrade();
      const nextSlots = currentSlots + 1;
      const nextMineRigSlots: Record<MineType, number> = {
        oltin: prev.mineRigSlots?.oltin ?? prev.rigSlots,
        mis: prev.mineRigSlots?.mis ?? 1,
        temir: prev.mineRigSlots?.temir ?? 1,
        [prev.activeMine]: nextSlots,
      };
      return {
        ...prev,
        cash: prev.cash - evalRes.cost,
        rigSlots: nextSlots,
        mineRigSlots: nextMineRigSlots,
        rigCount: prev.rigCount + 1,
      };
    });
  }, []);

  const handleUpgradeRig = useCallback(() => {
    setState((prev) => {
      const currLvl = prev.mineRigLevels?.[prev.activeMine] ?? prev.rigLevel;
      const cost = getRigLevelUpgradeCost(currLvl);
      if (prev.cash < cost) return prev;
      geoAudio.playUpgrade();
      const nextLvl = currLvl + 1;
      const nextMineRigLevels: Record<MineType, number> = {
        oltin: prev.mineRigLevels?.oltin ?? prev.rigLevel,
        mis: prev.mineRigLevels?.mis ?? 1,
        temir: prev.mineRigLevels?.temir ?? 1,
        [prev.activeMine]: nextLvl,
      };
      return {
        ...prev,
        cash: prev.cash - cost,
        rigLevel: nextLvl,
        mineRigLevels: nextMineRigLevels,
      };
    });
  }, []);

  const handleUpgradeMarking = useCallback(() => {
    setState((prev) => {
      const cost = getMarkingUpgradeCost(prev.markingLevel);
      if (prev.cash < cost) return prev;
      geoAudio.playUpgrade();
      return { ...prev, cash: prev.cash - cost, markingLevel: prev.markingLevel + 1 };
    });
  }, []);

  const handleAddKonWorker = useCallback(() => {
    setState((prev) => {
      if (prev.upgrades.konWorkers >= MAX_VISIBLE_WORKERS) return prev;
      const cost = getKonWorkerUpgradeCost(prev.upgrades.konWorkers);
      if (prev.cash < cost) return prev;
      geoAudio.playUpgrade();
      return {
        ...prev,
        cash: prev.cash - cost,
        upgrades: { ...prev.upgrades, konWorkers: prev.upgrades.konWorkers + 1 },
      };
    });
  }, []);

  const handleBuyTruck = useCallback(() => {
    setState((prev) => {
      const cost = getTruckUpgradeCost(prev.truckCount);
      if (prev.cash < cost) return prev;
      geoAudio.playUpgrade();
      return { ...prev, cash: prev.cash - cost, truckCount: prev.truckCount + 1 };
    });
  }, []);

  const handleSelectMine = useCallback((mine: MineType) => {
    setState((prev) => {
      if (!prev.unlockedMines.includes(mine)) return prev;
      geoAudio.playClick();
      const nextSlots = prev.mineRigSlots?.[mine] ?? 1;
      const nextLvl = prev.mineRigLevels?.[mine] ?? 1;
      return {
        ...prev,
        activeMine: mine,
        rigSlots: nextSlots,
        rigLevel: nextLvl,
        rockHardness: MINE_CONFIGS[mine].hardness,
      };
    });
  }, []);

  const handleOpenRazvedkaForMine = useCallback((mine: MineType) => {
    geoAudio.playClick();
    setRazvedkaTargetMine(mine);
    setRazvedkaOpen(true);
  }, []);

  const handleDirectBuyMine = useCallback((mine: MineType) => {
    if (mine === 'oltin') return;
    const targetId = mine === 'mis' ? 'mine_mis' : 'mine_temir';
    const curr = stateRef.current;
    if (curr.unlockedMines.includes(mine)) return;
    const evalRes = evaluateUnlockConditions(curr, targetId);
    if (!evalRes.allMet) return;
    const cfg = MINE_CONFIGS[mine];
    geoAudio.playDiscoveryFanfare();
    setState((prev) => {
      if (prev.unlockedMines.includes(mine)) return prev;
      const recheck = evaluateUnlockConditions(prev, targetId);
      if (!recheck.allMet) return prev;
      const nextSlots = prev.mineRigSlots?.[mine] ?? 1;
      const nextLvl = prev.mineRigLevels?.[mine] ?? 1;
      return {
        ...prev,
        cash: prev.cash - recheck.cost,
        unlockedMines: [...prev.unlockedMines, mine],
        activeMine: mine,
        rigSlots: nextSlots,
        rigLevel: nextLvl,
        rigCount: prev.rigCount + 1,
        rockHardness: cfg.hardness,
        contracts: updateContractProgress(prev.contracts, (c) =>
          c.kind === 'discover_mine' ? c.progress + 1 : c.progress
        ),
      };
    });
    setRazvedkaOpen(false);
    setRazvedkaTargetMine(null);
  }, []);

  // --- Razvedka Exploration Handlers ---
  const handleStartSurvey = useCallback((sectorId: ExplorationSectorId) => {
    const sector = EXPLORATION_SECTORS.find((s) => s.id === sectorId);
    if (!sector) return;
    const targetId = getSectorUnlockTargetId(sectorId);
    setState((prev) => {
      if (prev.explorationState.status === 'surveying') return prev;
      const evalRes = evaluateUnlockConditions(prev, targetId);
      if (!evalRes.allMet) return prev;
      geoAudio.playClick();
      const duration = prev.unlockedBays.includes('razvedka_ofisi')
        ? Math.max(4, Math.round(sector.durationSeconds * 0.7))
        : sector.durationSeconds;
      return {
        ...prev,
        cash: prev.cash - evalRes.cost,
        explorationState: {
          ...prev.explorationState,
          status: 'surveying',
          sectorId,
          remainingSeconds: duration,
          durationSeconds: duration,
          outcome: 'none',
          targetMine: null,
          licenseCost: 0,
        },
      };
    });
  }, []);

  const handleSeismicPulse = useCallback(() => {
    geoAudio.playClick();
    setState((prev) => {
      if (prev.explorationState.status !== 'surveying') return prev;
      return {
        ...prev,
        explorationState: {
          ...prev.explorationState,
          remainingSeconds: Math.max(0.2, prev.explorationState.remainingSeconds - 2),
        },
      };
    });
  }, []);

  const handleClaimLicense = useCallback(() => {
    let succeeded = false;
    setState((prev) => {
      const exp = prev.explorationState;
      if (exp.status !== 'discovered') return prev;

      if (exp.outcome === 'mis' || exp.outcome === 'temir') {
        const targetId = exp.outcome === 'mis' ? 'mine_mis' : 'mine_temir';
        const evalRes = evaluateUnlockConditions(prev, targetId);
        if (!evalRes.allMet) return prev;
        succeeded = true;
        geoAudio.playDiscoveryFanfare();
        const mineId = exp.outcome;
        const alreadyUnlocked = prev.unlockedMines.includes(mineId);
        const nextUnlocked = alreadyUnlocked ? prev.unlockedMines : [...prev.unlockedMines, mineId];
        const nextSlots = prev.mineRigSlots?.[mineId] ?? 1;
        const nextLvl = prev.mineRigLevels?.[mineId] ?? 1;
        const xpRes = awardGeologistXp(
          prev.geologistXp,
          prev.geologistLevel,
          45,
          prev.geologistCount,
          prev.unlockedBays.includes('geologlar_xonasi')
        );
        return {
          ...prev,
          cash: prev.cash - evalRes.cost,
          unlockedMines: nextUnlocked,
          activeMine: mineId,
          rigSlots: nextSlots,
          rigLevel: nextLvl,
          rigCount: !alreadyUnlocked ? prev.rigCount + 1 : prev.rigCount,
          rockHardness: MINE_CONFIGS[mineId].hardness,
          geologistXp: xpRes.geologistXp,
          geologistLevel: xpRes.geologistLevel,
          contracts: !alreadyUnlocked
            ? updateContractProgress(prev.contracts, (c) =>
                c.kind === 'discover_mine' ? c.progress + 1 : c.progress
              )
            : prev.contracts,
          explorationState: {
            ...createInitialExplorationState(),
            completedCount: exp.completedCount + 1,
          },
        };
      }

      if (prev.cash < exp.licenseCost) return prev;
      succeeded = true;
      geoAudio.playDiscoveryFanfare();
      const nextRichBonus =
        exp.outcome === 'rich_gold' ? Number((prev.richGoldBonus + 0.25).toFixed(2)) : prev.richGoldBonus;
      const xpRes = awardGeologistXp(
        prev.geologistXp,
        prev.geologistLevel,
        40,
        prev.geologistCount,
        prev.unlockedBays.includes('geologlar_xonasi')
      );
      return {
        ...prev,
        cash: prev.cash - exp.licenseCost,
        richGoldBonus: nextRichBonus,
        geologistXp: xpRes.geologistXp,
        geologistLevel: xpRes.geologistLevel,
        explorationState: {
          ...createInitialExplorationState(),
          completedCount: exp.completedCount + 1,
        },
      };
    });
    if (succeeded) {
      setRazvedkaOpen(false);
      setRazvedkaTargetMine(null);
    }
  }, []);

  const handleResetSurvey = useCallback(() => {
    geoAudio.playClick();
    setState((prev) => ({
      ...prev,
      explorationState: {
        ...createInitialExplorationState(),
        completedCount: prev.explorationState.completedCount,
      },
    }));
  }, []);

  // --- Kesish / Maydalash / Ombor / Lab Upgrade & Slot Expansion Handlers ---
  const handleUpgradeSaw = useCallback(() => {
    setState((prev) => {
      const cost = getSawUpgradeCost(prev.upgrades.saw);
      if (prev.cash < cost) return prev;
      geoAudio.playUpgrade();
      return { ...prev, cash: prev.cash - cost, upgrades: { ...prev.upgrades, saw: prev.upgrades.saw + 1 } };
    });
  }, []);

  const handleBuySawSlot = useCallback(() => {
    setState((prev) => {
      if (prev.sawSlots >= MAX_SAW_SLOTS) return prev;
      const targetId = getNextSawSlotTargetId(prev.sawSlots);
      if (!targetId) return prev;
      const evalRes = evaluateUnlockConditions(prev, targetId);
      if (!evalRes.allMet) return prev;
      geoAudio.playUpgrade();
      return { ...prev, cash: prev.cash - evalRes.cost, sawSlots: prev.sawSlots + 1 };
    });
  }, []);

  const handleUpgradeOven = useCallback(() => {
    setState((prev) => {
      const cost = getOvenUpgradeCost(prev.upgrades.oven);
      if (prev.cash < cost) return prev;
      geoAudio.playUpgrade();
      return { ...prev, cash: prev.cash - cost, upgrades: { ...prev.upgrades, oven: prev.upgrades.oven + 1 } };
    });
  }, []);

  const handleAddWorker = useCallback(() => {
    setState((prev) => {
      if (prev.upgrades.workers >= MAX_VISIBLE_WORKERS) return prev;
      const cost = getWorkerUpgradeCost(prev.upgrades.workers);
      if (prev.cash < cost) return prev;
      geoAudio.playUpgrade();
      return {
        ...prev,
        cash: prev.cash - cost,
        upgrades: { ...prev.upgrades, workers: prev.upgrades.workers + 1 },
      };
    });
  }, []);

  const handleUpgradeCrusher = useCallback(() => {
    setState((prev) => {
      const cost = getCrusherUpgradeCost(prev.upgrades.crusher);
      if (prev.cash < cost) return prev;
      geoAudio.playUpgrade();
      return {
        ...prev,
        cash: prev.cash - cost,
        upgrades: { ...prev.upgrades, crusher: prev.upgrades.crusher + 1 },
      };
    });
  }, []);

  const handleBuyCrusherSlot = useCallback(() => {
    setState((prev) => {
      if (prev.crusherSlots >= MAX_CRUSHER_SLOTS) return prev;
      const targetId = getNextCrusherSlotTargetId(prev.crusherSlots);
      if (!targetId) return prev;
      const evalRes = evaluateUnlockConditions(prev, targetId);
      if (!evalRes.allMet) return prev;
      geoAudio.playUpgrade();
      return { ...prev, cash: prev.cash - evalRes.cost, crusherSlots: prev.crusherSlots + 1 };
    });
  }, []);

  const handleUpgradePulverizer = useCallback(() => {
    setState((prev) => {
      const cost = getPulverizerUpgradeCost(prev.upgrades.pulverizer);
      if (prev.cash < cost) return prev;
      geoAudio.playUpgrade();
      return {
        ...prev,
        cash: prev.cash - cost,
        upgrades: { ...prev.upgrades, pulverizer: prev.upgrades.pulverizer + 1 },
      };
    });
  }, []);

  const handleBuyPulverizerSlot = useCallback(() => {
    setState((prev) => {
      if (prev.pulverizerSlots >= MAX_PULVERIZER_SLOTS) return prev;
      const targetId = getNextPulverizerSlotTargetId(prev.pulverizerSlots);
      if (!targetId) return prev;
      const evalRes = evaluateUnlockConditions(prev, targetId);
      if (!evalRes.allMet) return prev;
      geoAudio.playUpgrade();
      return { ...prev, cash: prev.cash - evalRes.cost, pulverizerSlots: prev.pulverizerSlots + 1 };
    });
  }, []);

  const handleAddMaydalashWorker = useCallback(() => {
    setState((prev) => {
      if (prev.upgrades.maydalashWorkers >= MAX_VISIBLE_WORKERS) return prev;
      const cost = getMaydalashWorkerUpgradeCost(prev.upgrades.maydalashWorkers);
      if (prev.cash < cost) return prev;
      geoAudio.playUpgrade();
      return {
        ...prev,
        cash: prev.cash - cost,
        upgrades: { ...prev.upgrades, maydalashWorkers: prev.upgrades.maydalashWorkers + 1 },
      };
    });
  }, []);

  const handleUpgradeShelf = useCallback(() => {
    setState((prev) => {
      const cost = getShelfUpgradeCost(prev.shelfLevel);
      if (prev.cash < cost) return prev;
      geoAudio.playUpgrade();
      const nextShelf = prev.shelfLevel + 1;
      return {
        ...prev,
        cash: prev.cash - cost,
        shelfLevel: nextShelf,
        omborCapacity: getShelfCapacity(nextShelf, prev.rackSlots),
      };
    });
  }, []);

  const handleBuyRackSlot = useCallback(() => {
    setState((prev) => {
      if (prev.rackSlots >= MAX_RACK_SLOTS) return prev;
      const targetId = getNextRackSlotTargetId(prev.rackSlots);
      if (!targetId) return prev;
      const evalRes = evaluateUnlockConditions(prev, targetId);
      if (!evalRes.allMet) return prev;
      geoAudio.playUpgrade();
      const nextRacks = prev.rackSlots + 1;
      return {
        ...prev,
        cash: prev.cash - evalRes.cost,
        rackSlots: nextRacks,
        omborCapacity: getShelfCapacity(prev.shelfLevel, nextRacks),
      };
    });
  }, []);

  const handleAddOmborWorker = useCallback(() => {
    setState((prev) => {
      if (prev.upgrades.omborWorkers >= MAX_VISIBLE_WORKERS) return prev;
      const cost = getOmborWorkerUpgradeCost(prev.upgrades.omborWorkers);
      if (prev.cash < cost) return prev;
      geoAudio.playUpgrade();
      return {
        ...prev,
        cash: prev.cash - cost,
        upgrades: { ...prev.upgrades, omborWorkers: prev.upgrades.omborWorkers + 1 },
      };
    });
  }, []);

  const handleRunArbitration = useCallback(
    (screenX?: number, screenY?: number) => {
      const curr = stateRef.current;
      if (!curr.arbitrationPending) return;
      const bonusMult =
        (curr.bonusRewardRemaining > 0 ? 1.25 : 1.0) * getStageBayMultiplier(curr, 'ombor');
      const { payout: basePay, repGain } = getArbitrationReward(
        curr.shelfLevel,
        curr.reputation,
        curr.halfCoresStored + curr.duplicateCount
      );
      const payout = Math.round(basePay * bonusMult);
      geoAudio.playArbitrationChime();
      setArbitrationPulseNonce((n) => n + 1);

      const px = screenX ?? Math.round(window.innerWidth * 0.5);
      const py = screenY ?? Math.round(window.innerHeight * 0.44);
      pushPopup(`+$${payout} · +${repGain}★ · +35 XP`, px, py, 'arbitration');

      setState((prev) => {
        const xpRes = awardGeologistXp(
          prev.geologistXp,
          prev.geologistLevel,
          35,
          prev.geologistCount,
          prev.unlockedBays.includes('geologlar_xonasi')
        );
        return {
          ...prev,
          cash: prev.cash + payout,
          totalEarned: prev.totalEarned + payout,
          shiftRevenue: prev.shiftRevenue + payout,
          reputation: prev.reputation + repGain,
          geologistXp: xpRes.geologistXp,
          geologistLevel: xpRes.geologistLevel,
          coresStored: Math.max(0, prev.coresStored - 3),
          arbitrationPending: false,
          arbitrationCooldown: ARBITRATION_COOLDOWN_SECONDS,
          arbitrationCompletedCount: prev.arbitrationCompletedCount + 1,
          totalArbitrajPassed: prev.totalArbitrajPassed + 1,
          contracts: updateContractProgress(prev.contracts, (c) =>
            c.kind === 'pass_arbitration' ? c.progress + 1 : c.progress
          ),
        };
      });
    },
    [pushPopup]
  );

  const handleHireGeologist = useCallback(() => {
    setState((prev) => {
      if (!prev.unlockedBays.includes('geologlar_xonasi')) return prev;
      if (prev.geologistCount >= MAX_GEOLOGISTS) return prev;
      const cost = getGeologistHireCost(prev.geologistCount);
      if (prev.cash < cost) return prev;
      geoAudio.playUpgrade();
      return { ...prev, cash: prev.cash - cost, geologistCount: prev.geologistCount + 1 };
    });
  }, []);

  const handleUpgradeGeologist = useCallback(() => {
    setState((prev) => {
      if (!prev.unlockedBays.includes('geologlar_xonasi')) return prev;
      const cost = getGeologistUpgradeCost(prev.geologistLevel);
      if (prev.cash < cost) return prev;
      geoAudio.playUpgrade();
      const trainingXp = Math.max(50, Math.round(getGeologistXpThreshold(prev.geologistLevel) * 0.4));
      const xpRes = awardGeologistXp(
        prev.geologistXp,
        prev.geologistLevel,
        trainingXp,
        prev.geologistCount,
        true
      );
      return {
        ...prev,
        cash: prev.cash - cost,
        geologistXp: xpRes.geologistXp,
        geologistLevel: xpRes.geologistLevel,
      };
    });
  }, []);

  const handleUpgradeFurnace = useCallback(() => {
    setState((prev) => {
      const cost = getFurnaceUpgradeCost(prev.furnaceLevel);
      if (prev.cash < cost) return prev;
      geoAudio.playUpgrade();
      return { ...prev, cash: prev.cash - cost, furnaceLevel: prev.furnaceLevel + 1 };
    });
  }, []);

  const handleBuyFurnaceSlot = useCallback(() => {
    setState((prev) => {
      if (prev.furnaceSlots >= MAX_FURNACE_SLOTS) return prev;
      const targetId = getNextFurnaceSlotTargetId(prev.furnaceSlots);
      if (!targetId) return prev;
      const evalRes = evaluateUnlockConditions(prev, targetId);
      if (!evalRes.allMet) return prev;
      geoAudio.playUpgrade();
      return { ...prev, cash: prev.cash - evalRes.cost, furnaceSlots: prev.furnaceSlots + 1 };
    });
  }, []);

  const handleAddFurnaceWorker = useCallback(() => {
    setState((prev) => {
      if (prev.upgrades.furnaceWorkers >= MAX_VISIBLE_WORKERS) return prev;
      const cost = getFurnaceWorkerUpgradeCost(prev.upgrades.furnaceWorkers);
      if (prev.cash < cost) return prev;
      geoAudio.playUpgrade();
      return {
        ...prev,
        cash: prev.cash - cost,
        upgrades: { ...prev.upgrades, furnaceWorkers: prev.upgrades.furnaceWorkers + 1 },
      };
    });
  }, []);

  const handleUpgradeQaqc = useCallback(() => {
    setState((prev) => {
      const cost = getQaqcUpgradeCost(prev.qaqcLevel);
      if (prev.cash < cost) return prev;
      geoAudio.playUpgrade();
      const xpRes = awardGeologistXp(
        prev.geologistXp,
        prev.geologistLevel,
        18,
        prev.geologistCount,
        prev.unlockedBays.includes('geologlar_xonasi')
      );
      return {
        ...prev,
        cash: prev.cash - cost,
        qaqcLevel: prev.qaqcLevel + 1,
        geologistXp: xpRes.geologistXp,
        geologistLevel: xpRes.geologistLevel,
      };
    });
  }, []);

  const handleUpgradeAnalyzer = useCallback(() => {
    setState((prev) => {
      const cost = getAnalyzerUpgradeCost(prev.analyzerLevel);
      if (prev.cash < cost) return prev;
      geoAudio.playUpgrade();
      return { ...prev, cash: prev.cash - cost, analyzerLevel: prev.analyzerLevel + 1 };
    });
  }, []);

  const handleBuyAnalyzerSlot = useCallback(() => {
    setState((prev) => {
      if (prev.analyzerSlots >= MAX_ANALYZER_SLOTS) return prev;
      const targetId = getNextAnalyzerSlotTargetId(prev.analyzerSlots);
      if (!targetId) return prev;
      const evalRes = evaluateUnlockConditions(prev, targetId);
      if (!evalRes.allMet) return prev;
      geoAudio.playUpgrade();
      return { ...prev, cash: prev.cash - evalRes.cost, analyzerSlots: prev.analyzerSlots + 1 };
    });
  }, []);

  const handleAddLabWorker = useCallback(() => {
    setState((prev) => {
      if (prev.upgrades.labWorkers >= MAX_VISIBLE_WORKERS) return prev;
      const cost = getLabWorkerUpgradeCost(prev.upgrades.labWorkers);
      if (prev.cash < cost) return prev;
      geoAudio.playUpgrade();
      return {
        ...prev,
        cash: prev.cash - cost,
        upgrades: { ...prev.upgrades, labWorkers: prev.upgrades.labWorkers + 1 },
      };
    });
  }, []);

  // --- Scene Production Callbacks (Respecting Breakdowns, Outages, Dust Storm, Ombor Capacity & +25% Mini-game Bonus) ---
  const isStageBlocked = (stage: StageId): boolean => {
    const ev = eventRef.current;
    if (!ev) return false;
    if (ev.kind === 'power_outage') return true;
    if (ev.kind === 'breakdown' && ev.targetStage === stage) return true;
    return false;
  };

  const handleCoreBoxTagged = useCallback(
    (screenX: number, screenY: number) => {
      if (showTitle || tutorialActiveRef.current || stateRef.current.isBankrupt || isStageBlocked('kon')) return;
      const curr = stateRef.current;
      // Real Ombor queue bottleneck: throttle mining & unloading when Ombor is full
      if (isOmborFull(curr)) {
        const now = Date.now();
        if (now - omborFullPopupAtRef.current > 4500) {
          omborFullPopupAtRef.current = now;
          pushPopup('Ombor to‘la', screenX, screenY, 'expense');
        }
        return;
      }

      const dustPenalty = eventRef.current?.kind === 'dust_storm' ? 0.65 : 1.0;
      const bonusMult = curr.bonusRewardRemaining > 0 ? 1.25 : 1.0;
      const payout = Math.round(
        getCoreBoxPayout(curr.markingLevel, curr.activeMine, curr.richGoldBonus) * dustPenalty * bonusMult
      );
      geoAudio.playCashDing();
      pushPopup(`+$${payout}`, screenX, screenY, 'cash');
      setState((prev) => {
        if (isOmborFull(prev)) return prev;
        const xpRes = awardGeologistXp(
          prev.geologistXp,
          prev.geologistLevel,
          3 + Math.min(4, Math.floor(prev.markingLevel / 2)),
          prev.geologistCount,
          prev.unlockedBays.includes('geologlar_xonasi')
        );
        return {
          ...prev,
          cash: prev.cash + payout,
          totalEarned: prev.totalEarned + payout,
          shiftRevenue: prev.shiftRevenue + payout,
          coresStored: Math.min(prev.omborCapacity, prev.coresStored + 1),
          geologistXp: xpRes.geologistXp,
          geologistLevel: xpRes.geologistLevel,
          rawCoresDelivered: prev.rawCoresDelivered + 1,
          rawCoreQueue: Math.min(36, prev.rawCoreQueue + 1),
          pendingLogistics: Math.min(30, prev.pendingLogistics + 1),
        };
      });
    },
    [pushPopup, showTitle]
  );

  const handleDrillPulse = useCallback(() => {
    if (!showTitle && !tutorialActiveRef.current) geoAudio.playDrillImpact();
  }, [showTitle]);

  const handleTruckDelivery = useCallback(() => {
    if (showTitle || tutorialActiveRef.current || stateRef.current.isBankrupt) return;
    setState((prev) => {
      if (isOmborFull(prev)) return prev;
      const cleared = Math.min(prev.pendingLogistics, Math.max(1, prev.truckCount));
      if (cleared <= 0) return prev;
      return {
        ...prev,
        pendingLogistics: Math.max(0, prev.pendingLogistics - cleared),
        driedQueue: Math.min(30, prev.driedQueue + 1),
      };
    });
  }, [showTitle]);

  const handleHalfCoreStored = useCallback(() => {
    if (showTitle || stateRef.current.isBankrupt || isStageBlocked('kesish')) return;
    setState((prev) => {
      const cap = prev.omborCapacity;
      return {
        ...prev,
        halfCoresStored: Math.min(cap + 40, prev.halfCoresStored + 1),
      };
    });
  }, [showTitle]);

  const handleCrateDelivered = useCallback(
    (screenX: number, screenY: number) => {
      if (showTitle || stateRef.current.isBankrupt || isStageBlocked('kesish')) return;
      const curr = stateRef.current;
      const bonusMult = curr.bonusRewardRemaining > 0 ? 1.25 : 1.0;
      const payout = Math.round(
        getCratePayout(curr.upgrades.oven, curr.upgrades.saw, curr.activeMine, curr.richGoldBonus) * bonusMult
      );
      geoAudio.playCashDing();
      pushPopup(`+$${payout}`, screenX, screenY, 'cash');
      setState((prev) => ({
        ...prev,
        cash: prev.cash + payout,
        totalEarned: prev.totalEarned + payout,
        shiftRevenue: prev.shiftRevenue + payout,
        rawCoreQueue: Math.max(0, prev.rawCoreQueue - 1),
        driedCount: prev.driedCount + 1,
        totalCoresProcessed: prev.totalCoresProcessed + 1,
        driedQueue: Math.min(32, prev.driedQueue + 1),
        pendingLogistics: Math.min(30, prev.pendingLogistics + 1),
        contracts: updateContractProgress(prev.contracts, (c) =>
          c.kind === 'dry_crates' ? c.progress + 1 : c.progress
        ),
      }));
    },
    [pushPopup, showTitle]
  );

  const handleConsumeDried = useCallback(() => {
    if (showTitle || stateRef.current.isBankrupt || isStageBlocked('maydalash')) return;
    setState((prev) => ({ ...prev, driedQueue: Math.max(0, prev.driedQueue - 1) }));
  }, [showTitle]);

  const handleDuplicateStored = useCallback(() => {
    if (showTitle || stateRef.current.isBankrupt || isStageBlocked('maydalash')) return;
    setState((prev) => ({ ...prev, duplicateCount: prev.duplicateCount + 1 }));
  }, [showTitle]);

  const handlePouchDelivered = useCallback(
    (screenX: number, screenY: number) => {
      if (showTitle || stateRef.current.isBankrupt || isStageBlocked('maydalash')) return;
      const curr = stateRef.current;
      const bonusMult = curr.bonusRewardRemaining > 0 ? 1.25 : 1.0;
      const payout = Math.round(
        getPouchPayout(
          curr.upgrades.pulverizer,
          curr.upgrades.crusher,
          curr.activeMine,
          curr.richGoldBonus
        ) * bonusMult
      );
      geoAudio.playCashDing();
      pushPopup(`+$${payout}`, screenX, screenY, 'cash');
      setState((prev) => ({
        ...prev,
        cash: prev.cash + payout,
        totalEarned: prev.totalEarned + payout,
        shiftRevenue: prev.shiftRevenue + payout,
        coresStored: Math.max(0, prev.coresStored - 1),
        pulverizedCount: prev.pulverizedCount + 1,
        labQueue: Math.min(28, prev.labQueue + 1),
      }));
    },
    [pushPopup, showTitle]
  );

  const handleConsumeLabQueue = useCallback(() => {
    if (showTitle || stateRef.current.isBankrupt || isStageBlocked('lab')) return;
    setState((prev) => ({ ...prev, labQueue: Math.max(0, prev.labQueue - 1) }));
  }, [showTitle]);

  const handleAssayCompleted = useCallback(
    (screenX: number, screenY: number) => {
      if (showTitle || stateRef.current.isBankrupt || isStageBlocked('lab')) return;
      const curr = stateRef.current;
      const variableCost = getLabBatchVariableCost(curr);
      const bonusMult = curr.bonusRewardRemaining > 0 ? 1.25 : 1.0;
      const minAcc = getResistanceProfile(curr).minQaqcAccuracy;
      const geologUnlocked = curr.unlockedBays.includes('geologlar_xonasi');
      const report = generateAssayReport(
        assayIdRef.current++,
        curr.analyzerLevel,
        curr.qaqcLevel,
        curr.activeMine,
        curr.richGoldBonus,
        variableCost,
        bonusMult,
        curr.geologistCount,
        curr.geologistLevel,
        curr.furnaceLevel,
        minAcc,
        geologUnlocked
      );
      const netDelta = report.payout - variableCost;
      geoAudio.playCashDing();
      setLastAssay(report);
      const penaltyTag =
        report.errorPenalty && report.errorPenalty > 0 ? `, jarima −$${report.errorPenalty}` : '';
      pushPopup(`+$${report.payout} (−$${variableCost}${penaltyTag})`, screenX, screenY, 'assay');
      setState((prev) => {
        const qaqcBonusXp = report.accuracyPct >= minAcc ? 5 : 0;
        const xpRes = awardGeologistXp(
          prev.geologistXp,
          prev.geologistLevel,
          10 + qaqcBonusXp,
          prev.geologistCount,
          prev.unlockedBays.includes('geologlar_xonasi')
        );
        return {
          ...prev,
          cash: prev.cash + netDelta,
          totalEarned: prev.totalEarned + report.payout,
          shiftRevenue: prev.shiftRevenue + report.payout,
          shiftVariableCosts: prev.shiftVariableCosts + variableCost,
          coresStored: Math.max(0, prev.coresStored - 1),
          analyzedCount: prev.analyzedCount + 1,
          totalSamplesAnalyzed: prev.totalSamplesAnalyzed + 1,
          geologistXp: xpRes.geologistXp,
          geologistLevel: xpRes.geologistLevel,
          contracts: updateContractProgress(prev.contracts, (c) => {
            if (c.kind === 'analyze_batches') return c.progress + 1;
            if (c.kind === 'high_accuracy' && report.accuracyPct >= (c.minAccuracy ?? 78.0)) {
              return c.target;
            }
            return c.progress;
          }),
        };
      });
    },
    [pushPopup, showTitle]
  );

  // Unified Majmua combined pipeline handlers
  const handleComplexKesishProduced = useCallback(
    (screenX: number, screenY: number) => {
      if (tutorialActiveRef.current) return;
      handleHalfCoreStored();
      handleCrateDelivered(screenX, screenY);
    },
    [handleHalfCoreStored, handleCrateDelivered]
  );

  const handleComplexMaydalashProduced = useCallback(
    (screenX: number, screenY: number) => {
      if (tutorialActiveRef.current) return;
      handleConsumeDried();
      handleDuplicateStored();
      handlePouchDelivered(screenX, screenY);
    },
    [handleConsumeDried, handleDuplicateStored, handlePouchDelivered]
  );

  const handleComplexLabProduced = useCallback(
    (screenX: number, screenY: number) => {
      if (tutorialActiveRef.current) return;
      handleConsumeLabQueue();
      handleAssayCompleted(screenX, screenY);
    },
    [handleConsumeLabQueue, handleAssayCompleted]
  );

  const isKonView = state.activeStage === 'kon';
  const activeTutorialHighlight = tutorialActive
    ? (TUTORIAL_STEPS[tutorialStepIndex]?.highlightTarget ?? 'none')
    : 'none';
  const claimableContracts = state.contracts.filter((c) => c.progress >= c.target).length;
  const totalIncomePer30s = getTotalComplexIncomePer30s(state);
  const truckCost = getTruckUpgradeCost(state.truckCount);
  const nextRigSlotTarget = state.rigSlots < MAX_RIG_SLOTS ? getNextRigSlotTargetId(state.rigSlots) : null;
  const canBuyRigSlotNow =
    nextRigSlotTarget !== null && evaluateUnlockConditions(state, nextRigSlotTarget).allMet;

  return (
    <main
      className={`relative h-dvh w-screen overflow-hidden ${
        isKonView ? 'bg-[#7ec4ef]' : 'bg-[#3b434f]'
      }`}
    >
      {/* Active 3D Scene: ONLY Unified Majmua (Indoor Complex) ⇄ Konlar (Outdoor Mines) */}
      {isKonView ? (
        <KonScene
          state={state}
          paused={isPaused}
          rigSlots={state.rigSlots}
          rigLevel={state.rigLevel}
          markingLevel={state.markingLevel}
          workerCount={state.upgrades.konWorkers}
          truckCount={state.truckCount}
          boostActive={state.boostRemaining > 0}
          rawCoreQueue={state.rawCoreQueue}
          cash={state.cash}
          shiftElapsed={state.shiftElapsed}
          activeMine={state.activeMine}
          unlockedMines={state.unlockedMines}
          explorationState={state.explorationState}
          onSelectMine={handleSelectMine}
          onBuyRigSlot={handleBuyRigSlot}
          onDirectBuyMine={handleDirectBuyMine}
          onStartSurvey={handleStartSurvey}
          onOpenRazvedkaForMine={handleOpenRazvedkaForMine}
          onCoreBoxTagged={handleCoreBoxTagged}
          onDrillPulse={handleDrillPulse}
        />
      ) : (
        <ComplexScene
          paused={isPaused}
          state={state}
          selectedRoomId={selectedComplexRoom}
          inspectorOpen={inspectorOpen}
          arbitrationPulseNonce={arbitrationPulseNonce}
          breakdownStage={activeEvent?.kind === 'breakdown' ? activeEvent.targetStage : null}
          onSelectRoom={handleSelectComplexRoom}
          onKonProduced={handleCoreBoxTagged}
          onKesishProduced={handleComplexKesishProduced}
          onMaydalashProduced={handleComplexMaydalashProduced}
          onLabProduced={handleComplexLabProduced}
          onTruckDelivery={handleTruckDelivery}
        />
      )}

      {/* Floating Cash / Arbitraj / Assay Popups */}
      {!showTitle && (
        <div className="pointer-events-none fixed inset-0 z-30 overflow-hidden">
          {popups.map((popup) => (
            <div
              key={popup.id}
              className={`floating-cash font-mono-num fixed whitespace-nowrap rounded-full px-2.5 py-0.5 text-sm font-extrabold shadow-lg backdrop-blur-sm ${
                popup.accent === 'arbitration'
                  ? 'border border-amber-200 bg-amber-600/90 text-amber-50'
                  : popup.accent === 'assay'
                    ? 'border border-emerald-300/75 bg-[#0c2420]/90 text-emerald-300'
                    : popup.accent === 'expense'
                      ? 'border border-orange-300/80 bg-orange-950/90 text-orange-200'
                      : 'border border-amber-300/60 bg-[#1a140d]/85 text-amber-300'
              }`}
              style={{
                left: `${popup.screenX}px`,
                top: `${popup.screenY}px`,
              }}
            >
              {popup.text}
            </div>
          ))}
        </div>
      )}

      {/* Active HUD & Controls (hidden cleanly behind Title Screen until started) */}
      {!showTitle && (
        <>
          <TopHud
            activeStage={isKonView ? 'kon' : 'majmua'}
            cash={state.cash}
            incomePer30s={totalIncomePer30s}
            coresStored={state.coresStored}
            omborCapacity={state.omborCapacity}
            geologistXp={state.geologistXp}
            geologistLevel={state.geologistLevel}
            reputation={state.reputation}
            claimableContracts={claimableContracts}
            activeMine={state.activeMine}
            shiftDay={state.shiftDay}
            shiftElapsed={state.shiftElapsed}
            creditAtRisk={state.credit.isAtRisk}
            lang={state.language}
            tutorialHighlight={activeTutorialHighlight}
            onOpenMenu={handleOpenMenu}
            onOpenContracts={() => {
              geoAudio.playClick();
              setContractsOpen(true);
            }}
            onOpenFinance={() => {
              geoAudio.playClick();
              setFinanceOpen(true);
            }}
          />

          <FlyingCoins cash={state.cash} contractsCompleted={state.contractsCompleted} />

          {/* Logical 2-View Switcher: ONLY Majmua (Indoor Complex) ⇄ Konlar (Outdoor Mines & Razvedka) */}
          <nav
            id="view-mode-switcher"
            aria-label="Majmua va Konlar o‘rtasida almashish"
            className="pointer-events-none fixed inset-x-0 top-[80px] z-20 flex justify-center px-2 sm:top-[92px]"
          >
            <div className="hud-glass pointer-events-auto inline-flex items-center gap-1 rounded-full p-1">
              <button
                id="tab-view-majmua"
                type="button"
                onClick={() => handleSelectStage('majmua')}
                aria-pressed={!isKonView}
                className={`flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1 text-[11px] font-extrabold tracking-tight transition sm:px-4 sm:text-xs ${
                  !isKonView
                    ? 'border border-amber-300/90 bg-gradient-to-b from-amber-500/45 to-amber-800/55 text-amber-50 shadow-[0_0_12px_rgba(245,184,46,0.32)]'
                    : 'border border-transparent text-amber-100/75 hover:bg-amber-400/10 hover:text-amber-100'
                }`}
              >
                <span>🏢 Majmua</span>
                {state.arbitrationPending && isKonView && (
                  <span className="inline-flex h-1.5 w-1.5 animate-pulse rounded-full bg-amber-300" />
                )}
              </button>

              <button
                id="tab-view-konlar"
                type="button"
                onClick={() => handleSelectStage('kon')}
                aria-pressed={isKonView}
                className={`flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1 text-[11px] font-extrabold tracking-tight transition sm:px-4 sm:text-xs ${
                  isKonView
                    ? 'border border-yellow-300/90 bg-gradient-to-b from-yellow-500/40 to-amber-800/50 text-yellow-50 shadow-[0_0_12px_rgba(250,204,21,0.3)]'
                    : 'border border-transparent text-amber-100/75 hover:bg-amber-400/10 hover:text-amber-100'
                } ${activeTutorialHighlight === 'nav-konlar' ? 'tutorial-highlight-ring' : ''}`}
              >
                <span>⛏ Konlar</span>
                {state.explorationState.status === 'discovered' && (
                  <span
                    title="Razvedka natijasi tayyor"
                    className="inline-flex h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-300 shadow-[0_0_6px_rgba(52,211,153,0.95)]"
                  />
                )}
              </button>
            </div>
          </nav>

          <EventOverlays
            activeStage={isKonView ? 'kon' : 'majmua'}
            activeEvent={activeEvent}
            mechanicCount={state.mechanicCount}
            shiftToast={shiftToast}
            onRepairBreakdown={handleRepairBreakdown}
            onRestorePower={handleRestorePower}
            onJumpToOmbor={handleJumpToOmborEvent}
            onDismissShiftToast={() => setShiftToast(null)}
          />

          {/* Subtle Active Boost / Mini-Game Bonus Indicator */}
          {(state.boostRemaining > 0 || state.bonusRewardRemaining > 0) && !activeEvent && !shiftToast && (
            <div
              className={`pointer-events-none fixed inset-x-0 z-20 flex justify-center ${
                isKonView ? 'top-[162px] sm:top-[176px]' : 'top-[120px] sm:top-[132px]'
              }`}
            >
              <div className="hud-btn-boost-active font-mono-num rounded-full px-3 py-0.5 text-[10.5px] font-bold tracking-wide text-amber-50">
                {state.boostRemaining > 0 ? `2× TEZLIK ${state.boostRemaining.toFixed(0)}s` : ''}
                {state.boostRemaining > 0 && state.bonusRewardRemaining > 0 ? ' · ' : ''}
                {state.bonusRewardRemaining > 0 ? `+25% BONUS ${state.bonusRewardRemaining.toFixed(0)}s` : ''}
              </div>
            </div>
          )}

          {!isKonView ? (
            <>
              {/* Slide-Up Room Inspector Drawer when tapping any unlocked room in Majmua */}
              <RoomInspectorDrawer
                open={inspectorOpen}
                roomId={selectedComplexRoom}
                state={state}
                lastAssay={lastAssay}
                onClose={handleCloseInspector}
                onPrevRoom={() => handleCycleInspectorRoom(-1)}
                onNextRoom={() => handleCycleInspectorRoom(1)}
                onOpenMiniGame={handleOpenMiniGameForStage}
                onRequestUnlockBay={(id) => {
                  geoAudio.playClick();
                  setInspectorOpen(false);
                  setPendingUnlockRoom(id);
                }}
                onBuyRigSlot={handleBuyRigSlot}
                onUpgradeRig={handleUpgradeRig}
                onUpgradeMarking={handleUpgradeMarking}
                onAddKonWorker={handleAddKonWorker}
                onSelectMine={handleSelectMine}
                onOpenRazvedka={() => {
                  setRazvedkaTargetMine(null);
                  setRazvedkaOpen(true);
                }}
                onUpgradeSaw={handleUpgradeSaw}
                onBuySawSlot={handleBuySawSlot}
                onUpgradeOven={handleUpgradeOven}
                onAddWorker={handleAddWorker}
                onUpgradeCrusher={handleUpgradeCrusher}
                onBuyCrusherSlot={handleBuyCrusherSlot}
                onUpgradePulverizer={handleUpgradePulverizer}
                onBuyPulverizerSlot={handleBuyPulverizerSlot}
                onAddMaydalashWorker={handleAddMaydalashWorker}
                onUpgradeShelf={handleUpgradeShelf}
                onBuyRackSlot={handleBuyRackSlot}
                onTriggerArbitration={() => handleRunArbitration()}
                onAddOmborWorker={handleAddOmborWorker}
                onBuyTruck={handleBuyTruck}
                onHireGeologist={handleHireGeologist}
                onUpgradeGeologist={handleUpgradeGeologist}
                onUpgradeFurnace={handleUpgradeFurnace}
                onBuyFurnaceSlot={handleBuyFurnaceSlot}
                onAddFurnaceWorker={handleAddFurnaceWorker}
                onUpgradeQaqc={handleUpgradeQaqc}
                onUpgradeAnalyzer={handleUpgradeAnalyzer}
                onBuyAnalyzerSlot={handleBuyAnalyzerSlot}
                onAddLabWorker={handleAddLabWorker}
                onHireMechanic={handleHireMechanic}
              />

              {/* Compact Majmua Overview Quick Bar (hidden while RoomInspectorDrawer or Tutorial is open) */}
              {!inspectorOpen && !tutorialActive && (
                <footer className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex justify-center px-2 pb-2.5 sm:px-4 sm:pb-3.5">
                  <div className="hud-glass pointer-events-auto grid w-full max-w-md grid-cols-4 gap-1.5 rounded-2xl p-1.5">
                    <button
                      id="majmua-boost-btn"
                      type="button"
                      onClick={handleActivateBoost}
                      className={`flex h-11 flex-col items-center justify-center rounded-xl px-1 text-center leading-tight transition ${
                        state.boostRemaining > 0
                          ? 'hud-btn-boost-active text-amber-50'
                          : 'hud-btn text-amber-100'
                      }`}
                    >
                      <span className="text-[10.5px] font-extrabold">⚡ 2× Tezlik</span>
                      <span className="font-mono-num text-[8.5px] font-bold text-amber-300">
                        {state.boostRemaining > 0 ? `${state.boostRemaining.toFixed(0)}s` : 'Bepul'}
                      </span>
                    </button>

                    <button
                      id="majmua-truck-btn"
                      type="button"
                      disabled={state.cash < truckCost}
                      onClick={handleBuyTruck}
                      className="hud-btn flex h-11 flex-col items-center justify-center rounded-xl px-1 text-center leading-tight disabled:opacity-45"
                    >
                      <span className="text-[10.5px] font-extrabold text-amber-100">
                        🚚 Yuk m. +
                      </span>
                      <span className="font-mono-num text-[8.5px] font-bold text-amber-300">
                        {formatMoney(truckCost)} ({state.truckCount})
                      </span>
                    </button>

                    <button
                      id="majmua-arbitraj-btn"
                      type="button"
                      onClick={() => {
                        if (state.arbitrationPending) {
                          handleRunArbitration();
                        } else {
                          handleSelectComplexRoom('ombor_1');
                        }
                      }}
                      className={`flex h-11 flex-col items-center justify-center rounded-xl px-1 text-center leading-tight ${
                        state.arbitrationPending
                          ? 'hud-btn-arbitration text-amber-50'
                          : 'hud-btn text-amber-100'
                      }`}
                    >
                      <span className="text-[10.5px] font-extrabold">⚖ Arbitraj</span>
                      <span className="font-mono-num text-[8.5px] font-bold text-amber-200/90">
                        {state.arbitrationPending
                          ? 'Tayyor!'
                          : `${Math.ceil(state.arbitrationCooldown)}s`}
                      </span>
                    </button>

                    <button
                      id="majmua-konlar-btn"
                      type="button"
                      onClick={() => handleSelectStage('kon')}
                      className="hud-btn flex h-11 flex-col items-center justify-center rounded-xl px-1 text-center leading-tight text-amber-100"
                    >
                      <span className="text-[10.5px] font-extrabold text-yellow-200">
                        ⛏ Konlar
                      </span>
                      <span className="font-mono-num text-[8.5px] font-bold text-amber-200/80">
                        {state.unlockedMines.length}/3 kon
                      </span>
                    </button>
                  </div>
                </footer>
              )}
            </>
          ) : !tutorialActive ? (
            <BottomBar
              activeStage="kon"
              topStrip={
                <div className="flex items-center gap-1.5">
                  <button
                    id="btn-kon-boost"
                    type="button"
                    disabled={state.boostRemaining > 0}
                    onClick={handleActivateBoost}
                    className={`flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-[10.5px] font-bold shadow-md backdrop-blur-md transition sm:px-3 sm:text-xs ${
                      state.boostRemaining > 0
                        ? 'hud-btn-boost-active text-amber-50'
                        : 'hud-glass text-amber-200 hover:border-amber-300/75'
                    }`}
                  >
                    <span>⚡ 2×</span>
                    <span className="font-mono-num text-[9.5px] text-amber-300">
                      {state.boostRemaining > 0 ? `${Math.ceil(state.boostRemaining)}s` : 'Tezlik'}
                    </span>
                  </button>

                  <button
                    id="btn-kon-razvedka"
                    type="button"
                    onClick={() => {
                      geoAudio.playClick();
                      setRazvedkaTargetMine(null);
                      setRazvedkaOpen(true);
                    }}
                    className={`flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-[10.5px] font-bold shadow-md backdrop-blur-md transition sm:px-3 sm:text-xs ${
                      state.explorationState.status === 'discovered'
                        ? 'hud-btn-arbitration text-amber-50'
                        : 'hud-glass text-sky-200 hover:border-sky-300/75'
                    }`}
                  >
                    <span>🧭 Razvedka</span>
                    {state.explorationState.status === 'surveying' && (
                      <span className="font-mono-num text-[9.5px] text-amber-300">
                        {Math.ceil(state.explorationState.remainingSeconds)}s
                      </span>
                    )}
                  </button>

                  <button
                    id="btn-open-minigame"
                    type="button"
                    onClick={() => handleOpenMiniGameForStage('kon')}
                    className="hud-glass flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-[10.5px] font-bold text-emerald-100 shadow-md backdrop-blur-md transition hover:border-emerald-300/75 sm:px-3 sm:text-xs"
                  >
                    <span>🎮 Mini-o‘yin</span>
                    {state.bonusRewardRemaining > 0 && (
                      <span className="font-mono-num text-[9.5px] text-amber-300">+25%</span>
                    )}
                  </button>
                </div>
              }
              cash={state.cash}
              sawLevel={state.upgrades.saw}
              ovenLevel={state.upgrades.oven}
              workerCount={state.upgrades.workers}
              crusherLevel={state.upgrades.crusher}
              pulverizerLevel={state.upgrades.pulverizer}
              maydalashWorkerCount={state.upgrades.maydalashWorkers}
              shelfLevel={state.shelfLevel}
              omborWorkerCount={state.upgrades.omborWorkers}
              arbitrationPending={state.arbitrationPending}
              arbitrationCooldown={state.arbitrationCooldown}
              qaqcLevel={state.qaqcLevel}
              analyzerLevel={state.analyzerLevel}
              labWorkerCount={state.upgrades.labWorkers}
              rigSlots={state.rigSlots}
              canBuyRigSlot={canBuyRigSlotNow}
              rigLevel={state.rigLevel}
              markingLevel={state.markingLevel}
              konWorkerCount={state.upgrades.konWorkers}
              truckCount={state.truckCount}
              explorationState={state.explorationState}
              boostRemaining={state.boostRemaining}
              onActivateBoost={handleActivateBoost}
              onUpgradeSaw={handleUpgradeSaw}
              onUpgradeOven={handleUpgradeOven}
              onAddWorker={handleAddWorker}
              onUpgradeCrusher={handleUpgradeCrusher}
              onUpgradePulverizer={handleUpgradePulverizer}
              onAddMaydalashWorker={handleAddMaydalashWorker}
              onUpgradeShelf={handleUpgradeShelf}
              onTriggerArbitration={() => handleRunArbitration()}
              onAddOmborWorker={handleAddOmborWorker}
              onUpgradeQaqc={handleUpgradeQaqc}
              onUpgradeAnalyzer={handleUpgradeAnalyzer}
              onAddLabWorker={handleAddLabWorker}
              onBuyRigSlot={handleBuyRigSlot}
              onUpgradeRig={handleUpgradeRig}
              onUpgradeMarking={handleUpgradeMarking}
              onAddKonWorker={handleAddKonWorker}
              onBuyTruck={handleBuyTruck}
              onOpenRazvedka={() => {
                setRazvedkaTargetMine(null);
                setRazvedkaOpen(true);
              }}
              onGoToOmbor={() => handleSelectStage('majmua')}
            />
          ) : null}

          <TutorialOverlay
            active={tutorialActive && !menuOpen}
            stepIndex={tutorialStepIndex}
            lang={state.language}
            onPrev={handleTutorialPrev}
            onNext={handleTutorialNext}
            onJumpToStep={handleTutorialJump}
            onSkip={handleFinishOrSkipTour}
            onFinish={handleFinishOrSkipTour}
          />
        </>
      )}

      {/* Locked Bay Unlock Confirmation Card */}
      <BayUnlockModal
        roomId={pendingUnlockRoom}
        state={state}
        onConfirmUnlock={handleConfirmUnlockBay}
        onOpenRazvedka={() => {
          setRazvedkaTargetMine(null);
          setRazvedkaOpen(true);
        }}
        onClose={() => setPendingUnlockRoom(null)}
      />

      {/* Modals */}
      <FinanceModal
        open={financeOpen}
        state={state}
        onClose={() => setFinanceOpen(false)}
        onTakeLoan={handleTakeLoan}
        onRepayLoan={handleRepayLoan}
        onHireMechanic={handleHireMechanic}
      />

      <ContractsDrawer
        open={contractsOpen}
        contracts={state.contracts}
        contractsCompleted={state.contractsCompleted}
        onClose={() => setContractsOpen(false)}
        onClaimContract={handleClaimContract}
      />

      <MiniGameModal
        open={miniGameOpen}
        activeStage={miniGameStageOverride ?? state.activeStage}
        onClose={() => {
          setMiniGameOpen(false);
          setMiniGameStageOverride(null);
        }}
        onWinBoost={handleMiniGameWin}
      />

      <RazvedkaModal
        open={razvedkaOpen}
        state={state}
        highlightedMine={razvedkaTargetMine}
        onClose={() => {
          setRazvedkaOpen(false);
          setRazvedkaTargetMine(null);
        }}
        onStartSurvey={handleStartSurvey}
        onSeismicPulse={handleSeismicPulse}
        onClaimLicense={handleClaimLicense}
        onResetSurvey={handleResetSurvey}
        onDirectBuyMine={handleDirectBuyMine}
      />

      <BankruptcyModal
        open={state.isBankrupt}
        shiftDay={state.shiftDay}
        totalEarned={state.totalEarned}
        analyzedCount={state.analyzedCount}
        debt={state.credit.debt}
        onRestart={handleStartNewGame}
      />

      <MenuModal
        open={menuOpen && !showTitle}
        state={state}
        lang={state.language}
        muted={state.muted}
        volume={state.audioVolume}
        onToggleMute={handleToggleMute}
        onVolume={handleVolume}
        onResume={handleCloseMenu}
        onStartTour={handleStartTour}
        onToTitle={handleMenuToTitle}
      />

      {/* Translucent Title Screen Overlay over live animated 3D scene */}
      {showTitle && (
        <TitleScreen
          hasSave={hadExistingSave}
          savedCash={hadExistingSave ? loadGameState().cash : state.cash}
          savedShiftDay={hadExistingSave ? loadGameState().shiftDay : state.shiftDay}
          lang={state.language}
          muted={state.muted}
          volume={state.audioVolume}
          quitNotice={quitNotice}
          onStart={handleContinueGame}
          onLoadLast={handleLoadLast}
          onStartNew={handleStartNewGame}
          onStartTour={handleStartTour}
          onToggleMute={handleToggleMute}
          onVolume={handleVolume}
          onLanguage={handleLanguage}
          onQuit={handleQuit}
          onDismissQuit={() => setQuitNotice(false)}
        />
      )}
    </main>
  );
}

export default App;
