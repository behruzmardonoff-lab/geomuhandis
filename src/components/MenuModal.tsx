import { useState } from 'react';
import { t, type Language } from '../game/i18n';
import { formatMoney, getGeologistXpThreshold } from '../game/state';
import type { GameState } from '../game/types';

interface SoundControlsProps {
  lang: Language;
  muted: boolean;
  volume: number;
  onToggleMute: () => void;
  onVolume: (v: number) => void;
}

export function SoundControls({ lang, muted, volume, onToggleMute, onVolume }: SoundControlsProps) {
  return (
    <div className="space-y-3 rounded-2xl border border-amber-300/25 bg-black/30 p-3">
      <button
        type="button"
        onClick={onToggleMute}
        className={`w-full rounded-xl py-2.5 text-xs font-bold ${muted ? 'hud-btn text-amber-200' : 'hud-btn-arbitration text-amber-50'}`}
      >
        {muted ? `🔇 ${t(lang, 'unmute')}` : `🔊 ${t(lang, 'mute')}`}
      </button>
      <label className="block text-left text-[11px] font-bold text-amber-200/85">
        {t(lang, 'volume')}{' '}
        <span className="font-mono-num text-amber-300">{Math.round(volume * 100)}%</span>
        <input
          type="range"
          min={0}
          max={100}
          step={1}
          value={Math.round(volume * 100)}
          onChange={(e) => onVolume(Number(e.target.value) / 100)}
          className="mt-1.5 w-full accent-amber-400"
        />
      </label>
    </div>
  );
}

interface MenuModalProps extends SoundControlsProps {
  open: boolean;
  state: GameState;
  onResume: () => void;
  onStartTour: () => void;
  onToTitle: () => void;
}

export function MenuModal({
  open,
  state,
  lang,
  muted,
  volume,
  onToggleMute,
  onVolume,
  onResume,
  onStartTour,
  onToTitle,
}: MenuModalProps) {
  const [soundOpen, setSoundOpen] = useState(false);
  if (!open) return null;

  const xpThreshold = getGeologistXpThreshold(state.geologistLevel);
  const omborFull = state.coresStored >= state.omborCapacity;

  return (
    <div
      id="menu-modal-overlay"
      className="fixed inset-0 z-[60] flex items-center justify-center bg-[#120e09]/60 px-4 backdrop-blur-[3px]"
    >
      <div className="hud-glass relative w-full max-w-sm rounded-3xl p-5 text-center text-amber-50 shadow-2xl">
        <button
          type="button"
          aria-label={t(lang, 'close')}
          onClick={() => {
            setSoundOpen(false);
            onResume();
          }}
          className="hud-btn absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-xl text-sm font-bold text-amber-200"
        >
          ✕
        </button>
        <h2 className="text-lg font-extrabold text-amber-100">{t(lang, 'menu')}</h2>
        <p className="mt-0.5 text-[10px] font-bold uppercase tracking-widest text-amber-300/75">
          {t(lang, 'paused')}
        </p>

        {/* Secondary Resource & Progression Strip */}
        <div className="mt-3 rounded-2xl border border-amber-300/25 bg-black/35 p-2.5 text-left">
          <div className="grid grid-cols-2 gap-1.5 text-[10.5px]">
            <div className="rounded-xl border border-amber-300/20 bg-black/30 px-2.5 py-1.5">
              <div className="text-[9px] font-bold text-amber-200/65 uppercase">Kassa</div>
              <div className="font-mono-num font-extrabold text-amber-300">
                {formatMoney(state.cash)}
              </div>
            </div>
            <div className="rounded-xl border border-amber-300/20 bg-black/30 px-2.5 py-1.5">
              <div className="text-[9px] font-bold text-amber-200/65 uppercase">Ombor</div>
              <div
                className={`font-mono-num font-extrabold ${
                  omborFull ? 'text-orange-300' : 'text-amber-100'
                }`}
              >
                {state.coresStored}/{state.omborCapacity} {omborFull ? '· To‘la' : ''}
              </div>
            </div>
            <div className="rounded-xl border border-sky-300/25 bg-black/30 px-2.5 py-1.5">
              <div className="text-[9px] font-bold text-sky-200/70 uppercase">Geolog darajasi</div>
              <div className="font-mono-num font-extrabold text-sky-200">
                G{state.geologistLevel}{' '}
                <span className="text-[9.5px] font-semibold text-sky-300/75">
                  ({state.geologistXp}/{xpThreshold} XP)
                </span>
              </div>
            </div>
            <div className="rounded-xl border border-amber-300/20 bg-black/30 px-2.5 py-1.5">
              <div className="text-[9px] font-bold text-amber-200/65 uppercase">Obro‘</div>
              <div className="font-mono-num font-extrabold text-amber-200">
                ★ {state.reputation}
              </div>
            </div>
          </div>

          <div className="font-mono-num mt-2 flex items-center justify-between border-t border-amber-300/15 pt-1.5 text-[9.5px] font-semibold text-amber-200/75">
            <span>Kern: {state.totalCoresProcessed}</span>
            <span>Tahlil: {state.totalSamplesAnalyzed}</span>
            <span>Arbitraj: {state.totalArbitrajPassed}</span>
          </div>
        </div>

        <div className="mt-3.5 space-y-2.5">
          <button
            type="button"
            onClick={() => {
              setSoundOpen(false);
              onResume();
            }}
            className="hud-btn-arbitration w-full rounded-2xl py-3 text-sm font-extrabold text-amber-50"
          >
            {t(lang, 'resume')}
          </button>
          <button
            id="btn-menu-start-tour"
            type="button"
            onClick={() => {
              setSoundOpen(false);
              onStartTour();
            }}
            className="hud-btn w-full rounded-2xl py-2.5 text-xs font-bold text-amber-100"
          >
            🪖 {t(lang, 'startTour')}
          </button>
          <button
            type="button"
            aria-expanded={soundOpen}
            onClick={() => setSoundOpen((v) => !v)}
            className="hud-btn w-full rounded-2xl py-2.5 text-xs font-bold text-amber-200"
          >
            {t(lang, 'soundSettings')} {soundOpen ? '▴' : '▾'}
          </button>
          {soundOpen && (
            <SoundControls
              lang={lang}
              muted={muted}
              volume={volume}
              onToggleMute={onToggleMute}
              onVolume={onVolume}
            />
          )}
          <button
            type="button"
            onClick={() => {
              setSoundOpen(false);
              onToTitle();
            }}
            className="hud-btn w-full rounded-2xl py-2.5 text-xs font-bold text-amber-200"
          >
            {t(lang, 'toTitle')}
          </button>
        </div>
      </div>
    </div>
  );
}
