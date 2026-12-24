import { useCallback, useEffect, useRef, useState } from 'react';
import { BottomBar } from './components/BottomBar';
import { RazvedkaModal } from './components/RazvedkaModal';
import { RoomSwitcher } from './components/RoomSwitcher';
import { TopHud } from './components/TopHud';
import { geoAudio } from './game/audio';
import {
  ARBITRATION_COOLDOWN_SECONDS,
  BOOST_DURATION_SECONDS,
  createInitialExplorationState,
  EXPLORATION_SECTORS,
  generateAssayReport,
  getAnalyzerUpgradeCost,
  getArbitrationReward,
  getCoreBoxPayout,
  getCratePayout,
  getCrusherUpgradeCost,
  getKonWorkerUpgradeCost,
  getLabWorkerUpgradeCost,
  getMarkingUpgradeCost,
  getMaydalashWorkerUpgradeCost,
  getOmborWorkerUpgradeCost,
  getOvenUpgradeCost,
  getPouchPayout,
  getPulverizerUpgradeCost,
  getQaqcUpgradeCost,
  getRigUpgradeCost,
  getSawUpgradeCost,
  getShelfCapacity,
  getShelfUpgradeCost,
  getTruckUpgradeCost,
  getWorkerUpgradeCost,
  loadGameState,
  MAX_VISIBLE_WORKERS,
  MINE_CONFIGS,
  resolveExplorationSurvey,
  saveGameState,
} from './game/state';
import type {
  AssayReport,
  ExplorationSectorId,
  FloatingPopup,
  GameState,
  MineType,
  StageId,
} from './game/types';
import { KesishScene } from './scenes/KesishScene';
import { KonScene } from './scenes/KonScene';
import { LabScene } from './scenes/LabScene';
import { MaydalashScene } from './scenes/MaydalashScene';
import { OmborScene } from './scenes/OmborScene';
import { XaritaScene } from './scenes/XaritaScene';

