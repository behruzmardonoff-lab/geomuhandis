import { useCallback, useEffect, useRef, useState } from 'react';
import { BottomBar } from './components/BottomBar';
import { TopHud } from './components/TopHud';
import { geoAudio } from './game/audio';
import {
  BOOST_DURATION_SECONDS,
  getCratePayout,
  getOvenUpgradeCost,
  getSawUpgradeCost,
  getWorkerUpgradeCost,
  loadGameState,
  MAX_VISIBLE_WORKERS,
  saveGameState,
} from './game/state';
import type { FloatingPopup, GameState } from './game/types';
import { KesishScene } from './scenes/KesishScene';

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
    state.cash,
    state.totalEarned,
    state.halfCoresStored,
    state.driedCount,
    state.upgrades.saw,
    state.upgrades.oven,
    state.upgrades.workers,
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

  const handleActivateBoost = useCallback(() => {
    if (stateRef.current.boostRemaining > 0) return;
    geoAudio.playBoost();
    setState((prev) => ({
      ...prev,
      boostRemaining: BOOST_DURATION_SECONDS,
    }));
  }, []);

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
      }));
    },
    [pushPopup]
  );

  return (
    <main className="relative h-dvh w-screen overflow-hidden bg-[#3b434f]">
      {/* 3D Low-Poly Isometric Cutaway Workshop */}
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

      {/* Floating +$45 Cash Popups */}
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
        cash={state.cash}
        halfCoresStored={state.halfCoresStored}
        driedCount={state.driedCount}
        muted={state.muted}
        onToggleMute={handleToggleMute}
      />

      {/* Subtle Active Boost Indicator */}
      {state.boostRemaining > 0 && (
        <div className="pointer-events-none fixed inset-x-0 top-16 z-20 flex justify-center sm:top-[72px]">
          <div className="hud-btn-boost-active font-mono-num rounded-full px-3 py-0.5 text-[11px] font-bold tracking-wide text-amber-50">
            2× TEZLIK · {state.boostRemaining.toFixed(1)}s
          </div>
        </div>
      )}

      {/* Slim Bottom Action Bar */}
      <BottomBar
        cash={state.cash}
        sawLevel={state.upgrades.saw}
        ovenLevel={state.upgrades.oven}
        workerCount={state.upgrades.workers}
        boostRemaining={state.boostRemaining}
        onActivateBoost={handleActivateBoost}
        onUpgradeSaw={handleUpgradeSaw}
        onUpgradeOven={handleUpgradeOven}
        onAddWorker={handleAddWorker}
      />
    </main>
  );
}

export default App;
