import type { TutorialHighlightTarget } from '../game/tutorialSteps';
import type { ExplorationState } from '../game/types';

interface BottomBarProps {
  isKonView: boolean;
  boostRemaining: number;
  claimableContracts: number;
  creditAtRisk: boolean;
  cashNegative: boolean;
  arbitrationPending: boolean;
  arbitrationCooldown: number;
  explorationState: ExplorationState;
  hasAffordableBuild: boolean;
  businessOpen: boolean;
  tutorialHighlight?: TutorialHighlightTarget;
  onSelectKonlar: () => void;
  onSelectMajmua: () => void;
  onActivateBoost: () => void;
  onToggleBusiness: () => void;
  onCloseBusiness: () => void;
  onOpenContracts: () => void;
  onOpenFinance: () => void;
  onOpenRazvedka: () => void;
  onTriggerArbitration: () => void;
  onOpenBuild: () => void;
}

export function BottomBar({
  isKonView,
  boostRemaining,
  claimableContracts,
  creditAtRisk,
  cashNegative,
  arbitrationPending,
  arbitrationCooldown,
  explorationState,
  hasAffordableBuild,
  businessOpen,
  tutorialHighlight = 'none',
  onSelectKonlar,
  onSelectMajmua,
  onActivateBoost,
  onToggleBusiness,
  onCloseBusiness,
  onOpenContracts,
  onOpenFinance,
  onOpenRazvedka,
  onTriggerArbitration,
  onOpenBuild,
}: BottomBarProps) {
  const boostActive = boostRemaining > 0;
  const discoveryReady = explorationState.status === 'discovered';
  const hasGreenBusinessAlert = claimableContracts > 0 || discoveryReady;
  const hasAmberBusinessAlert = arbitrationPending || creditAtRisk || cashNegative;

  const razvedkaSub =
    explorationState.status === 'surveying'
      ? `${Math.ceil(explorationState.remainingSeconds)}s`
      : discoveryReady
        ? 'Topildi!'
        : 'Qidiruv';

  const arbitrajSub = arbitrationPending
    ? 'Tayyor!'
    : `${Math.ceil(arbitrationCooldown)}s`;

  return (
    <footer className="pointer-events-none fixed inset-x-0 bottom-0 z-25 flex flex-col items-center px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:px-3">
      {/* Compact Biznes Toggle Sheet (Shartnoma · Moliya · Razvedka · Arbitraj) */}
      {businessOpen && (
        <div
          id="business-quick-sheet"
          className="hud-glass pointer-events-auto mb-2 w-full max-w-md rounded-2xl border border-amber-300/55 p-2 shadow-[0_12px_32px_rgba(0,0,0,0.55)]"
        >
          <div className="mb-1.5 flex items-center justify-between px-1">
            <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-amber-200/90">
              Biznes boshqaruvi
            </span>
            <button
              type="button"
              onClick={onCloseBusiness}
              aria-label="Yopish"
              className="flex h-6 w-6 items-center justify-center rounded-lg text-xs font-bold text-amber-200/75 hover:bg-amber-400/15 hover:text-amber-100"
            >
              ✕
            </button>
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            {/* Shartnoma */}
            <button
              id="btn-open-contracts"
              type="button"
              onClick={() => {
                onCloseBusiness();
                onOpenContracts();
              }}
              className={`relative flex min-h-[54px] flex-col items-center justify-center rounded-xl px-1 py-1.5 text-center transition ${
                claimableContracts > 0
                  ? 'hud-btn-arbitration text-amber-50'
                  : 'hud-btn text-amber-100'
              }`}
            >
              {claimableContracts > 0 && (
                <span className="font-mono-num absolute right-1 top-1 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-emerald-500 px-1 text-[9px] font-extrabold text-white shadow">
                  {claimableContracts}
                </span>
              )}
              <svg viewBox="0 0 24 24" className="h-4 w-4 text-amber-300" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M7 4h10a2 2 0 0 1 2 2v12l-4-2-4 2-4-2-4 2V6a2 2 0 0 1 2-2z" strokeLinejoin="round" />
                <path d="M9 9h6M9 13h4" strokeLinecap="round" />
              </svg>
              <span className="mt-1 text-[10px] font-extrabold leading-none">Shartnoma</span>
            </button>

            {/* Moliya */}
            <button
              id="btn-open-finance"
              type="button"
              onClick={() => {
                onCloseBusiness();
                onOpenFinance();
              }}
              className={`relative flex min-h-[54px] flex-col items-center justify-center rounded-xl px-1 py-1.5 text-center transition ${
                creditAtRisk || cashNegative
                  ? 'hud-btn border-red-400/85 text-red-200'
                  : 'hud-btn text-amber-100'
              }`}
            >
              {(creditAtRisk || cashNegative) && (
                <span className="absolute right-1.5 top-1.5 h-2 w-2 animate-pulse rounded-full bg-red-400" />
              )}
              <svg viewBox="0 0 24 24" className="h-4 w-4 text-emerald-300" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M4 19h16M6 15l4-4 3 3 5-6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span className="mt-1 text-[10px] font-extrabold leading-none">Moliya</span>
            </button>

            {/* Razvedka */}
            <button
              id="btn-open-razvedka"
              type="button"
              onClick={() => {
                onCloseBusiness();
                onOpenRazvedka();
              }}
              className={`relative flex min-h-[54px] flex-col items-center justify-center rounded-xl px-1 py-1.5 text-center transition ${
                discoveryReady ? 'hud-btn-arbitration text-amber-50' : 'hud-btn text-amber-100'
              }`}
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4 text-sky-300" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="8" />
                <path d="M12 4v3M12 17v3M4 12h3M17 12h3" strokeLinecap="round" />
              </svg>
              <span className="mt-0.5 text-[10px] font-extrabold leading-none">Razvedka</span>
              <span className="font-mono-num mt-0.5 text-[8.5px] font-bold text-amber-200/85">
                {razvedkaSub}
              </span>
            </button>

            {/* Arbitraj */}
            <button
              id="btn-open-arbitraj"
              type="button"
              onClick={() => {
                onCloseBusiness();
                onTriggerArbitration();
              }}
              className={`relative flex min-h-[54px] flex-col items-center justify-center rounded-xl px-1 py-1.5 text-center transition ${
                arbitrationPending ? 'hud-btn-arbitration text-amber-50' : 'hud-btn text-amber-100'
              }`}
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4 text-amber-300" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 3v17M5 7h14M7 7l-3 6h6l-3-6zm10 0l-3 6h6l-3-6zM8 20h8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span className="mt-0.5 text-[10px] font-extrabold leading-none">Arbitraj</span>
              <span className="font-mono-num mt-0.5 text-[8.5px] font-bold text-amber-200/85">
                {arbitrajSub}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Single Unified 5-Button Bottom Icon Dock (~64px height) */}
      <nav
        id="bottom-dock"
        aria-label="Asosiy boshqaruv paneli"
        className="hud-glass pointer-events-auto grid h-[64px] w-full max-w-md grid-cols-5 items-center gap-1 rounded-2xl px-1.5 py-1"
      >
        {/* 1) Konlar */}
        <button
          id="tab-view-konlar"
          type="button"
          onClick={onSelectKonlar}
          aria-pressed={isKonView}
          className={`relative flex h-12 min-w-[48px] flex-col items-center justify-center gap-0.5 rounded-xl transition active:scale-95 ${
            isKonView
              ? 'border border-amber-300/85 bg-gradient-to-b from-amber-500/35 to-amber-800/45 text-amber-100 shadow-[0_0_12px_rgba(245,184,46,0.28)]'
              : 'border border-transparent text-amber-100/72 hover:bg-amber-400/10 hover:text-amber-100'
          } ${tutorialHighlight === 'nav-konlar' ? 'tutorial-highlight-ring' : ''}`}
        >
          {discoveryReady && (
            <span className="absolute right-2 top-1.5 h-2 w-2 animate-pulse rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.95)]" />
          )}
          <svg
            viewBox="0 0 24 24"
            className={`h-5 w-5 ${isKonView ? 'text-yellow-300' : 'text-amber-200/80'}`}
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path d="M14.5 5.5l4 4M5 19l9.5-9.5M12 4c3 0 6 2 8 5l-2 2c-1.8-2.4-4-3.8-6.5-4.2L12 4z" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span className="text-[10px] font-extrabold leading-none tracking-tight">Konlar</span>
        </button>

        {/* 2) Majmua */}
        <button
          id="tab-view-majmua"
          type="button"
          onClick={onSelectMajmua}
          aria-pressed={!isKonView}
          className={`relative flex h-12 min-w-[48px] flex-col items-center justify-center gap-0.5 rounded-xl transition active:scale-95 ${
            !isKonView
              ? 'border border-amber-300/85 bg-gradient-to-b from-amber-500/35 to-amber-800/45 text-amber-100 shadow-[0_0_12px_rgba(245,184,46,0.28)]'
              : 'border border-transparent text-amber-100/72 hover:bg-amber-400/10 hover:text-amber-100'
          }`}
        >
          {arbitrationPending && isKonView && (
            <span className="absolute right-2 top-1.5 h-2 w-2 animate-pulse rounded-full bg-amber-300 shadow-[0_0_6px_rgba(252,211,77,0.95)]" />
          )}
          <svg
            viewBox="0 0 24 24"
            className={`h-5 w-5 ${!isKonView ? 'text-amber-300' : 'text-amber-200/80'}`}
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path d="M3 20h18M5 20V9l7-4 7 4v11M9 20v-5h6v5M9 11h.01M15 11h.01" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span className="text-[10px] font-extrabold leading-none tracking-tight">Majmua</span>
        </button>

        {/* 3) CENTER Elevated Golden-Amber ⚡ 2× Boost Button */}
        <div className="flex items-center justify-center">
          <button
            id="btn-boost"
            type="button"
            onClick={onActivateBoost}
            disabled={boostActive}
            aria-label="2× Tezlashtirish"
            className={`-mt-3.5 flex h-[58px] w-[62px] flex-col items-center justify-center rounded-2xl border-2 text-center shadow-[0_6px_18px_rgba(245,166,35,0.45)] transition active:scale-95 ${
              boostActive
                ? 'hud-btn-boost-active border-yellow-200 text-amber-50'
                : 'border-amber-200/95 bg-gradient-to-b from-amber-400 via-amber-500 to-amber-700 text-[#1b1208] hover:brightness-110'
            }`}
          >
            <span className="flex items-center gap-0.5 text-[14px] font-black leading-none">
              <span>⚡</span>
              <span className="font-mono-num">2×</span>
            </span>
            <span
              className={`font-mono-num mt-0.5 text-[9px] font-extrabold leading-none ${
                boostActive ? 'text-yellow-100' : 'text-[#2b1a07]/90'
              }`}
            >
              {boostActive ? `${Math.ceil(boostRemaining)}s` : 'Tezlik'}
            </span>
          </button>
        </div>

        {/* 4) Biznes (Opens Compact Toggle Sheet) */}
        <button
          id="btn-open-business"
          type="button"
          onClick={onToggleBusiness}
          aria-expanded={businessOpen}
          className={`relative flex h-12 min-w-[48px] flex-col items-center justify-center gap-0.5 rounded-xl transition active:scale-95 ${
            businessOpen
              ? 'border border-amber-300/85 bg-gradient-to-b from-amber-500/35 to-amber-800/45 text-amber-100'
              : 'border border-transparent text-amber-100/72 hover:bg-amber-400/10 hover:text-amber-100'
          }`}
        >
          {(hasGreenBusinessAlert || hasAmberBusinessAlert) && (
            <span
              className={`absolute right-2 top-1.5 h-2.5 w-2.5 animate-pulse rounded-full border border-[#1a130b] ${
                hasGreenBusinessAlert
                  ? 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.95)]'
                  : 'bg-amber-400 shadow-[0_0_6px_rgba(251,191,36,0.95)]'
              }`}
            />
          )}
          <svg
            viewBox="0 0 24 24"
            className={`h-5 w-5 ${businessOpen ? 'text-amber-300' : 'text-amber-200/80'}`}
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path d="M4 19h16M7 16v-5M12 16V8M17 16v-3" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span className="text-[10px] font-extrabold leading-none tracking-tight">Biznes</span>
        </button>

        {/* 5) Qurish (Opens Quick Upgrade Drawer for active room/mine + Red Dot when affordable) */}
        <button
          id="btn-open-build"
          type="button"
          onClick={onOpenBuild}
          className="relative flex h-12 min-w-[48px] flex-col items-center justify-center gap-0.5 rounded-xl border border-transparent text-amber-100/80 transition hover:bg-amber-400/10 hover:text-amber-100 active:scale-95"
        >
          {hasAffordableBuild && (
            <span
              id="build-affordable-dot"
              title="Yangi yaxshilash mavjud"
              className="absolute right-2 top-1.5 h-2.5 w-2.5 animate-pulse rounded-full border border-[#1a130b] bg-red-500 shadow-[0_0_7px_rgba(239,68,68,0.95)]"
            />
          )}
          <svg
            viewBox="0 0 24 24"
            className="h-5 w-5 text-amber-300"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path
              d="M14.7 6.3a4 4 0 0 0-5.4 5.4L4 17l3 3 5.3-5.3a4 4 0 0 0 5.4-5.4l-2.3 2.3-2.4-2.4 2.3-2.3z"
              strokeLinejoin="round"
            />
          </svg>
          <span className="text-[10px] font-extrabold leading-none tracking-tight">Qurish</span>
        </button>
      </nav>
    </footer>
  );
}
