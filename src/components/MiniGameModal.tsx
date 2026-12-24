import { useEffect, useRef, useState } from 'react';
import type { StageId } from '../game/types';

type MiniGameKind = 'timing' | 'oven' | 'crush' | 'vial';

interface MiniGameModalProps {
  open: boolean;
  activeStage: StageId;
  onClose: () => void;
  onWinBoost: () => void;
}

const VIAL_OPTIONS = [
  { id: 'standart', label: 'Standart', colorClass: 'border-amber-300 bg-amber-500/35 text-amber-100' },
  { id: 'blank', label: 'Blank', colorClass: 'border-sky-200 bg-sky-200/25 text-sky-50' },
  { id: 'dublikat', label: 'Dublikat', colorClass: 'border-blue-400 bg-blue-600/35 text-blue-100' },
] as const;

function defaultGameForStage(stage: StageId): MiniGameKind {
  if (stage === 'maydalash') return 'crush';
  if (stage === 'lab' || stage === 'ombor') return 'vial';
  if (stage === 'kesish') return 'oven';
  return 'timing';
}

export function MiniGameModal({
  open,
  activeStage,
  onClose,
  onWinBoost,
}: MiniGameModalProps) {
  const [kind, setKind] = useState<MiniGameKind>(() => defaultGameForStage(activeStage));
  const [status, setStatus] = useState<'playing' | 'won' | 'lost'>('playing');

  // 1. Timing Bar state (Kon / Kesish)
  const [cursorPos, setCursorPos] = useState(10);
  const [timingHits, setTimingHits] = useState(0);
  const dirRef = useRef(1);

  // 2. 105°C Oven Hold state
  const [temp, setTemp] = useState(86);
  const [holdingHeat, setHoldingHeat] = useState(false);
  const [ovenHoldSec, setOvenHoldSec] = useState(0);
  const [ovenTimeLeft, setOvenTimeLeft] = useState(8.0);

  // 3. Rapid Tap Maydalash state
  const [crushTaps, setCrushTaps] = useState(0);
  const [crushTimeLeft, setCrushTimeLeft] = useState(6.0);

  // 4. Lab Vial Match state
  const [vialTarget, setVialTarget] = useState<'standart' | 'blank' | 'dublikat'>('standart');
  const [vialScore, setVialScore] = useState(0);
  const [vialTimeLeft, setVialTimeLeft] = useState(7.0);

  const resetGame = (nextKind: MiniGameKind) => {
    setKind(nextKind);
    setStatus('playing');
    setCursorPos(12);
    setTimingHits(0);
    dirRef.current = 1;
    setTemp(86);
    setHoldingHeat(false);
    setOvenHoldSec(0);
    setOvenTimeLeft(8.0);
    setCrushTaps(0);
    setCrushTimeLeft(6.0);
    setVialScore(0);
    setVialTimeLeft(7.0);
    const pool = ['standart', 'blank', 'dublikat'] as const;
    setVialTarget(pool[Math.floor(Math.random() * pool.length)]);
  };

  useEffect(() => {
    if (open) {
      resetGame(defaultGameForStage(activeStage));
    }
  }, [open, activeStage]);

  // Game tick loops
  useEffect(() => {
    if (!open || status !== 'playing') return;

    if (kind === 'timing') {
      const id = window.setInterval(() => {
        setCursorPos((p) => {
          let next = p + dirRef.current * 4.4;
          if (next >= 96) {
            next = 96;
            dirRef.current = -1;
          } else if (next <= 4) {
            next = 4;
            dirRef.current = 1;
          }
          return next;
        });
      }, 32);
      return () => window.clearInterval(id);
    }

    if (kind === 'oven') {
      const id = window.setInterval(() => {
        setTemp((t) => {
          const next = holdingHeat ? t + 2.3 : t - 1.65;
          return Math.max(70, Math.min(125, next));
        });
        setOvenTimeLeft((rem) => {
          const next = Math.max(0, rem - 0.08);
          if (next <= 0) setStatus('lost');
          return next;
        });
      }, 80);
      return () => window.clearInterval(id);
    }

    if (kind === 'crush') {
      const id = window.setInterval(() => {
        setCrushTimeLeft((rem) => {
          const next = Math.max(0, rem - 0.1);
          if (next <= 0) setStatus('lost');
          return next;
        });
      }, 100);
      return () => window.clearInterval(id);
    }

    if (kind === 'vial') {
      const id = window.setInterval(() => {
        setVialTimeLeft((rem) => {
          const next = Math.max(0, rem - 0.1);
          if (next <= 0) setStatus('lost');
          return next;
        });
      }, 100);
      return () => window.clearInterval(id);
    }
    return undefined;
  }, [open, status, kind, holdingHeat]);

  // Oven target-zone accumulation
  useEffect(() => {
    if (!open || status !== 'playing' || kind !== 'oven') return;
    if (temp >= 101 && temp <= 109) {
      const id = window.setInterval(() => {
        setOvenHoldSec((s) => {
          const next = s + 0.08;
          if (next >= 2.0) {
            setStatus('won');
            onWinBoost();
          }
          return next;
        });
      }, 80);
      return () => window.clearInterval(id);
    }
    return undefined;
  }, [open, status, kind, temp >= 101 && temp <= 109, onWinBoost]);

  if (!open) return null;

  const handleTimingTap = () => {
    if (status !== 'playing') return;
    if (cursorPos >= 34 && cursorPos <= 66) {
      const next = timingHits + 1;
      setTimingHits(next);
      if (next >= 3) {
        setStatus('won');
        onWinBoost();
      }
    } else {
      setTimingHits((h) => Math.max(0, h - 1));
    }
  };

  const handleCrushTap = () => {
    if (status !== 'playing') return;
    const next = crushTaps + 1;
    setCrushTaps(next);
    if (next >= 14) {
      setStatus('won');
      onWinBoost();
    }
  };

  const handleVialPick = (picked: 'standart' | 'blank' | 'dublikat') => {
    if (status !== 'playing') return;
    if (picked === vialTarget) {
      const next = vialScore + 1;
      setVialScore(next);
      if (next >= 4) {
        setStatus('won');
        onWinBoost();
      } else {
        const pool = ['standart', 'blank', 'dublikat'] as const;
        setVialTarget(pool[Math.floor(Math.random() * pool.length)]);
      }
    } else {
      setVialScore((s) => Math.max(0, s - 1));
    }
  };

  return (
    <div
      id="minigame-modal-backdrop"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/62 px-3 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        id="minigame-modal"
        className="hud-glass w-full max-w-sm rounded-2xl p-4 text-amber-50 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between border-b border-amber-300/20 pb-2.5">
          <div>
            <h2 className="text-sm font-extrabold text-amber-100">
              Tezkor Mini-o‘yin (Ixtiyoriy)
            </h2>
            <p className="text-[10.5px] text-emerald-200/85">
              Yutuq: 2× tezlik (12s) + 25% bonus daromad (20s)
            </p>
          </div>
          <button
            id="btn-close-minigame"
            type="button"
            onClick={onClose}
            aria-label="Yopish"
            className="hud-btn flex h-7 w-7 items-center justify-center rounded-lg text-xs font-bold text-amber-200"
          >
            ✕
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="mb-3 grid grid-cols-4 gap-1 rounded-xl bg-black/35 p-1 text-[10px] font-bold">
          {(
            [
              ['timing', 'Burg‘u/Arra'],
              ['oven', '105°C Pech'],
              ['crush', 'Maydalash'],
              ['vial', 'QA/QC Lab'],
            ] as [MiniGameKind, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => resetGame(id)}
              className={`rounded-lg py-1 transition ${
                kind === id
                  ? 'border border-amber-300/75 bg-amber-500/35 text-amber-50'
                  : 'text-amber-100/65 hover:text-amber-100'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Result Banner */}
        {status === 'won' ? (
          <div className="space-y-3 rounded-xl border border-emerald-300/60 bg-emerald-950/45 p-4 text-center">
            <p className="text-sm font-extrabold text-emerald-200">
              🎉 Ajoyib natija! Bonus faollashdi!
            </p>
            <p className="text-xs text-amber-100/85">
              2× tezlik (12s) va +25% daromad bonusi (20s) ishga tushdi.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="hud-btn-arbitration w-full rounded-xl py-2 text-xs font-extrabold text-amber-50"
            >
              O‘yinga qaytish
            </button>
          </div>
        ) : status === 'lost' ? (
          <div className="space-y-3 rounded-xl border border-orange-300/45 bg-orange-950/35 p-4 text-center">
            <p className="text-sm font-bold text-orange-200">Vaqt tugadi!</p>
            <p className="text-[11px] text-amber-100/75">
              Ishchilar baribir avtomatik ishlamoqda. Xohlasangiz qayta urinib ko‘ring.
            </p>
            <button
              type="button"
              onClick={() => resetGame(kind)}
              className="hud-btn w-full rounded-xl py-2 text-xs font-bold text-amber-100"
            >
              Qayta urinish
            </button>
          </div>
        ) : kind === 'timing' ? (
          <div className="space-y-3 rounded-xl border border-amber-300/25 bg-black/30 p-3">
            <div className="flex justify-between text-xs font-bold">
              <span>Yashil zonada 3 marta bosing!</span>
              <span className="font-mono-num text-emerald-300">{timingHits}/3</span>
            </div>
            <div className="relative h-7 w-full overflow-hidden rounded-full border border-amber-300/35 bg-slate-900">
              <div
                className="absolute inset-y-0 bg-emerald-500/45"
                style={{ left: '34%', width: '32%' }}
              />
              <div
                className="absolute inset-y-0.5 w-2.5 -translate-x-1/2 rounded-full bg-amber-300 shadow-[0_0_10px_#fcd34d]"
                style={{ left: `${cursorPos}%` }}
              />
            </div>
            <button
              id="btn-minigame-hit"
              type="button"
              onClick={handleTimingTap}
              className="hud-btn-arbitration w-full rounded-xl py-2.5 text-xs font-extrabold text-amber-50"
            >
              🎯 Aniq zarba!
            </button>
          </div>
        ) : kind === 'oven' ? (
          <div className="space-y-3 rounded-xl border border-orange-300/30 bg-black/30 p-3">
            <div className="flex justify-between text-xs font-bold">
              <span>Haroratni 105°C atrofida ushlang</span>
              <span className="font-mono-num text-orange-300">{ovenTimeLeft.toFixed(1)}s</span>
            </div>
            <div className="text-center font-mono-num text-2xl font-extrabold text-amber-200">
              {Math.round(temp)}°C
            </div>
            <div className="relative h-4 w-full overflow-hidden rounded-full bg-slate-900">
              <div
                className="absolute inset-y-0 bg-emerald-500/45"
                style={{ left: '56%', width: '16%' }}
              />
              <div
                className="absolute inset-y-0 w-2 -translate-x-1/2 rounded-full bg-orange-400"
                style={{ left: `${((temp - 70) / 55) * 100}%` }}
              />
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-black/50">
              <div
                className="h-full bg-emerald-400 transition-all"
                style={{ width: `${Math.min(100, (ovenHoldSec / 2.0) * 100)}%` }}
              />
            </div>
            <button
              type="button"
              onPointerDown={() => setHoldingHeat(true)}
              onPointerUp={() => setHoldingHeat(false)}
              onPointerLeave={() => setHoldingHeat(false)}
              className="hud-btn-boost-active w-full select-none rounded-xl py-2.5 text-xs font-extrabold text-amber-50"
            >
              🔥 Bosib turing (Qizdirish)
            </button>
          </div>
        ) : kind === 'crush' ? (
          <div className="space-y-3 rounded-xl border border-teal-300/30 bg-black/30 p-3">
            <div className="flex justify-between text-xs font-bold">
              <span>0.074 mm gacha tez maydalang!</span>
              <span className="font-mono-num text-teal-300">{crushTimeLeft.toFixed(1)}s</span>
            </div>
            <div className="h-3 w-full overflow-hidden rounded-full bg-black/50">
              <div
                className="h-full bg-gradient-to-r from-amber-400 to-teal-400 transition-all"
                style={{ width: `${Math.min(100, (crushTaps / 14) * 100)}%` }}
              />
            </div>
            <p className="text-center font-mono-num text-xs font-bold text-amber-200">
              {crushTaps < 7 ? '2–3 mm shag‘al' : '0.074 mm kukun'} ({crushTaps}/14)
            </p>
            <button
              type="button"
              onClick={handleCrushTap}
              className="hud-btn-arbitration w-full rounded-xl py-3 text-sm font-extrabold text-amber-50 active:scale-95"
            >
              ⚒ Tez bosing!
            </button>
          </div>
        ) : (
          <div className="space-y-3 rounded-xl border border-sky-300/30 bg-black/30 p-3">
            <div className="flex justify-between text-xs font-bold">
              <span>Kerakli namunani tanlang ({vialScore}/4)</span>
              <span className="font-mono-num text-sky-300">{vialTimeLeft.toFixed(1)}s</span>
            </div>
            <div className="rounded-xl border border-amber-300/35 bg-black/45 py-2 text-center text-sm font-extrabold text-amber-100">
              Talab: <span className="text-emerald-300 uppercase">{vialTarget}</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {VIAL_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleVialPick(opt.id)}
                  className={`rounded-xl border py-2.5 text-xs font-extrabold transition active:scale-95 ${opt.colorClass}`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
