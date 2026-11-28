import { useEffect, useRef, useState } from 'react';
import { Download, RotateCcw } from 'lucide-react';
import {
  INTRO_CONTENT,
  TOTAL_STARS,
  getCertificateBadge,
} from '../data/storyData';
import { LoadedGameAssets } from '../engine/assetLoader';
import { audioManager } from '../engine/audioManager';
import {
  downloadCertificatePng,
  renderCertificateToCanvas,
} from '../engine/certificateRenderer';
import { WorldMemory, computeTraitScores } from '../engine/worldState';
import { CelebrationOverlay } from './CelebrationOverlay';

interface EndingScreenProps {
  playerName: string;
  memory: WorldMemory;
  assets: LoadedGameAssets;
  onReplayAudio: () => void;
  onRestart: () => void;
}

export function EndingScreen({
  playerName,
  memory,
  assets,
  onReplayAudio,
  onRestart,
}: EndingScreenProps) {
  const starsCount = memory.collectedStarIds.length;
  const hasAllTenStars = starsCount >= TOTAL_STARS;
  const [step, setStep] = useState<'grand_badge' | 'certificate'>(
    hasAllTenStars ? 'grand_badge' : 'certificate'
  );
  const [downloaded, setDownloaded] = useState(false);
  const certCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const traitScores = computeTraitScores(memory.choices);
  const badge = getCertificateBadge(traitScores, starsCount);
  const heroImage =
    assets.hero.waving ?? assets.hero.happy ?? assets.hero.front_standing;
  const templateImage = hasAllTenStars
    ? assets.certificateTen
    : assets.certificateRegular;
  const wavingHeroSrc =
    assets.hero.waving?.src ?? '/assets/aistudio/main_character_bf70c886.png';

  useEffect(() => {
    if (step !== 'certificate') return;
    const canvas = certCanvasRef.current;
    if (!canvas) return;
    let active = true;
    const draw = () => {
      if (!active || !certCanvasRef.current) return;
      renderCertificateToCanvas(certCanvasRef.current, {
        playerName,
        badge,
        starsCollected: starsCount,
        totalStars: TOTAL_STARS,
        heroImage,
        templateImage,
      });
    };
    draw();
    if (document.fonts && typeof document.fonts.ready?.then === 'function') {
      void document.fonts.ready.then(draw);
    }

    // Play 6-second crowd cheer / applause alongside the fireworks & confetti reveal
    void audioManager.playApplauseClip(6);

    return () => {
      active = false;
      audioManager.stopApplauseClip();
    };
  }, [step, playerName, badge, starsCount, heroImage, templateImage]);

  const handleDownload = () => {
    downloadCertificatePng({
      playerName,
      badge,
      starsCollected: starsCount,
      totalStars: TOTAL_STARS,
      heroImage,
      templateImage,
    });
    setDownloaded(true);
    window.setTimeout(() => setDownloaded(false), 2500);
  };

  return (
    <div
      dir="rtl"
      className="relative flex flex-col items-center justify-start sm:justify-center w-full h-full px-4 pt-16 pb-6 bg-[#F8F7F2]/92 text-[#343434] overflow-y-auto z-20"
    >
      {step === 'certificate' && <CelebrationOverlay />}
      {step === 'grand_badge' && badge.grandBadgeTitle ? (
        <div className="sketch-border max-w-lg w-full bg-[#F8F7F2]/98 px-6 py-7 flex flex-col items-center text-center gap-4">
          <div className="flex items-end justify-center gap-4">
            <img
              src={wavingHeroSrc}
              alt="تحية البطل"
              referrerPolicy="no-referrer"
              className="h-28 sm:h-32 w-auto object-contain"
            />
            <svg
              viewBox="0 0 120 130"
              className="w-28 h-30 drop-shadow-sm"
              aria-label="الميدالية الذهبية للنجوم العشر"
            >
              <polygon
                points="40,72 28,122 44,112 54,126 60,78"
                fill="#7FA9C9"
                stroke="#343434"
                strokeWidth="2.8"
                strokeLinejoin="round"
              />
              <polygon
                points="80,72 92,122 76,112 66,126 60,78"
                fill="#E8AEB5"
                stroke="#343434"
                strokeWidth="2.8"
                strokeLinejoin="round"
              />
              <circle cx="60" cy="48" r="38" fill="#F4D77A" stroke="#343434" strokeWidth="3.2" />
              <circle cx="60" cy="48" r="29" fill="#FFF5CC" stroke="#343434" strokeWidth="2.2" />
              <polygon
                points="60,25 65,37 78,38 68,46 71,58 60,51 49,58 52,46 42,38 55,37"
                fill="#F4D77A"
                stroke="#343434"
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
              <text
                x="60"
                y="72"
                textAnchor="middle"
                fill="#343434"
                fontSize="13"
                fontWeight="800"
              >
                10
              </text>
            </svg>
          </div>

          <h1 className="font-display-ar text-2xl sm:text-3xl font-extrabold text-[#343434]">
            مبروك يا {playerName}!
          </h1>

          <div className="flex flex-col gap-1">
            <p className="font-display-ar text-lg sm:text-xl font-extrabold text-[#343434]">
              {badge.grandBadgeTitle}
            </p>
            <p className="text-sm sm:text-base font-bold text-[#343434]/85">
              جمعت كل النجوم الـ {TOTAL_STARS} في رحلة حكاية جواك!
            </p>
          </div>

          <p className="text-sm sm:text-base font-semibold text-[#343434]/85">
            لقبك المميز: <span className="font-extrabold">{badge.title}</span>
          </p>

          <button
            type="button"
            onClick={() => setStep('certificate')}
            className="sketch-btn w-full max-w-xs px-6 py-3.5 min-h-[54px] bg-[#A8C9A0] hover:bg-[#97be8e] text-[#343434] text-lg font-extrabold cursor-pointer"
          >
            شوف شهادتك
          </button>
        </div>
      ) : (
        <div className="sketch-border max-w-2xl w-full bg-[#F8F7F2]/98 px-5 py-5 sm:px-7 sm:py-6 flex flex-col items-center text-center gap-4">
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <img
              src={wavingHeroSrc}
              alt="تحية البطل"
              referrerPolicy="no-referrer"
              className="h-20 sm:h-24 w-auto object-contain shrink-0"
            />
            <div className="flex flex-col gap-1 text-center sm:text-right">
              <h1 className="font-display-ar text-2xl sm:text-3xl font-extrabold text-[#343434]">
                برافو يا {playerName}! {INTRO_CONTENT.endingTitle}
              </h1>
              <p className="text-sm sm:text-base text-[#343434]/85 font-semibold">
                {INTRO_CONTENT.endingSubtitle}
              </p>
            </div>
          </div>

          {/* Live Hand-Drawn Certificate Preview (auto-filled with session name, title & stars) */}
          <div className="w-full max-w-lg rounded-2xl overflow-hidden border-2 border-[#343434]/25 shadow-sm bg-[#F8F7F2]">
            <canvas
              ref={certCanvasRef}
              className="block w-full h-auto"
              aria-label="شهادة التقدير المرسومة يدويًا"
            />
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center justify-center gap-3 w-full pt-1">
            <button
              type="button"
              onClick={handleDownload}
              className="sketch-btn px-6 py-3.5 min-h-[52px] bg-[#A8C9A0] hover:bg-[#97be8e] text-[#343434] text-base sm:text-lg font-bold flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-5 h-5 shrink-0" />
              <span>{downloaded ? 'تم تنزيل الشهادة!' : 'نزّل الشهادة'}</span>
            </button>

            <button
              type="button"
              onClick={onRestart}
              className="sketch-btn px-6 py-3.5 min-h-[52px] bg-[#F4D77A] hover:bg-[#f0ce63] text-[#343434] text-base sm:text-lg font-bold cursor-pointer whitespace-nowrap"
            >
              نلعب تاني
            </button>

            <button
              type="button"
              onClick={onReplayAudio}
              className="sketch-btn px-4 py-3.5 min-h-[52px] bg-white hover:bg-[#7FA9C9]/25 text-[#343434] text-sm font-bold flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              <span>اسمع النهاية</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
