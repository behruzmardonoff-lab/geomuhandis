import { useState } from 'react';
import { formatMoney } from '../game/state';
import { LANGUAGES, t, type Language } from '../game/i18n';
import { SoundControls } from './MenuModal';

interface TitleScreenProps {
  hasSave: boolean;
  savedCash: number;
  savedShiftDay: number;
  lang: Language;
  muted: boolean;
  volume: number;
  quitNotice: boolean;
  onStart: () => void;
  onLoadLast: () => void;
  onStartNew: () => void;
  onStartTour: () => void;
  onToggleMute: () => void;
  onVolume: (v: number) => void;
  onLanguage: (l: Language) => void;
  onQuit: () => void;
  onDismissQuit: () => void;
}

type View = 'main' | 'settings' | 'guide';

export function TitleScreen({
  hasSave,
  savedCash,
  savedShiftDay,
  lang,
  muted,
  volume,
  quitNotice,
  onStart,
  onLoadLast,
  onStartNew,
  onStartTour,
  onToggleMute,
  onVolume,
  onLanguage,
  onQuit,
  onDismissQuit,
}: TitleScreenProps) {
  const [view, setView] = useState<View>('main');
  const [confirmNew, setConfirmNew] = useState(false);

  const backBtn = (
    <button
      type="button"
      onClick={() => setView('main')}
      className="hud-btn mt-4 w-full rounded-2xl py-2.5 text-xs font-bold text-amber-200"
    >
      ← {t(lang, 'back')}
    </button>
  );

  return (
    <div
      id="title-screen-overlay"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center overflow-y-auto bg-[#120e09]/58 px-4 py-4 backdrop-blur-[4px]"
    >
      <div className="hud-glass my-auto w-full max-w-sm rounded-3xl p-5 text-center text-amber-50 shadow-2xl">
        <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-300/65 bg-gradient-to-b from-amber-500/30 to-amber-900/45 text-amber-300 shadow-[0_0_24px_rgba(245,184,46,0.3)]">
          <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="1.9">
            <path d="M12 3L4 8v8l8 5 8-5V8l-8-5z" strokeLinejoin="round" />
            <path d="M12 12l8-4M12 12v9M12 12L4 8" strokeLinejoin="round" opacity="0.78" />
          </svg>
        </div>
        <h1 className="text-2xl font-extrabold tracking-tight text-amber-100">GeoMuhandis</h1>
        <p className="mt-0.5 text-[11px] font-bold uppercase tracking-widest text-amber-300/85">
          {t(lang, 'subtitle')}
        </p>

        {view === 'main' && (
          <>
            <p className="mt-3 text-xs leading-relaxed text-amber-100/80">{t(lang, 'tagline')}</p>
            <div className="mt-4 space-y-2.5">
              <button
                id="btn-title-start"
                type="button"
                onClick={onStart}
                className="hud-btn-arbitration w-full rounded-2xl py-3 text-sm font-extrabold tracking-wide text-amber-50"
              >
                {t(lang, 'play')}
              </button>

              {hasSave && (
                <button
                  id="btn-title-continue"
                  type="button"
                  onClick={onLoadLast}
                  className="hud-btn w-full rounded-2xl py-2 text-xs font-bold text-amber-100"
                >
                  {t(lang, 'loadLast')}
                  <span className="font-mono-num mt-0.5 block text-[10px] font-semibold text-amber-300/85">
                    {formatMoney(savedCash)} · S{savedShiftDay}
                  </span>
                </button>
              )}

              {confirmNew ? (
                <div className="rounded-2xl border border-red-300/40 bg-red-950/35 p-3">
                  <p className="text-xs font-bold text-red-100">{t(lang, 'newConfirm')}</p>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmNew(false);
                        onStartNew();
                      }}
                      className="hud-btn-arbitration rounded-xl py-2 text-xs font-extrabold text-amber-50"
                    >
                      {t(lang, 'yesNew')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmNew(false)}
                      className="hud-btn rounded-xl py-2 text-xs font-bold text-amber-200"
                    >
                      {t(lang, 'cancel')}
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  id="btn-title-new"
                  type="button"
                  onClick={() => (hasSave ? setConfirmNew(true) : onStartNew())}
                  className="hud-btn w-full rounded-2xl py-2.5 text-xs font-bold text-amber-200"
                >
                  {t(lang, 'newGame')}
                </button>
              )}

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setView('settings')}
                  className="hud-btn rounded-2xl py-2.5 text-xs font-bold text-amber-200"
                >
                  ⚙ {t(lang, 'settings')}
                </button>
                <button
                  type="button"
                  onClick={() => setView('guide')}
                  className="hud-btn rounded-2xl py-2.5 text-xs font-bold text-amber-200"
                >
                  📖 {t(lang, 'guide')}
                </button>
              </div>
              <button
                type="button"
                onClick={onQuit}
                className="hud-btn w-full rounded-2xl py-2.5 text-xs font-bold text-amber-200/90"
              >
                {t(lang, 'quit')}
              </button>
            </div>
          </>
        )}

        {view === 'settings' && (
          <div className="mt-4 space-y-3 text-left">
            <h2 className="text-sm font-extrabold text-amber-100">{t(lang, 'settings')}</h2>
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-300/80">
              {t(lang, 'sound')}
            </p>
            <SoundControls
              lang={lang}
              muted={muted}
              volume={volume}
              onToggleMute={onToggleMute}
              onVolume={onVolume}
            />
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-300/80">
              {t(lang, 'language')}
            </p>
            <div className="grid grid-cols-3 gap-1.5">
              {LANGUAGES.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => onLanguage(l.id)}
                  className={`rounded-xl py-2 text-[11px] font-bold ${
                    lang === l.id ? 'hud-btn-arbitration text-amber-50' : 'hud-btn text-amber-200'
                  }`}
                >
                  {l.label}
                </button>
              ))}
            </div>
            {backBtn}
          </div>
        )}

        {view === 'guide' && (
          <div className="mt-4 text-left">
            <h2 className="text-sm font-extrabold text-amber-100">{t(lang, 'guidePipeline')}</h2>
            <ol className="mt-2 space-y-1">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                <li
                  key={n}
                  className="flex items-start gap-2 rounded-lg border border-amber-300/15 bg-black/25 px-2 py-1 text-[11px] text-amber-100/90"
                >
                  <span className="font-mono-num mt-px flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-amber-500/25 text-[9px] font-extrabold text-amber-300">
                    {n}
                  </span>
                  <span>{t(lang, `s${n}`)}</span>
                </li>
              ))}
            </ol>
            <h3 className="mt-3 text-[11px] font-bold uppercase tracking-wider text-amber-300/80">
              {t(lang, 'guideTips')}
            </h3>
            <ul className="mt-1 space-y-1 text-[11px] leading-snug text-amber-100/80">
              {['tip1', 'tip2', 'tip3', 'tip4'].map((k) => (
                <li key={k}>• {t(lang, k)}</li>
              ))}
            </ul>
            <button
              id="btn-guide-start-tour"
              type="button"
              onClick={() => {
                setView('main');
                onStartTour();
              }}
              className="hud-btn-arbitration mt-3.5 w-full rounded-2xl py-2.5 text-xs font-extrabold text-amber-50"
            >
              🪖 {t(lang, 'startTour')}
            </button>
            {backBtn}
          </div>
        )}
      </div>

      {quitNotice && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 px-4">
          <div className="hud-glass w-full max-w-xs rounded-3xl p-5 text-center text-amber-50">
            <p className="text-sm font-bold">{t(lang, 'quitSaved')}</p>
            <button
              type="button"
              onClick={onDismissQuit}
              className="hud-btn-arbitration mt-4 w-full rounded-2xl py-2.5 text-xs font-extrabold text-amber-50"
            >
              OK
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
