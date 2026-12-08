import { useEffect } from 'react';
import { Home, Mic, MicOff, Music, Play, RotateCcw } from 'lucide-react';

interface PauseModalProps {
  musicEnabled: boolean;
  musicVolume: number;
  narratorEnabled: boolean;
  narratorVolume: number;
  onResume: () => void;
  onRestart: () => void;
  onReturnToTitle: () => void;
  onToggleMusic: () => void;
  onMusicVolumeChange: (val: number) => void;
  onToggleNarrator: () => void;
  onNarratorVolumeChange: (val: number) => void;
}

export function PauseModal({
  musicEnabled,
  musicVolume,
  narratorEnabled,
  narratorVolume,
  onResume,
  onRestart,
  onReturnToTitle,
  onToggleMusic,
  onMusicVolumeChange,
  onToggleNarrator,
  onNarratorVolumeChange,
}: PauseModalProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onResume();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onResume]);

  return (
    <div
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-modal-title"
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#343434]/38 px-3 sm:px-4 py-3 sm:py-4"
    >
      <div className="sketch-border max-w-sm w-full max-h-[92dvh] overflow-y-auto bg-[#F8F7F2] px-5 py-5 sm:px-6 sm:py-6 flex flex-col gap-4 sm:gap-5 text-center">
        <div className="flex flex-col gap-1">
          <h2
            id="pause-modal-title"
            className="font-display-ar text-2xl font-extrabold text-[#343434]"
          >
            اللعبة متوقفة مؤقتاً
          </h2>
          <p className="text-xs sm:text-sm font-semibold text-[#343434]/75">
            تقدر تكمل رحلتك أو تعيد من الأول في أي وقت
          </p>
        </div>

        {/* Main Pause Actions */}
        <div className="flex flex-col gap-2.5 w-full">
          <button
            type="button"
            onClick={onResume}
            className="sketch-btn w-full min-h-[50px] px-5 py-3 bg-[#A8C9A0] hover:bg-[#97be8e] text-[#343434] text-base sm:text-lg font-extrabold flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <Play className="w-5 h-5 shrink-0 fill-[#343434]" />
            <span>تكملة اللعب</span>
          </button>

          <button
            type="button"
            onClick={onRestart}
            className="sketch-btn w-full min-h-[48px] px-5 py-2.5 bg-[#F4D77A] hover:bg-[#f0ce63] text-[#343434] text-base font-bold flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4 shrink-0" />
            <span>إعادة اللعب من الأول</span>
          </button>

          <button
            type="button"
            onClick={onReturnToTitle}
            className="sketch-btn w-full min-h-[48px] px-5 py-2.5 bg-white hover:bg-[#E8AEB5]/30 text-[#343434] text-base font-bold flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <Home className="w-4 h-4 shrink-0" />
            <span>العودة لشاشة البداية</span>
          </button>
        </div>

        {/* Audio Settings inside Pause */}
        <div className="pt-3 border-t border-[#343434]/15 flex flex-col gap-3 text-right">
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={onToggleMusic}
              className={`sketch-btn px-3 min-h-[38px] text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap ${
                musicEnabled
                  ? 'bg-[#A8C9A0]/65 text-[#343434]'
                  : 'bg-white text-[#343434]/55'
              }`}
            >
              <Music className="w-3.5 h-3.5 shrink-0" />
              <span>الموسيقى</span>
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={musicEnabled ? musicVolume : 0}
              onChange={(e) => onMusicVolumeChange(parseFloat(e.target.value))}
              aria-label="مستوى صوت الموسيقى"
              className="flex-1 accent-[#A8C9A0] cursor-pointer"
            />
            <span className="text-xs font-bold text-[#343434]/80 tabular-nums w-10 text-left">
              {musicEnabled ? `${Math.round(musicVolume * 100)}%` : 'كتم'}
            </span>
          </div>

          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={onToggleNarrator}
              className={`sketch-btn px-3 min-h-[38px] text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap ${
                narratorEnabled
                  ? 'bg-[#7FA9C9]/65 text-[#343434]'
                  : 'bg-white text-[#343434]/55'
              }`}
            >
              {narratorEnabled ? (
                <Mic className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <MicOff className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>الراوي</span>
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={narratorEnabled ? narratorVolume : 0}
              onChange={(e) => onNarratorVolumeChange(parseFloat(e.target.value))}
              aria-label="مستوى صوت الراوي"
              className="flex-1 accent-[#7FA9C9] cursor-pointer"
            />
            <span className="text-xs font-bold text-[#343434]/80 tabular-nums w-10 text-left">
              {narratorEnabled ? `${Math.round(narratorVolume * 100)}%` : 'كتم'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
