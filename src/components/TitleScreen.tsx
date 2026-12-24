import { formatMoney } from '../game/state';

interface TitleScreenProps {
  hasSave: boolean;
  savedCash: number;
  savedShiftDay: number;
  onStartNew: () => void;
  onContinue: () => void;
}

export function TitleScreen({
  hasSave,
  savedCash,
  savedShiftDay,
  onStartNew,
  onContinue,
}: TitleScreenProps) {
  return (
    <div
      id="title-screen-overlay"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#120e09]/52 px-4 backdrop-blur-[3px]"
    >
      <div className="hud-glass w-full max-w-sm rounded-3xl p-6 text-center text-amber-50 shadow-2xl">
        {/* Emblem */}
        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-300/65 bg-gradient-to-b from-amber-500/30 to-amber-900/45 text-amber-300 shadow-[0_0_24px_rgba(245,184,46,0.3)]">
          <svg viewBox="0 0 24 24" className="h-8 w-8" fill="none" stroke="currentColor" strokeWidth="1.9">
            <path d="M12 3L4 8v8l8 5 8-5V8l-8-5z" strokeLinejoin="round" />
            <path d="M12 12l8-4M12 12v9M12 12L4 8" strokeLinejoin="round" opacity="0.78" />
          </svg>
        </div>

        <h1 className="text-2xl font-extrabold tracking-tight text-amber-100">
          GeoMuhandis
        </h1>
        <p className="mt-1 text-[11px] font-bold tracking-widest text-amber-300/85 uppercase">
          3D Geologiya Majmuasi
        </p>

        <p className="mt-3 text-xs leading-relaxed text-amber-100/85">
          Bankrot bo‘lgan geologik partiya qo‘lingizda.{' '}
          <span className="font-mono-num font-bold text-amber-300">$2,500</span> boshlang‘ich
          sarmoya bilan 9 bosqichli kern tahlil majmuasini tiklang va yangi konlar oching.
        </p>

        {/* Feature Chips */}
        <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5 text-[10px] font-bold">
          <span className="rounded-full border border-amber-300/35 bg-black/35 px-2.5 py-0.5 text-amber-200">
            Kon → Kesish → Ombor
          </span>
          <span className="rounded-full border border-teal-300/35 bg-black/35 px-2.5 py-0.5 text-teal-200">
            Maydalash → Lab
          </span>
          <span className="rounded-full border border-emerald-300/35 bg-black/35 px-2.5 py-0.5 text-emerald-200">
            Razvedka & Kredit
          </span>
        </div>

        {/* Action Buttons */}
        <div className="mt-5 space-y-2.5">
          {hasSave ? (
            <>
              <button
                id="btn-title-continue"
                type="button"
                onClick={onContinue}
                className="hud-btn-arbitration w-full rounded-2xl py-3 text-sm font-extrabold tracking-wide text-amber-50"
              >
                Davom ettirish
                <span className="font-mono-num ml-2 text-xs font-bold text-amber-100/90">
                  (S{savedShiftDay} · {formatMoney(savedCash)})
                </span>
              </button>
              <button
                id="btn-title-new"
                type="button"
                onClick={onStartNew}
                className="hud-btn w-full rounded-2xl py-2.5 text-xs font-bold text-amber-200"
              >
                Yangi o‘yin boshlash ($2,500)
              </button>
            </>
          ) : (
            <button
              id="btn-title-start"
              type="button"
              onClick={onContinue}
              className="hud-btn-arbitration w-full rounded-2xl py-3 text-sm font-extrabold tracking-wide text-amber-50"
            >
              Boshlash
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
