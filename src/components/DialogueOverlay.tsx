import { useEffect, useState } from 'react';
import { ArrowLeft, RotateCcw } from 'lucide-react';
import {
  ChoiceId,
  ChoiceOption,
  SceneDefinition,
  formatWithName,
} from '../data/storyData';
import { audioManager } from '../engine/audioManager';

interface DialogueOverlayProps {
  scene: SceneDefinition;
  playerName: string;
  previousChoiceId: ChoiceId | null;
  onSelectChoice: (choice: ChoiceOption) => void;
  onThinkingStart?: () => void;
  onReplayAudio: () => void;
  onContinue: () => void;
  onCloseTemporary: () => void;
}

export function DialogueOverlay({
  scene,
  playerName,
  previousChoiceId,
  onSelectChoice,
  onThinkingStart,
  onReplayAudio,
  onContinue,
  onCloseTemporary,
}: DialogueOverlayProps) {
  const [step, setStep] = useState<'choices' | 'outcome'>('choices');
  const [activeChoice, setActiveChoice] = useState<ChoiceOption | null>(null);
  const [retryFeedback, setRetryFeedback] = useState<string | null>(null);
  const [triedIds, setTriedIds] = useState<ChoiceId[]>([]);
  const [visibleChars, setVisibleChars] = useState(0);
  const [readyForInput, setReadyForInput] = useState(false);

  useEffect(() => {
    setStep('choices');
    setActiveChoice(null);
    setRetryFeedback(null);
    setTriedIds([]);
    setReadyForInput(false);
    const guard = window.setTimeout(() => setReadyForInput(true), 280);
    return () => window.clearTimeout(guard);
  }, [scene.id]);

  useEffect(() => {
    if (step !== 'choices' || !onThinkingStart) return;
    const thinkTimer = window.setTimeout(() => {
      onThinkingStart();
    }, 1500);
    return () => window.clearTimeout(thinkTimer);
  }, [scene.id, step, onThinkingStart]);

  const rawText =
    step === 'outcome' && activeChoice ? activeChoice.responseLine : scene.dialogue;
  const activeText = formatWithName(rawText, playerName);

  useEffect(() => {
    setVisibleChars(0);
    const total = activeText.length;
    const timer = window.setInterval(() => {
      setVisibleChars((prev) => {
        if (prev >= total) {
          window.clearInterval(timer);
          return prev;
        }
        return prev + 4;
      });
    }, 18);
    return () => window.clearInterval(timer);
  }, [activeText, scene.id, step]);

  const isTypingDone = visibleChars >= activeText.length;
  const shownText = activeText.slice(0, visibleChars);

  const handlePick = (choice: ChoiceOption) => {
    if (!readyForInput) return;

    if (!choice.isAccepted) {
      audioManager.playSfx('select');
      setRetryFeedback(choice.retryHint ?? 'جرب تاني، يمكن في طريقة أحسن');
      setTriedIds((prev) => (prev.includes(choice.id) ? prev : [...prev, choice.id]));
      onSelectChoice(choice);
      return;
    }

    audioManager.playSfx('select');
    setRetryFeedback(null);
    setActiveChoice(choice);
    setStep('outcome');
    onSelectChoice(choice);
  };

  return (
    <div
      dir="rtl"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex justify-center px-2.5 pt-2 pb-[max(0.625rem,env(safe-area-inset-bottom))] sm:p-5"
    >
      <div className="pointer-events-auto sketch-border w-full max-w-xl bg-[#F8F7F2]/96 px-3.5 py-3 sm:px-6 sm:py-4 flex flex-col gap-2 sm:gap-2.5 max-h-[min(62dvh,470px)] sm:max-h-[58dvh] overflow-y-auto">
        {/* Scene Title & Audio/Walk controls */}
        <div className="flex items-center justify-between gap-2 border-b border-[#B9B6AE]/45 pb-2">
          <div className="flex items-center gap-2 min-w-0">
            <span
              aria-hidden="true"
              className="w-3 h-3 rounded-full shrink-0 border border-[#343434]"
              style={{ backgroundColor: scene.accessoryColor }}
            />
            <h2 className="font-display-ar font-bold text-base sm:text-lg text-[#343434] truncate">
              {scene.title}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onReplayAudio}
              aria-label="إعادة سماع السؤال"
              title="إعادة سماع السؤال"
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-[#343434]/30 hover:bg-[#F4D77A]/40 text-xs font-bold text-[#343434] cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>اسمع تاني</span>
            </button>
            <button
              type="button"
              onClick={onCloseTemporary}
              className="px-2.5 py-1.5 rounded-xl border border-[#343434]/25 hover:bg-[#B9B6AE]/25 text-xs font-semibold text-[#343434]/80 cursor-pointer whitespace-nowrap"
            >
              نكمل مشي
            </button>
          </div>
        </div>

        {/* Short Dialogue Line */}
        <button
          type="button"
          onClick={() => setVisibleChars(activeText.length)}
          className="text-right w-full cursor-pointer focus:outline-none"
          aria-label="عرض النص كاملًا"
        >
          <p className="text-base sm:text-lg leading-relaxed font-bold text-[#343434]">
            {shownText}
            {!isTypingDone && (
              <span className="inline-block w-1.5 h-4 mr-1 bg-[#343434]/50 animate-pulse align-middle" />
            )}
          </p>
        </button>

        {/* Gentle retry message on the challenge choice */}
        {step === 'choices' && retryFeedback && (
          <div className="rounded-xl border border-[#343434]/35 bg-[#E8AEB5]/45 px-3.5 py-2 text-sm font-bold text-[#343434]">
            {retryFeedback}
          </div>
        )}

        {step === 'choices' ? (
          <div className="flex flex-col gap-2 pt-0.5">
            {scene.choices.map((choice) => {
              const wasPickedBefore = previousChoiceId === choice.id;
              const wasTriedWrong = triedIds.includes(choice.id);
              return (
                <button
                  key={choice.id}
                  type="button"
                  disabled={!readyForInput}
                  onClick={() => handlePick(choice)}
                  className={`sketch-btn w-full min-h-[46px] px-4 py-2 text-right text-[#343434] text-sm sm:text-base font-bold flex items-center justify-between gap-3 cursor-pointer disabled:cursor-default ${
                    wasPickedBefore
                      ? 'bg-[#A8C9A0]/45 hover:bg-[#A8C9A0]/65'
                      : wasTriedWrong
                      ? 'bg-[#B9B6AE]/25 text-[#343434]/70'
                      : 'bg-white/92 hover:bg-[#F4D77A]/45'
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <span
                      aria-hidden="true"
                      className="w-3 h-3 rounded-full border border-[#343434] shrink-0"
                      style={{
                        backgroundColor: choice.isAccepted ? choice.accentColor : '#F8F7F2',
                      }}
                    />
                    <span className="leading-snug">{choice.label}</span>
                  </span>
                  {wasPickedBefore && (
                    <span className="text-xs font-semibold text-[#343434]/75 whitespace-nowrap shrink-0">
                      اتكشف بلطفك
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ) : (
          activeChoice && (
            <div className="flex flex-col gap-2.5 pt-0.5">
              <div
                className="rounded-2xl border-2 border-[#343434]/75 px-4 py-2.5 flex flex-col gap-1"
                style={{ backgroundColor: `${activeChoice.accentColor}3A` }}
              >
                <p className="text-sm sm:text-base font-bold text-[#343434] leading-snug">
                  {activeChoice.educationalMessage}
                </p>
                {activeChoice.effectSummary && (
                  <p className="text-xs text-[#343434]/75 font-semibold">
                    {activeChoice.effectSummary}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={onContinue}
                className="sketch-btn w-full min-h-[48px] px-5 py-2.5 bg-[#A8C9A0] hover:bg-[#97be8e] text-[#343434] text-base font-bold flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <span>يلا نكمل</span>
                <ArrowLeft className="w-4 h-4 shrink-0" />
              </button>
            </div>
          )
        )}
      </div>
    </div>
  );
}