export function App() {
  const [state, setState] = useState<GameState>(() => loadGameState());
  const [popups, setPopups] = useState<FloatingPopup[]>([]);
  const [lastAssay, setLastAssay] = useState<AssayReport | null>(null);
  const [arbitrationPulseNonce, setArbitrationPulseNonce] = useState(0);
  const [razvedkaOpen, setRazvedkaOpen] = useState(false);
  const popupIdRef = useRef(1);
  const assayIdRef = useRef(1);
  const stateRef = useRef(state);
  stateRef.current = state;

  // Sync mute state with Web Audio engine
  useEffect(() => {
    geoAudio.setMuted(state.muted);
  }, [state.muted]);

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
    state.rigCount,
    state.markingLevel,
    state.truckCount,
    state.pendingLogistics,
    state.activeMine,
    state.unlockedMines,
    state.richGoldBonus,
    state.explorationState,
    state.arbitrationPending,
    state.arbitrationCooldown,
    state.upgrades.saw,
    state.upgrades.oven,
    state.upgrades.workers,
    state.upgrades.crusher,
    state.upgrades.pulverizer,
    state.upgrades.maydalashWorkers,
    state.upgrades.omborWorkers,
    state.upgrades.labWorkers,
    state.upgrades.konWorkers,
    state.muted,
  ]);

  // Smooth countdown timer for 2× Tezlik boost
  useEffect(() => {
    if (state.boostRemaining <= 0) return;
    const interval = window.setInterval(() => {
      setState((prev) => {
        if (prev.boostRemaining <= 0.1) {
          return { ...prev, boostRemaining: 0 };
        }
        return { ...prev, boostRemaining: Math.max(0, prev.boostRemaining - 0.1) };
      });
    }, 100);
    return () => window.clearInterval(interval);
  }, [state.boostRemaining > 0]);

  // Exploration (`Razvedka`) countdown timer
  useEffect(() => {
    if (state.explorationState.status !== 'surveying') return;
    const interval = window.setInterval(() => {
      setState((prev) => {
        if (prev.explorationState.status !== 'surveying') return prev;
        const step = prev.boostRemaining > 0 ? 0.5 : 0.25;
        const nextRem = Math.max(0, prev.explorationState.remainingSeconds - step);
        if (nextRem <= 0) {
          const resolved = resolveExplorationSurvey(
            prev.explorationState.sectorId ?? 'shimol',
            prev.unlockedMines
          );
          if (resolved.outcome !== 'dry') {
            geoAudio.playDiscoveryFanfare();
          }
          return {
            ...prev,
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
  }, [state.explorationState.status]);

  // Arbitration audit timer
  useEffect(() => {
    if (state.arbitrationPending) return;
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
  }, [state.arbitrationPending]);

  // Lightweight background upstream flow so inactive rooms keep the 9-stage chain alive
  useEffect(() => {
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
        boostMult;
      const intervalMs = Math.max(1200, Math.round(4200 / speedFactor));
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
        boostMult;
      const intervalMs = Math.max(1300, Math.round(4000 / speedFactor));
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
          const cap = getShelfCapacity(prev.shelfLevel);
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
      // On Xarita overworld, mines & workshops steadily generate haulage volume for trucks to clear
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
    state.activeStage,
    state.rigCount,
    state.markingLevel,
    state.upgrades.saw,
    state.upgrades.oven,
    state.upgrades.workers,
    state.upgrades.crusher,
    state.upgrades.pulverizer,
    state.upgrades.maydalashWorkers,
    state.boostRemaining > 0,
  ]);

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
    setState((prev) => ({
      ...prev,
      activeStage: stage,
    }));
  }, []);

  const handleActivateBoost = useCallback(() => {
    if (stateRef.current.boostRemaining > 0) return;
    geoAudio.playBoost();
    setState((prev) => ({
      ...prev,
      boostRemaining: BOOST_DURATION_SECONDS,
    }));
  }, []);

  // --- Kon & Xarita Upgrade Handlers ---
  const handleBuyRig = useCallback(() => {
    setState((prev) => {
      const cost = getRigUpgradeCost(prev.rigCount);
      if (prev.cash < cost) return prev;
      geoAudio.playUpgrade();
      return {
        ...prev,
        cash: prev.cash - cost,
        rigCount: prev.rigCount + 1,
      };
    });
  }, []);

  const handleUpgradeMarking = useCallback(() => {
    setState((prev) => {
      const cost = getMarkingUpgradeCost(prev.markingLevel);
      if (prev.cash < cost) return prev;
      geoAudio.playUpgrade();
      return {
        ...prev,
        cash: prev.cash - cost,
        markingLevel: prev.markingLevel + 1,
      };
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
      return {
        ...prev,
        cash: prev.cash - cost,
        truckCount: prev.truckCount + 1,
      };
    });
  }, []);

  const handleSelectMine = useCallback((mine: MineType) => {
    setState((prev) => {
      if (!prev.unlockedMines.includes(mine)) return prev;
      geoAudio.playClick();
      return {
        ...prev,
        activeMine: mine,
        rockHardness: MINE_CONFIGS[mine].hardness,
      };
    });
  }, []);

  const handleUnlockMineOrOpenRazvedka = useCallback((mine: MineType) => {
    const curr = stateRef.current;
    const cfg = MINE_CONFIGS[mine];
    if (curr.cash >= cfg.directBuyCost && !curr.unlockedMines.includes(mine)) {
      geoAudio.playDiscoveryFanfare();
      setState((prev) => ({
        ...prev,
        cash: prev.cash - cfg.directBuyCost,
        unlockedMines: [...prev.unlockedMines, mine],
        activeMine: mine,
        rockHardness: cfg.hardness,
        reputation: prev.reputation + 6,
      }));
    } else {
      geoAudio.playClick();
      setRazvedkaOpen(true);
    }
  }, []);

  // --- Razvedka Exploration Handlers ---
  const handleStartSurvey = useCallback((sectorId: ExplorationSectorId) => {
    const sector = EXPLORATION_SECTORS.find((s) => s.id === sectorId);
    if (!sector) return;
    setState((prev) => {
      if (prev.cash < sector.surveyCost || prev.explorationState.status === 'surveying') return prev;
      geoAudio.playClick();
      return {
        ...prev,
        cash: prev.cash - sector.surveyCost,
        explorationState: {
          ...prev.explorationState,
          status: 'surveying',
          sectorId,
          remainingSeconds: sector.durationSeconds,
          durationSeconds: sector.durationSeconds,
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
    setState((prev) => {
      const exp = prev.explorationState;
      if (exp.status !== 'discovered' || prev.cash < exp.licenseCost) return prev;
      geoAudio.playDiscoveryFanfare();
      const nextUnlocked =
        exp.targetMine && !prev.unlockedMines.includes(exp.targetMine)
          ? [...prev.unlockedMines, exp.targetMine]
          : prev.unlockedMines;
      const nextActiveMine = exp.targetMine ?? prev.activeMine;
      const nextRichBonus =
        exp.outcome === 'rich_gold' ? Number((prev.richGoldBonus + 0.25).toFixed(2)) : prev.richGoldBonus;
      return {
        ...prev,
        cash: prev.cash - exp.licenseCost,
        unlockedMines: nextUnlocked,
        activeMine: nextActiveMine,
        richGoldBonus: nextRichBonus,
        reputation: prev.reputation + 8,
        explorationState: {
          ...createInitialExplorationState(),
          completedCount: exp.completedCount + 1,
        },
      };
    });
    setRazvedkaOpen(false);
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

  // --- Kesish Upgrade Handlers ---
  const handleUpgradeSaw = useCallback(() => {
    setState((prev) => {
      const cost = getSawUpgradeCost(prev.upgrades.saw);
      if (prev.cash < cost) return prev;
      geoAudio.playUpgrade();
      return {
        ...prev,
        cash: prev.cash - cost,
        upgrades: { ...prev.upgrades, saw: prev.upgrades.saw + 1 },
      };
    });
  }, []);

  const handleUpgradeOven = useCallback(() => {
    setState((prev) => {
      const cost = getOvenUpgradeCost(prev.upgrades.oven);
      if (prev.cash < cost) return prev;
      geoAudio.playUpgrade();
      return {
        ...prev,
        cash: prev.cash - cost,
        upgrades: { ...prev.upgrades, oven: prev.upgrades.oven + 1 },
      };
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

  // --- Maydalash Upgrade Handlers ---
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

  // --- Ombor Upgrade & Arbitration Handlers ---
  const handleUpgradeShelf = useCallback(() => {
    setState((prev) => {
      const cost = getShelfUpgradeCost(prev.shelfLevel);
      if (prev.cash < cost) return prev;
      geoAudio.playUpgrade();
      return {
        ...prev,
        cash: prev.cash - cost,
        shelfLevel: prev.shelfLevel + 1,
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
      const { payout, repGain } = getArbitrationReward(
        curr.shelfLevel,
        curr.reputation,
        curr.halfCoresStored + curr.duplicateCount
      );
      geoAudio.playArbitrationChime();
      setArbitrationPulseNonce((n) => n + 1);

      const px = screenX ?? Math.round(window.innerWidth * 0.5);
      const py = screenY ?? Math.round(window.innerHeight * 0.44);
      pushPopup(`+$${payout} · +${repGain}★`, px, py, 'arbitration');

      setState((prev) => ({
        ...prev,
        cash: prev.cash + payout,
        totalEarned: prev.totalEarned + payout,
        reputation: prev.reputation + repGain,
        arbitrationPending: false,
        arbitrationCooldown: ARBITRATION_COOLDOWN_SECONDS,
      }));
    },
    [pushPopup]
  );

  // --- Lab Upgrade Handlers ---
  const handleUpgradeQaqc = useCallback(() => {
    setState((prev) => {
      const cost = getQaqcUpgradeCost(prev.qaqcLevel);
      if (prev.cash < cost) return prev;
      geoAudio.playUpgrade();
      return {
        ...prev,
        cash: prev.cash - cost,
        qaqcLevel: prev.qaqcLevel + 1,
      };
    });
  }, []);

  const handleUpgradeAnalyzer = useCallback(() => {
    setState((prev) => {
      const cost = getAnalyzerUpgradeCost(prev.analyzerLevel);
      if (prev.cash < cost) return prev;
      geoAudio.playUpgrade();
      return {
        ...prev,
        cash: prev.cash - cost,
        analyzerLevel: prev.analyzerLevel + 1,
      };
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

  // --- Scene Production Callbacks ---
  const handleCoreBoxTagged = useCallback(
    (screenX: number, screenY: number) => {
      const curr = stateRef.current;
      const payout = getCoreBoxPayout(curr.markingLevel, curr.activeMine, curr.richGoldBonus);
      geoAudio.playCashDing();
      pushPopup(`+$${payout}`, screenX, screenY, 'cash');
      setState((prev) => ({
        ...prev,
        cash: prev.cash + payout,
        totalEarned: prev.totalEarned + payout,
        rawCoresDelivered: prev.rawCoresDelivered + 1,
        rawCoreQueue: prev.rawCoreQueue + 1,
        pendingLogistics: Math.min(30, prev.pendingLogistics + 1),
      }));
    },
    [pushPopup]
  );

  const handleDrillPulse = useCallback(() => {
    geoAudio.playDrillImpact();
  }, []);

  const handleTruckDelivery = useCallback(() => {
    setState((prev) => {
      const cleared = Math.min(prev.pendingLogistics, Math.max(1, prev.truckCount));
      if (cleared <= 0) return prev;
      return {
        ...prev,
        pendingLogistics: Math.max(0, prev.pendingLogistics - cleared),
        driedQueue: Math.min(30, prev.driedQueue + 1),
      };
    });
  }, []);

  const handleHalfCoreStored = useCallback(() => {
    setState((prev) => ({
      ...prev,
      halfCoresStored: prev.halfCoresStored + 1,
    }));
  }, []);

  const handleSawCut = useCallback(() => {
    geoAudio.playSawSplit();
  }, []);

  const handleCrateDelivered = useCallback(
    (screenX: number, screenY: number) => {
      const curr = stateRef.current;
      const payout = getCratePayout(
        curr.upgrades.oven,
        curr.upgrades.saw,
        curr.activeMine,
        curr.richGoldBonus
      );
      geoAudio.playCashDing();
      pushPopup(`+$${payout}`, screenX, screenY, 'cash');
      setState((prev) => ({
        ...prev,
        cash: prev.cash + payout,
        totalEarned: prev.totalEarned + payout,
        rawCoreQueue: Math.max(0, prev.rawCoreQueue - 1),
        driedCount: prev.driedCount + 1,
        driedQueue: prev.driedQueue + 1,
        pendingLogistics: Math.min(30, prev.pendingLogistics + 1),
      }));
    },
    [pushPopup]
  );

  const handleConsumeDried = useCallback(() => {
    setState((prev) => ({
      ...prev,
      driedQueue: Math.max(0, prev.driedQueue - 1),
    }));
  }, []);

  const handleDuplicateStored = useCallback(() => {
    setState((prev) => ({
      ...prev,
      duplicateCount: prev.duplicateCount + 1,
    }));
  }, []);

  const handleCrusherCrunch = useCallback(() => {
    geoAudio.playCrusherCrunch();
  }, []);

  const handleRiffleSplit = useCallback(() => {
    geoAudio.playSplitTick();
  }, []);

  const handlePouchDelivered = useCallback(
    (screenX: number, screenY: number) => {
      const curr = stateRef.current;
      const payout = getPouchPayout(
        curr.upgrades.pulverizer,
        curr.upgrades.crusher,
        curr.activeMine,
        curr.richGoldBonus
      );
      geoAudio.playCashDing();
      pushPopup(`+$${payout}`, screenX, screenY, 'cash');
      setState((prev) => ({
        ...prev,
        cash: prev.cash + payout,
        totalEarned: prev.totalEarned + payout,
        pulverizedCount: prev.pulverizedCount + 1,
        labQueue: prev.labQueue + 1,
      }));
    },
    [pushPopup]
  );

  const handleConsumeLabQueue = useCallback(() => {
    setState((prev) => ({
      ...prev,
      labQueue: Math.max(0, prev.labQueue - 1),
    }));
  }, []);

  const handleSpectrometerScan = useCallback(() => {
    geoAudio.playSpectrometerScan();
  }, []);

  const handleAssayCompleted = useCallback(
    (screenX: number, screenY: number) => {
      const curr = stateRef.current;
      const report = generateAssayReport(
        assayIdRef.current++,
        curr.analyzerLevel,
        curr.qaqcLevel,
        curr.activeMine,
        curr.richGoldBonus
      );
      geoAudio.playCashDing();
      setLastAssay(report);
      pushPopup(`+$${report.payout}`, screenX, screenY, 'assay');
      setState((prev) => ({
        ...prev,
        cash: prev.cash + report.payout,
        totalEarned: prev.totalEarned + report.payout,
        analyzedCount: prev.analyzedCount + 1,
        reputation: prev.reputation + 1,
      }));
    },
    [pushPopup]
  );

  const isOutdoorScene = state.activeStage === 'xarita' || state.activeStage === 'kon';

  return (
    <main
      className={`relative h-dvh w-screen overflow-hidden ${
        isOutdoorScene ? 'bg-[#7ec4ef]' : 'bg-[#3b434f]'
      }`}
    >
      {/* Active 3D Scene */}
      {state.activeStage === 'xarita' ? (
        <XaritaScene
          rigCount={state.rigCount}
          truckCount={state.truckCount}
          pendingLogistics={state.pendingLogistics}
          boostActive={state.boostRemaining > 0}
          arbitrationPending={state.arbitrationPending}
          explorationState={state.explorationState}
          onEnterRoom={handleSelectStage}
          onOpenRazvedka={() => setRazvedkaOpen(true)}
          onTruckDelivery={handleTruckDelivery}
        />
      ) : state.activeStage === 'kon' ? (
        <KonScene
          rigCount={state.rigCount}
          markingLevel={state.markingLevel}
          workerCount={state.upgrades.konWorkers}
          boostActive={state.boostRemaining > 0}
          rawCoreQueue={state.rawCoreQueue}
          cash={state.cash}
          activeMine={state.activeMine}
          unlockedMines={state.unlockedMines}
          onSelectMine={handleSelectMine}
          onUnlockMineOrOpenRazvedka={handleUnlockMineOrOpenRazvedka}
          onCoreBoxTagged={handleCoreBoxTagged}
          onDrillPulse={handleDrillPulse}
        />
      ) : state.activeStage === 'maydalash' ? (
        <MaydalashScene
          crusherLevel={state.upgrades.crusher}
          pulverizerLevel={state.upgrades.pulverizer}
          workerCount={state.upgrades.maydalashWorkers}
          boostActive={state.boostRemaining > 0}
          driedQueue={state.driedQueue}
          duplicateCount={state.duplicateCount}
          onConsumeDried={handleConsumeDried}
          onDuplicateStored={handleDuplicateStored}
          onPouchDelivered={handlePouchDelivered}
          onCrusherCrunch={handleCrusherCrunch}
          onRiffleSplit={handleRiffleSplit}
        />
      ) : state.activeStage === 'ombor' ? (
        <OmborScene
          archiveCount={state.halfCoresStored}
          duplicateCount={state.duplicateCount}
          labQueue={state.labQueue}
          shelfLevel={state.shelfLevel}
          workerCount={state.upgrades.omborWorkers}
          boostActive={state.boostRemaining > 0}
          arbitrationPending={state.arbitrationPending}
          arbitrationPulseNonce={arbitrationPulseNonce}
          onRunArbitration={handleRunArbitration}
        />
      ) : state.activeStage === 'lab' ? (
        <LabScene
          qaqcLevel={state.qaqcLevel}
          analyzerLevel={state.analyzerLevel}
          workerCount={state.upgrades.labWorkers}
          boostActive={state.boostRemaining > 0}
          labQueue={state.labQueue}
          onConsumeLabQueue={handleConsumeLabQueue}
          onAssayCompleted={handleAssayCompleted}
          onSpectrometerScan={handleSpectrometerScan}
        />
      ) : (
        <KesishScene
          sawLevel={state.upgrades.saw}
          ovenLevel={state.upgrades.oven}
          workerCount={state.upgrades.workers}
          boostActive={state.boostRemaining > 0}
          halfCoresStored={state.halfCoresStored}
          onHalfCoreStored={handleHalfCoreStored}
          onCrateDelivered={handleCrateDelivered}
          onSawCut={handleSawCut}
        />
      )}

      {/* Floating Cash / Arbitraj / Assay Popups */}
      <div className="pointer-events-none fixed inset-0 z-30 overflow-hidden">
        {popups.map((popup) => (
          <div
            key={popup.id}
            className={`floating-cash font-mono-num fixed whitespace-nowrap rounded-full px-2.5 py-0.5 text-sm font-extrabold shadow-lg backdrop-blur-sm ${
              popup.accent === 'arbitration'
                ? 'border border-amber-200 bg-amber-600/90 text-amber-50'
                : popup.accent === 'assay'
                  ? 'border border-emerald-300/75 bg-[#0c2420]/90 text-emerald-300'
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

      {/* Slim Top HUD */}
      <TopHud
        activeStage={state.activeStage}
        cash={state.cash}
        rawCoreQueue={state.rawCoreQueue}
        halfCoresStored={state.halfCoresStored}
        driedCount={state.driedCount}
        duplicateCount={state.duplicateCount}
        pulverizedCount={state.pulverizedCount}
        analyzedCount={state.analyzedCount}
        reputation={state.reputation}
        rigCount={state.rigCount}
        truckCount={state.truckCount}
        pendingLogistics={state.pendingLogistics}
        activeMine={state.activeMine}
        muted={state.muted}
        onToggleMute={handleToggleMute}
      />

      {/* Slim 6-Tab Room Switcher Bar */}
      <RoomSwitcher
        activeStage={state.activeStage}
        rawCoreQueue={state.rawCoreQueue}
        driedQueue={state.driedQueue}
        labQueue={state.labQueue}
        arbitrationPending={state.arbitrationPending}
        explorationReady={state.explorationState.status === 'discovered'}
        onSelectStage={handleSelectStage}
      />

      {/* Subtle Active Boost Indicator (offset cleanly below Kon mine pill when in Kon) */}
      {state.boostRemaining > 0 && (
        <div
          className={`pointer-events-none fixed inset-x-0 z-20 flex justify-center ${
            state.activeStage === 'kon' ? 'top-[142px] sm:top-[158px]' : 'top-[104px] sm:top-[116px]'
          }`}
        >
          <div className="hud-btn-boost-active font-mono-num rounded-full px-3 py-0.5 text-[11px] font-bold tracking-wide text-amber-50">
            2× TEZLIK · {state.boostRemaining.toFixed(1)}s
          </div>
        </div>
      )}

      {/* Lab Verified Assay Ticker Pill */}
      {state.activeStage === 'lab' && lastAssay && (
        <div className="pointer-events-none fixed inset-x-0 bottom-[82px] z-20 flex justify-center px-3 sm:bottom-[92px]">
          <div
            id="lab-assay-readout"
            className="hud-glass font-mono-num flex items-center gap-2 rounded-full px-3 py-1 text-[10px] font-bold tracking-tight text-emerald-100 sm:text-[11px]"
          >
            <span className="text-amber-300">Au {lastAssay.auGpt} g/t</span>
            <span className="text-amber-100/35">·</span>
            <span className="text-orange-300">Cu {lastAssay.cuPct}%</span>
            <span className="text-amber-100/35">·</span>
            <span className="text-sky-300">Fe {lastAssay.fePct}%</span>
            <span className="text-amber-100/35">·</span>
            <span className="text-emerald-300">{lastAssay.accuracyPct}%</span>
          </div>
        </div>
      )}

      {/* Context-Aware Bottom Action Bar */}
      <BottomBar
        activeStage={state.activeStage}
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
        rigCount={state.rigCount}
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
        onBuyRig={handleBuyRig}
        onUpgradeMarking={handleUpgradeMarking}
        onAddKonWorker={handleAddKonWorker}
        onBuyTruck={handleBuyTruck}
        onOpenRazvedka={() => setRazvedkaOpen(true)}
        onGoToOmbor={() => handleSelectStage('ombor')}
      />

      {/* Interactive Geological Razvedka Modal */}
      <RazvedkaModal
        open={razvedkaOpen}
        cash={state.cash}
        unlockedMines={state.unlockedMines}
        richGoldBonus={state.richGoldBonus}
        exploration={state.explorationState}
        onClose={() => setRazvedkaOpen(false)}
        onStartSurvey={handleStartSurvey}
        onSeismicPulse={handleSeismicPulse}
        onClaimLicense={handleClaimLicense}
        onResetSurvey={handleResetSurvey}
      />
    </main>
  );
}

export default App;
