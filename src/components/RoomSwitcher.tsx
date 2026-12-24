import type { StageId } from '../game/types';

interface RoomSwitcherProps {
  activeStage: StageId;
  driedQueue: number;
  onSelectStage: (stage: 'kesish' | 'maydalash') => void;
}

export function RoomSwitcher({
  activeStage,
  driedQueue,
  onSelectStage,
}: RoomSwitcherProps) {
  const isKesish = activeStage === 'kesish';
  const isMaydalash = activeStage === 'maydalash';

  return (
    <nav
      aria-label="Sexlar o‘rtasida almashish"
      className="pointer-events-none fixed inset-x-0 top-[62px] z-20 flex justify-center px-2.5 sm:top-[72px] sm:px-4"
    >
      <div className="hud-glass pointer-events-auto inline-flex items-center gap-1 rounded-full p-1">
        <button
          id="room-tab-kesish"
          type="button"
          onClick={() => onSelectStage('kesish')}
          aria-pressed={isKesish}
          className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold tracking-wide transition sm:px-4 sm:py-1.5 sm:text-xs ${
            isKesish
              ? 'border border-amber-300/80 bg-gradient-to-b from-amber-500/35 to-amber-700/45 text-amber-100 shadow-[0_0_12px_rgba(245,184,46,0.28)]'
              : 'border border-transparent text-amber-100/70 hover:bg-amber-400/10 hover:text-amber-100'
          }`}
        >
          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0 text-amber-300" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="7" />
            <circle cx="12" cy="12" r="2" />
          </svg>
          <span>Kesish</span>
        </button>

        <button
          id="room-tab-maydalash"
          type="button"
          onClick={() => onSelectStage('maydalash')}
          aria-pressed={isMaydalash}
          className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold tracking-wide transition sm:px-4 sm:py-1.5 sm:text-xs ${
            isMaydalash
              ? 'border border-teal-300/80 bg-gradient-to-b from-teal-500/35 to-teal-800/45 text-teal-50 shadow-[0_0_12px_rgba(45,212,191,0.28)]'
              : 'border border-transparent text-amber-100/70 hover:bg-amber-400/10 hover:text-amber-100'
          }`}
        >
          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0 text-teal-300" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M4 6h16l-3 7H7L4 6z" strokeLinejoin="round" />
            <path d="M9 13v5l3 2 3-2v-5" strokeLinejoin="round" />
          </svg>
          <span>Maydalash</span>
          <span
            id="dried-queue-badge"
            title="Kutayotgan quritilgan namunalar"
            className={`font-mono-num ml-0.5 inline-flex min-w-[20px] items-center justify-center rounded-full px-1.5 py-0.2 text-[10px] font-extrabold leading-4 ${
              driedQueue > 0
                ? 'border border-orange-300/75 bg-orange-500/85 text-amber-50 shadow-sm'
                : 'border border-amber-200/25 bg-black/35 text-amber-200/60'
            }`}
          >
            {driedQueue}
          </span>
        </button>
      </div>
    </nav>
  );
}
