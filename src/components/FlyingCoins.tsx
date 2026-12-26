import { useEffect, useRef } from 'react';
import { geoAudio } from '../game/audio';

interface FlyingCoinsProps {
  cash: number;
  /** Increments when a contract is completed/claimed. */
  contractsCompleted: number;
}

const MIN_GAP_MS = 380;

/**
 * Lightweight cash burst: whenever cash increases, 3–6 glowing golden coins
 * fly (Web Animations API, no re-render) into the `$` counter in TopHud,
 * which then scale-pops.
 */
export function FlyingCoins({ cash, contractsCompleted }: FlyingCoinsProps) {
  const prevCash = useRef(cash);
  const prevContracts = useRef(contractsCompleted);
  const lastBurst = useRef(0);
  const live = useRef(0);

  useEffect(() => {
    const gain = cash - prevCash.current;
    prevCash.current = cash;
    if (gain <= 0.5) return;
    const nowMs = performance.now();
    const big = gain >= 150;
    if (!big && nowMs - lastBurst.current < MIN_GAP_MS) return;
    if (live.current > 14) return;
    lastBurst.current = nowMs;

    const target = document.getElementById('hud-cash-value');
    if (!target) return;
    const tr = target.getBoundingClientRect();
    const tx = tr.right + 14; // land just right of the digits so they stay readable
    const ty = tr.top + tr.height / 2;

    const count = gain >= 400 ? 6 : gain >= 120 ? 5 : gain >= 40 ? 4 : 3;
    const sx = window.innerWidth / 2;
    const sy = window.innerHeight * 0.55;

    for (let i = 0; i < count; i++) {
      const el = document.createElement('div');
      el.className = 'fly-coin';
      document.body.appendChild(el);
      live.current++;
      const ox = sx + (Math.random() - 0.5) * 90;
      const oy = sy + (Math.random() - 0.5) * 50;
      const midX = ox + (tx - ox) * 0.35 + (Math.random() - 0.5) * 80;
      const midY = oy - 50 - Math.random() * 40;
      const delay = i * 55;
      const anim = el.animate(
        [
          { transform: `translate(${ox}px, ${oy}px) scale(0.4)`, opacity: 0 },
          { transform: `translate(${midX}px, ${midY}px) scale(1.15)`, opacity: 1, offset: 0.35 },
          { transform: `translate(${tx}px, ${ty}px) scale(0.3)`, opacity: 0 },
        ],
        { duration: 720, delay, easing: 'cubic-bezier(0.45, 0.05, 0.4, 1)', fill: 'both' }
      );
      anim.onfinish = () => {
        el.remove();
        live.current--;
        const cashEl = document.getElementById('hud-cash-value');
        if (cashEl) {
          cashEl.classList.remove('cash-pop');
          void cashEl.offsetWidth;
          cashEl.classList.add('cash-pop');
        }
        if (i === count - 1) geoAudio.playCoinChime();
      };
      anim.oncancel = () => {
        el.remove();
        live.current = Math.max(0, live.current - 1);
      };
    }
  }, [cash]);

  useEffect(() => {
    if (contractsCompleted > prevContracts.current) geoAudio.playContractComplete();
    prevContracts.current = contractsCompleted;
  }, [contractsCompleted]);

  return null;
}
