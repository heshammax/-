import { useState } from 'react';
import {
  Mic,
  MicOff,
  Music,
  Pause,
  RotateCcw,
  SlidersHorizontal,
  Star,
} from 'lucide-react';

interface AudioControlsProps {
  musicEnabled: boolean;
  musicVolume: number;
  narratorEnabled: boolean;
  narratorVolume: number;
  canReplay: boolean;
  isDialoguePlaying: boolean;
  completedCount: number;
  totalScenes: number;
  starsCount: number;
  totalStars: number;
  showPauseButton?: boolean;
  onOpenPause?: () => void;
  onToggleMusic: () => void;
  onMusicVolumeChange: (val: number) => void;
  onToggleNarrator: () => void;
  onNarratorVolumeChange: (val: number) => void;
  onReplay: () => void;
}

export function AudioControls({
  musicEnabled,
  musicVolume,
  narratorEnabled,
  narratorVolume,
  canReplay,
  isDialoguePlaying,
  completedCount,
  totalScenes,
  starsCount,
  totalStars,
  showPauseButton = false,
  onOpenPause,
  onToggleMusic,
  onMusicVolumeChange,
  onToggleNarrator,
  onNarratorVolumeChange,
  onReplay,
}: AudioControlsProps) {
  const [showMixer, setShowMixer] = useState(false);

  return (
    <div
      dir="rtl"
      className="pointer-events-none fixed top-0 inset-x-0 z-30 flex items-start justify-between gap-1.5 sm:gap-2 px-2.5 pb-2.5 pt-[max(0.625rem,env(safe-area-inset-top))] sm:p-4"
    >
      {/* Clean unboxed HUD counters: stories and 10 stars */}
      <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2.5 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-2xl bg-[#F8F7F2]/94 border border-[#343434]/20 shadow-sm min-h-[40px] sm:min-h-[42px]">
        <span className="hidden sm:inline font-display-ar font-bold text-base text-[#343434] whitespace-nowrap shrink-0">
          حكاية جواك
        </span>
        <span aria-hidden="true" className="hidden sm:inline text-[#B9B6AE]">·</span>
        <span className="text-xs sm:text-sm font-semibold text-[#343434]/80 tabular-nums whitespace-nowrap shrink-0">
          {completedCount}/{totalScenes}
        </span>
        <span aria-hidden="true" className="text-[#B9B6AE]">·</span>
        <span
          className="flex items-center gap-1 text-xs sm:text-sm font-bold text-[#343434] tabular-nums whitespace-nowrap shrink-0"
          title="النجوم"
        >
          <Star className="w-3.5 h-3.5 fill-[#F4D77A] text-[#343434]" />
          <span>
            {starsCount}/{totalStars}
          </span>
        </span>
      </div>

      {/* Separate Music, Narrator & Pause Controls */}
      <div className="pointer-events-auto flex flex-col items-end gap-2">
        <div className="flex items-center gap-1 sm:gap-2">
          {canReplay && (
            <button
              type="button"
              onClick={onReplay}
              aria-label="اسمع تاني"
              title="اسمع تاني"
              className={`sketch-btn flex items-center justify-center gap-1.5 px-2 sm:px-3 min-w-[40px] min-h-[40px] sm:min-h-[42px] text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                isDialoguePlaying
                  ? 'bg-[#F4D77A] text-[#343434]'
                  : 'bg-[#F8F7F2] hover:bg-[#F4D77A]/40 text-[#343434]'
              }`}
            >
              <RotateCcw className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">اسمع تاني</span>
            </button>
          )}

          {/* Separate Music Toggle */}
          <button
            type="button"
            onClick={onToggleMusic}
            aria-label={musicEnabled ? 'كتم الموسيقى' : 'تشغيل الموسيقى'}
            title={musicEnabled ? 'الموسيقى شغالة (اضغط للكتم)' : 'الموسيقى مكتومة'}
            className={`sketch-btn flex items-center justify-center w-[40px] h-[40px] sm:w-[42px] sm:h-[42px] cursor-pointer shrink-0 ${
              musicEnabled
                ? 'bg-[#A8C9A0]/70 text-[#343434]'
                : 'bg-[#F8F7F2] text-[#343434]/45'
            }`}
          >
            <Music className="w-4 h-4" />
          </button>

          {/* Separate Narrator Toggle */}
          <button
            type="button"
            onClick={onToggleNarrator}
            aria-label={narratorEnabled ? 'كتم صوت الراوي' : 'تشغيل صوت الراوي'}
            title={narratorEnabled ? 'صوت الراوي شغال (اضغط للكتم)' : 'صوت الراوي مكتوم'}
            className={`sketch-btn flex items-center justify-center w-[40px] h-[40px] sm:w-[42px] sm:h-[42px] cursor-pointer shrink-0 ${
              narratorEnabled
                ? 'bg-[#7FA9C9]/65 text-[#343434]'
                : 'bg-[#E8AEB5]/60 text-[#343434]/65'
            }`}
          >
            {narratorEnabled ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => setShowMixer((prev) => !prev)}
            aria-label="مستوى الموسيقى والراوي"
            title="مستوى الصوت"
            className="sketch-btn flex items-center justify-center w-[40px] h-[40px] sm:w-[42px] sm:h-[42px] bg-[#F8F7F2] text-[#343434] cursor-pointer shrink-0"
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>

          {showPauseButton && onOpenPause && (
            <button
              type="button"
              onClick={onOpenPause}
              aria-label="إيقاف مؤقت"
              title="إيقاف مؤقت (Esc)"
              className="sketch-btn flex items-center justify-center gap-1.5 px-2 sm:px-3 min-w-[40px] h-[40px] sm:h-[42px] bg-[#F4D77A]/90 hover:bg-[#f0ce63] text-[#343434] text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Pause className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">إيقاف</span>
            </button>
          )}
        </div>

        {showMixer && (
          <div className="sketch-border bg-[#F8F7F2] px-4 py-3 flex flex-col gap-3 w-60 max-w-[calc(100vw-1.25rem)]">
            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between text-xs font-bold text-[#343434]">
                <span>صوت الموسيقى</span>
                <span className="tabular-nums">
                  {musicEnabled ? `${Math.round(musicVolume * 100)}%` : 'مكتوم'}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={musicEnabled ? musicVolume : 0}
                onChange={(e) => onMusicVolumeChange(parseFloat(e.target.value))}
                aria-label="مستوى صوت الموسيقى"
                className="w-full accent-[#A8C9A0] cursor-pointer"
              />
            </div>

            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between text-xs font-bold text-[#343434]">
                <span>صوت الراوي</span>
                <span className="tabular-nums">
                  {narratorEnabled ? `${Math.round(narratorVolume * 100)}%` : 'مكتوم'}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={narratorEnabled ? narratorVolume : 0}
                onChange={(e) => onNarratorVolumeChange(parseFloat(e.target.value))}
                aria-label="مستوى صوت الراوي"
                className="w-full accent-[#7FA9C9] cursor-pointer"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
