import type { StageId } from '../game/types';

interface RoomSwitcherProps {
  activeStage: StageId;
  rawCoreQueue: number;
  driedQueue: number;
  labQueue: number;
  arbitrationPending: boolean;
  explorationReady: boolean;
  onSelectStage: (stage: StageId) => void;
}

export function RoomSwitcher({
  activeStage,
  rawCoreQueue,
  driedQueue,
  labQueue,
  arbitrationPending,
  explorationReady,
  onSelectStage,
}: RoomSwitcherProps) {
  return (
    <nav
      aria-label="Sexlar o‘rtasida almashish"
      className="pointer-events-none fixed inset-x-0 top-[60px] z-20 flex justify-center px-1.5 sm:top-[70px] sm:px-4"
    >
      <div className="hud-glass pointer-events-auto inline-flex max-w-full items-center gap-0.5 overflow-x-auto rounded-full p-1 sm:gap-1">
        {/* Majmua (Unified Cutaway View) */}
        <button
          id="room-tab-majmua"
          type="button"
          onClick={() => onSelectStage('majmua')}
          aria-pressed={activeStage === 'majmua'}
          className={`flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2 py-1 text-[10px] font-extrabold tracking-tight transition sm:px-3 sm:py-1.5 sm:text-xs ${
            activeStage === 'majmua'
              ? 'border border-amber-300 bg-gradient-to-b from-amber-500/45 to-amber-800/55 text-amber-50 shadow-[0_0_12px_rgba(245,184,46,0.35)]'
              : 'border border-amber-300/40 bg-amber-500/15 text-amber-200 hover:bg-amber-400/25'
          }`}
        >
          <span>← Majmua</span>
        </button>

        {/* Xarita */}
        <button
          id="room-tab-xarita"
          type="button"
          onClick={() => onSelectStage('xarita')}
          aria-pressed={activeStage === 'xarita'}
          className={`flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2 py-1 text-[10px] font-bold tracking-tight transition sm:px-3 sm:py-1.5 sm:text-xs ${
            activeStage === 'xarita'
              ? 'border border-amber-300/85 bg-gradient-to-b from-amber-500/40 to-yellow-800/50 text-amber-50 shadow-[0_0_12px_rgba(245,184,46,0.3)]'
              : 'border border-transparent text-amber-100/72 hover:bg-amber-400/10 hover:text-amber-100'
          }`}
        >
          <svg viewBox="0 0 24 24" className="hidden h-3.5 w-3.5 shrink-0 text-amber-300 sm:inline-block" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2V6z" strokeLinejoin="round" />
            <path d="M9 4v14M15 6v14" />
          </svg>
          <span>Xarita</span>
          {explorationReady && (
            <span
              id="xarita-exploration-dot"
              title="Razvedka natijasi tayyor"
              className="inline-flex h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-emerald-300 shadow-[0_0_6px_rgba(52,211,153,0.95)]"
            />
          )}
        </button>

        {/* Kon */}
        <button
          id="room-tab-kon"
          type="button"
          onClick={() => onSelectStage('kon')}
          aria-pressed={activeStage === 'kon'}
          className={`flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2 py-1 text-[10px] font-bold tracking-tight transition sm:px-3 sm:py-1.5 sm:text-xs ${
            activeStage === 'kon'
              ? 'border border-yellow-300/85 bg-gradient-to-b from-yellow-500/35 to-amber-800/45 text-yellow-50 shadow-[0_0_12px_rgba(250,204,21,0.28)]'
              : 'border border-transparent text-amber-100/72 hover:bg-amber-400/10 hover:text-amber-100'
          }`}
        >
          <svg viewBox="0 0 24 24" className="hidden h-3.5 w-3.5 shrink-0 text-yellow-300 sm:inline-block" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M4 19l6-12 4 7 2-3 4 8H4z" strokeLinejoin="round" />
          </svg>
          <span>Kon</span>
          {rawCoreQueue > 0 && (
            <span
              id="raw-queue-badge"
              title="Qazib olingan xom kernlar"
              className="font-mono-num hidden min-w-[16px] items-center justify-center rounded-full border border-yellow-300/60 bg-yellow-600/80 px-1 text-[9px] font-extrabold leading-3.5 text-amber-50 sm:inline-flex"
            >
              {rawCoreQueue}
            </span>
          )}
        </button>

        {/* Kesish */}
        <button
          id="room-tab-kesish"
          type="button"
          onClick={() => onSelectStage('kesish')}
          aria-pressed={activeStage === 'kesish'}
          className={`flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2 py-1 text-[10px] font-bold tracking-tight transition sm:px-3 sm:py-1.5 sm:text-xs ${
            activeStage === 'kesish'
              ? 'border border-amber-300/80 bg-gradient-to-b from-amber-500/35 to-amber-700/45 text-amber-100 shadow-[0_0_12px_rgba(245,184,46,0.28)]'
              : 'border border-transparent text-amber-100/72 hover:bg-amber-400/10 hover:text-amber-100'
          }`}
        >
          <svg viewBox="0 0 24 24" className="hidden h-3.5 w-3.5 shrink-0 text-amber-300 sm:inline-block" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="7" />
            <circle cx="12" cy="12" r="2" />
          </svg>
          <span>Kesish</span>
        </button>

        {/* Ombor */}
        <button
          id="room-tab-ombor"
          type="button"
          onClick={() => onSelectStage('ombor')}
          aria-pressed={activeStage === 'ombor'}
          className={`flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2 py-1 text-[10px] font-bold tracking-tight transition sm:px-3 sm:py-1.5 sm:text-xs ${
            activeStage === 'ombor'
              ? 'border border-sky-300/80 bg-gradient-to-b from-sky-500/35 to-blue-800/45 text-sky-50 shadow-[0_0_12px_rgba(56,189,248,0.28)]'
              : 'border border-transparent text-amber-100/72 hover:bg-amber-400/10 hover:text-amber-100'
          }`}
        >
          <svg viewBox="0 0 24 24" className="hidden h-3.5 w-3.5 shrink-0 text-sky-300 sm:inline-block" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M3 9l9-5 9 5v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9z" strokeLinejoin="round" />
            <path d="M9 20v-7h6v7" strokeLinejoin="round" />
          </svg>
          <span>Ombor</span>
          {arbitrationPending && (
            <span
              id="ombor-arbitration-dot"
              title="Arbitraj tekshiruvi tayyor"
              className="inline-flex h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-amber-300 shadow-[0_0_8px_rgba(252,211,77,0.95)]"
            />
          )}
        </button>

        {/* Maydalash */}
        <button
          id="room-tab-maydalash"
          type="button"
          onClick={() => onSelectStage('maydalash')}
          aria-pressed={activeStage === 'maydalash'}
          className={`flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2 py-1 text-[10px] font-bold tracking-tight transition sm:px-3 sm:py-1.5 sm:text-xs ${
            activeStage === 'maydalash'
              ? 'border border-teal-300/80 bg-gradient-to-b from-teal-500/35 to-teal-800/45 text-teal-50 shadow-[0_0_12px_rgba(45,212,191,0.28)]'
              : 'border border-transparent text-amber-100/72 hover:bg-amber-400/10 hover:text-amber-100'
          }`}
        >
          <svg viewBox="0 0 24 24" className="hidden h-3.5 w-3.5 shrink-0 text-teal-300 sm:inline-block" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M4 6h16l-3 7H7L4 6z" strokeLinejoin="round" />
            <path d="M9 13v5l3 2 3-2v-5" strokeLinejoin="round" />
          </svg>
          <span>Maydalash</span>
          <span
            id="dried-queue-badge"
            title="Kutayotgan quritilgan namunalar"
            className={`font-mono-num inline-flex min-w-[16px] items-center justify-center rounded-full px-1 text-[9px] font-extrabold leading-3.5 sm:min-w-[18px] sm:text-[9.5px] sm:leading-4 ${
              driedQueue > 0
                ? 'border border-orange-300/75 bg-orange-500/85 text-amber-50'
                : 'border border-amber-200/25 bg-black/35 text-amber-200/60'
            }`}
          >
            {driedQueue}
          </span>
        </button>

        {/* Lab */}
        <button
          id="room-tab-lab"
          type="button"
          onClick={() => onSelectStage('lab')}
          aria-pressed={activeStage === 'lab'}
          className={`flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2 py-1 text-[10px] font-bold tracking-tight transition sm:px-3 sm:py-1.5 sm:text-xs ${
            activeStage === 'lab'
              ? 'border border-emerald-300/80 bg-gradient-to-b from-emerald-500/35 to-teal-800/45 text-emerald-50 shadow-[0_0_12px_rgba(52,211,153,0.3)]'
              : 'border border-transparent text-amber-100/72 hover:bg-amber-400/10 hover:text-amber-100'
          }`}
        >
          <svg viewBox="0 0 24 24" className="hidden h-3.5 w-3.5 shrink-0 text-emerald-300 sm:inline-block" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.7 3h10.6A2 2 0 0 0 19 18l-5-9V3" strokeLinejoin="round" />
          </svg>
          <span>Lab</span>
          <span
            id="lab-queue-badge"
            title="Tahlilga tayyor 0.074 mm kukunlar"
            className={`font-mono-num inline-flex min-w-[16px] items-center justify-center rounded-full px-1 text-[9px] font-extrabold leading-3.5 sm:min-w-[18px] sm:text-[9.5px] sm:leading-4 ${
              labQueue > 0
                ? 'border border-teal-200/80 bg-teal-500/85 text-white'
                : 'border border-amber-200/25 bg-black/35 text-amber-200/60'
            }`}
          >
            {labQueue}
          </span>
        </button>
      </div>
    </nav>
  );
}
