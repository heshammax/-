import { FormEvent, useRef, useState } from 'react';
import { Check, Volume2, VolumeX } from 'lucide-react';
import { INTRO_CONTENT } from '../data/storyData';

interface TitleScreenProps {
  onStart: (playerName: string, wantNarrator: boolean) => void;
  assetsReady: boolean;
  initialNarratorEnabled?: boolean;
}

export function TitleScreen({
  onStart,
  assetsReady,
  initialNarratorEnabled = true,
}: TitleScreenProps) {
  const [nameInput, setNameInput] = useState('');
  const [wantNarrator, setWantNarrator] = useState(initialNarratorEnabled);
  const [showRequiredHint, setShowRequiredHint] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const trimmed = nameInput.trim();
  const canStart = assetsReady && trimmed.length > 0;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!assetsReady) return;
    if (trimmed.length === 0) {
      setShowRequiredHint(true);
      inputRef.current?.focus();
      return;
    }
    onStart(trimmed, wantNarrator);
  };

  return (
    <div
      dir="rtl"
      className="relative flex flex-col items-center justify-between w-full h-full px-4 sm:px-6 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] bg-[#F8F7F2] text-[#343434] overflow-y-auto"
    >
      {/* Soft watercolor paper accents in background */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full opacity-35"
        style={{ background: 'radial-gradient(circle, #F4D77A 0%, rgba(244,215,122,0) 70%)' }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -left-24 w-80 h-80 rounded-full opacity-30"
        style={{ background: 'radial-gradient(circle, #7FA9C9 0%, rgba(127,169,201,0) 70%)' }}
      />

      <form
        onSubmit={handleSubmit}
        className="relative z-10 my-auto flex flex-col items-center max-w-xl w-full text-center gap-3.5 sm:gap-4 [@media(max-height:520px)]:gap-2 py-2"
      >
        {/* Official hero character waving */}
        <div className="relative flex items-end justify-center h-36 sm:h-52 [@media(max-height:520px)]:h-24">
          <img
            src="/assets/aistudio/main_character_bf70c886.png"
            alt="بطل حكاية جواك"
            referrerPolicy="no-referrer"
            className="h-full w-auto object-contain transition-transform duration-300 hover:scale-105"
          />
        </div>

        {/* Game Title */}
        <div className="flex flex-col items-center gap-2 sm:gap-2.5">
          <h1 className="font-display-ar text-3xl sm:text-5xl font-extrabold tracking-tight text-[#343434] text-balance">
            {INTRO_CONTENT.title}
          </h1>
          <svg
            aria-hidden="true"
            viewBox="0 0 220 14"
            className="w-44 h-3 text-[#F4D77A]"
            fill="none"
          >
            <path
              d="M4 9C52 3 145 2 216 8"
              stroke="#343434"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <path
              d="M18 12C76 7 152 6 202 10"
              stroke="#F4D77A"
              strokeWidth="4"
              strokeLinecap="round"
              opacity="0.85"
            />
          </svg>
        </div>

        {/* Hidden Emotions Subtitle */}
        <p className="text-lg sm:text-xl leading-relaxed text-[#343434]/90 max-w-md font-bold">
          {INTRO_CONTENT.subtitle}
        </p>

        {/* Required Player Name Input */}
        <div className="w-full max-w-xs flex flex-col gap-2 text-right">
          <label
            htmlFor="player-start-name"
            className="text-base font-bold text-[#343434] text-center"
          >
            {INTRO_CONTENT.namePromptLabel}
          </label>
          <input
            ref={inputRef}
            id="player-start-name"
            type="text"
            maxLength={24}
            value={nameInput}
            onChange={(e) => {
              setNameInput(e.target.value);
              if (showRequiredHint && e.target.value.trim().length > 0) {
                setShowRequiredHint(false);
              }
            }}
            placeholder={INTRO_CONTENT.namePlaceholder}
            autoComplete="off"
            className="w-full px-4 py-3.5 rounded-2xl border-2 border-[#343434] bg-white text-center text-[#343434] text-lg font-bold placeholder:text-[#B9B6AE] focus:outline-none focus:ring-2 focus:ring-[#F4D77A]"
          />
          {showRequiredHint && (
            <p className="text-xs sm:text-sm font-bold text-[#343434] bg-[#E8AEB5]/45 px-3 py-1.5 rounded-xl text-center">
              {INTRO_CONTENT.nameRequiredHint}
            </p>
          )}
        </div>

        {/* Primary CTA */}
        <div className="pt-1 flex flex-col items-center gap-2.5 w-full">
          <button
            type="submit"
            aria-disabled={!canStart}
            className={`sketch-btn px-10 py-4 min-h-[56px] min-w-[210px] text-[#343434] text-xl font-bold whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#343434] ${
              canStart
                ? 'bg-[#F4D77A] hover:bg-[#f0ce63] cursor-pointer'
                : 'bg-[#B9B6AE]/45 opacity-75 cursor-not-allowed'
            }`}
          >
            {assetsReady ? INTRO_CONTENT.startButton : 'بنجهّز العالم...'}
          </button>

          <button
            type="button"
            role="checkbox"
            aria-checked={wantNarrator}
            onClick={() => setWantNarrator((prev) => !prev)}
            className={`flex items-center justify-center gap-2.5 px-4 py-2 min-h-[44px] rounded-2xl border-2 border-[#343434]/75 text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
              wantNarrator
                ? 'bg-[#A8C9A0]/45 hover:bg-[#A8C9A0]/65 text-[#343434]'
                : 'bg-white/85 hover:bg-[#B9B6AE]/25 text-[#343434]/75'
            }`}
          >
            <span
              aria-hidden="true"
              className={`flex items-center justify-center w-5 h-5 rounded-md border-2 border-[#343434] shrink-0 transition-colors ${
                wantNarrator ? 'bg-[#A8C9A0] text-[#343434]' : 'bg-white text-transparent'
              }`}
            >
              <Check className="w-3.5 h-3.5 stroke-[3]" />
            </span>
            {wantNarrator ? (
              <Volume2 className="w-4 h-4 shrink-0 text-[#343434]" />
            ) : (
              <VolumeX className="w-4 h-4 shrink-0 text-[#343434]/65" />
            )}
            <span>
              {wantNarrator ? 'تشغيل صوت الراوي تلقائياً' : 'بدون صوت الراوي (قراءة فقط)'}
            </span>
          </button>
        </div>
      </form>

      {/* Hand-drawn Digital Art & Team Copyright Footer */}
      <footer className="relative z-10 w-full max-w-xl pt-3 pb-1 text-center flex flex-col items-center gap-0.5 text-[11px] sm:text-xs font-semibold text-[#343434]/70">
        <p>تم تصميم جميع الرسومات يدوياً بالـ Digital Art — لم يتم توليد أي محتوى بالذكاء الاصطناعي</p>
        <p>جميع الحقوق محفوظة © لفريق لعبة حكاية جواك</p>
      </footer>
    </div>
  );
}
