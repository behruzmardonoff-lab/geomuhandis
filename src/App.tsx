import { useCallback, useEffect, useRef, useState } from 'react';
import { BottomBar } from './components/BottomBar';
import { type PlayableRoomId, RoomSwitcher } from './components/RoomSwitcher';
import { TopHud } from './components/TopHud';
import { geoAudio } from './game/audio';
import {
  ARBITRATION_COOLDOWN_SECONDS,
  BOOST_DURATION_SECONDS,
  generateAssayReport,
  getAnalyzerUpgradeCost,
  getArbitrationReward,
  getCratePayout,
  getCrusherUpgradeCost,
  getLabWorkerUpgradeCost,
  getMaydalashWorkerUpgradeCost,
  getOmborWorkerUpgradeCost,
  getOvenUpgradeCost,
  getPouchPayout,
  getPulverizerUpgradeCost,
  getQaqcUpgradeCost,
  getSawUpgradeCost,
  getShelfCapacity,
  getShelfUpgradeCost,
  getWorkerUpgradeCost,
  loadGameState,
  MAX_VISIBLE_WORKERS,
  saveGameState,
} from './game/state';
import type { AssayReport, FloatingPopup, GameState } from './game/types';
import { KesishScene } from './scenes/KesishScene';
import { LabScene } from './scenes/LabScene';
import { MaydalashScene } from './scenes/MaydalashScene';
import { OmborScene } from './scenes/OmborScene';

export function App() {
  const [state, setState] = useState<GameState>(() => loadGameState());
  const [popups, setPopups] = useState<FloatingPopup[]>([]);
  const [lastAssay, setLastAssay] = useState<AssayReport | null>(null);
  const [arbitrationPulseNonce, setArbitrationPulseNonce] = useState(0);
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

  // Arbitration audit timer: counts down when not pending, then activates amber alert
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

  // Lightweight background upstream production so inactive rooms keep queues flowing smoothly
  useEffect(() => {
    const boostMult = state.boostRemaining > 0 ? 2 : 1;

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

    return undefined;
  }, [
    state.activeStage,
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

  const handleSelectStage = useCallback((stage: PlayableRoomId) => {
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

  // --- Kesish Scene Callbacks ---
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
      const payout = getCratePayout(curr.upgrades.oven, curr.upgrades.saw);
      geoAudio.playCashDing();
      pushPopup(`+$${payout}`, screenX, screenY, 'cash');
      setState((prev) => ({
        ...prev,
        cash: prev.cash + payout,
        totalEarned: prev.totalEarned + payout,
        driedCount: prev.driedCount + 1,
        driedQueue: prev.driedQueue + 1,
      }));
    },
    [pushPopup]
  );

  // --- Maydalash Scene Callbacks ---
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
      const payout = getPouchPayout(curr.upgrades.pulverizer, curr.upgrades.crusher);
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

  // --- Lab Scene Callbacks ---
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
        curr.qaqcLevel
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

  return (
    <main className="relative h-dvh w-screen overflow-hidden bg-[#3b434f]">
      {/* Active 3D Low-Poly Isometric Cutaway Workshop */}
      {state.activeStage === 'maydalash' ? (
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

      {/* Floating +$45 / +$65 / +$120 / Arbitraj Popups */}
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
        halfCoresStored={state.halfCoresStored}
        driedCount={state.driedCount}
        duplicateCount={state.duplicateCount}
        pulverizedCount={state.pulverizedCount}
        analyzedCount={state.analyzedCount}
        reputation={state.reputation}
        muted={state.muted}
        onToggleMute={handleToggleMute}
      />

      {/* Slim 4-Room Switcher Bar */}
      <RoomSwitcher
        activeStage={state.activeStage}
        driedQueue={state.driedQueue}
        labQueue={state.labQueue}
        arbitrationPending={state.arbitrationPending}
        onSelectStage={handleSelectStage}
      />

      {/* Subtle Active Boost Indicator */}
      {state.boostRemaining > 0 && (
        <div className="pointer-events-none fixed inset-x-0 top-[104px] z-20 flex justify-center sm:top-[116px]">
          <div className="hud-btn-boost-active font-mono-num rounded-full px-3 py-0.5 text-[11px] font-bold tracking-wide text-amber-50">
            2× TEZLIK · {state.boostRemaining.toFixed(1)}s
          </div>
        </div>
      )}

      {/* Lab Verified Assay Ticker Pill (positioned cleanly above BottomBar with zero overlap) */}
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
      />
    </main>
  );
}

export default App;
