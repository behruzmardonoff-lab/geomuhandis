import { useCallback, useEffect, useRef, useState } from 'react';
import { BottomBar } from './components/BottomBar';
import { RoomSwitcher } from './components/RoomSwitcher';
import { TopHud } from './components/TopHud';
import { geoAudio } from './game/audio';
import {
  BOOST_DURATION_SECONDS,
  getCratePayout,
  getCrusherUpgradeCost,
  getMaydalashWorkerUpgradeCost,
  getOvenUpgradeCost,
  getPouchPayout,
  getPulverizerUpgradeCost,
  getSawUpgradeCost,
  getWorkerUpgradeCost,
  loadGameState,
  MAX_VISIBLE_WORKERS,
  saveGameState,
} from './game/state';
import type { FloatingPopup, GameState } from './game/types';
import { KesishScene } from './scenes/KesishScene';
import { MaydalashScene } from './scenes/MaydalashScene';

export function App() {
  const [state, setState] = useState<GameState>(() => loadGameState());
  const [popups, setPopups] = useState<FloatingPopup[]>([]);
  const popupIdRef = useRef(1);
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
    state.upgrades.saw,
    state.upgrades.oven,
    state.upgrades.workers,
    state.upgrades.crusher,
    state.upgrades.pulverizer,
    state.upgrades.maydalashWorkers,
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

  // Lightweight background Kesish production while viewing Maydalash so driedQueue keeps flowing
  useEffect(() => {
    if (state.activeStage !== 'maydalash') return;
    const speedFactor =
      (1 + (state.upgrades.saw - 1) * 0.18 + (state.upgrades.oven - 1) * 0.18 + (state.upgrades.workers - 2) * 0.14) *
      (state.boostRemaining > 0 ? 2 : 1);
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
  }, [
    state.activeStage,
    state.upgrades.saw,
    state.upgrades.oven,
    state.upgrades.workers,
    state.boostRemaining > 0,
  ]);

  const pushPopup = useCallback(
    (text: string, screenX: number, screenY: number, accent: FloatingPopup['accent'] = 'cash') => {
      const id = popupIdRef.current++;
      setPopups((prev) => [...prev.slice(-10), { id, text, screenX, screenY, accent }]);
      window.setTimeout(() => {
        setPopups((prev) => prev.filter((p) => p.id !== id));
      }, 1300);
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

  const handleSelectStage = useCallback((stage: 'kesish' | 'maydalash') => {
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
        upgrades: {
          ...prev.upgrades,
          saw: prev.upgrades.saw + 1,
        },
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
        upgrades: {
          ...prev.upgrades,
          oven: prev.upgrades.oven + 1,
        },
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
        upgrades: {
          ...prev.upgrades,
          workers: prev.upgrades.workers + 1,
        },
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
        upgrades: {
          ...prev.upgrades,
          crusher: prev.upgrades.crusher + 1,
        },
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
        upgrades: {
          ...prev.upgrades,
          pulverizer: prev.upgrades.pulverizer + 1,
        },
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
        upgrades: {
          ...prev.upgrades,
          maydalashWorkers: prev.upgrades.maydalashWorkers + 1,
        },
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

      {/* Floating +$45 / +$65 Cash Popups */}
      <div className="pointer-events-none fixed inset-0 z-30 overflow-hidden">
        {popups.map((popup) => (
          <div
            key={popup.id}
            className="floating-cash font-mono-num fixed rounded-full border border-amber-300/60 bg-[#1a140d]/85 px-2.5 py-0.5 text-sm font-extrabold text-amber-300 shadow-lg backdrop-blur-sm"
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
        muted={state.muted}
        onToggleMute={handleToggleMute}
      />

      {/* Slim Room Switcher Bar */}
      <RoomSwitcher
        activeStage={state.activeStage}
        driedQueue={state.driedQueue}
        onSelectStage={handleSelectStage}
      />

      {/* Subtle Active Boost Indicator */}
      {state.boostRemaining > 0 && (
        <div className="pointer-events-none fixed inset-x-0 top-[108px] z-20 flex justify-center sm:top-[120px]">
          <div className="hud-btn-boost-active font-mono-num rounded-full px-3 py-0.5 text-[11px] font-bold tracking-wide text-amber-50">
            2× TEZLIK · {state.boostRemaining.toFixed(1)}s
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
        boostRemaining={state.boostRemaining}
        onActivateBoost={handleActivateBoost}
        onUpgradeSaw={handleUpgradeSaw}
        onUpgradeOven={handleUpgradeOven}
        onAddWorker={handleAddWorker}
        onUpgradeCrusher={handleUpgradeCrusher}
        onUpgradePulverizer={handleUpgradePulverizer}
        onAddMaydalashWorker={handleAddMaydalashWorker}
      />
    </main>
  );
}

export default App;
