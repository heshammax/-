import { useCallback, useEffect, useState } from 'react';
import {
  INTRO_CONTENT,
  SCENES,
  TOTAL_STARS,
} from './data/storyData';
import { LoadedGameAssets, preloadGameAssets } from './engine/assetLoader';
import { audioManager } from './engine/audioManager';
import {
  WorldMemory,
  countCompletedScenes,
  createInitialWorldMemory,
} from './engine/worldState';
import { AudioControls } from './components/AudioControls';
import { EndingScreen } from './components/EndingScreen';
import { GameViewport } from './components/GameViewport';
import { PauseModal } from './components/PauseModal';
import { TitleScreen } from './components/TitleScreen';

type GamePhase = 'TITLE' | 'PLAYING' | 'ENDING';

export default function App() {
  const [phase, setPhase] = useState<GamePhase>('TITLE');
  // Session-only player name (never stored or sent anywhere)
  const [playerName, setPlayerName] = useState('');
  const [assets, setAssets] = useState<LoadedGameAssets>({
    hero: {},
    heroMetrics: {},
    walkRefBodyHeight: 105,
    jumpRefBodyHeight: 178,
    npcs: {},
    ready: false,
  });
  const [memory, setMemory] = useState<WorldMemory>(() => createInitialWorldMemory());
  const [showIntroHint, setShowIntroHint] = useState(true);
  const [isPaused, setIsPaused] = useState(false);
  const [gameSessionKey, setGameSessionKey] = useState(0);

  const [musicEnabled, setMusicEnabled] = useState(true);
  const [musicVolume, setMusicVolume] = useState(0.1);
  const [narratorEnabled, setNarratorEnabled] = useState(true);
  const [narratorVolume, setNarratorVolume] = useState(0.8);
  const [isDialoguePlaying, setIsDialoguePlaying] = useState(false);

  useEffect(() => {
    let active = true;
    void preloadGameAssets().then((loaded) => {
      if (active) {
        setAssets(loaded);
      }
    });

    audioManager.setDialogueListener((playing) => {
      setIsDialoguePlaying(playing);
    });

    return () => {
      active = false;
      audioManager.destroy();
    };
  }, []);

  const handleStartGame = useCallback((enteredName: string, wantNarrator: boolean) => {
    const cleanName = enteredName.trim();
    if (!cleanName) return;

    audioManager.unlock();
    audioManager.setGamePaused(false);
    audioManager.stopWindLoop();
    audioManager.stopCarLoop();
    audioManager.stopApplauseClip();
    audioManager.playSfx('select');
    setNarratorEnabled(wantNarrator);
    audioManager.setNarratorEnabled(wantNarrator);
    setPlayerName(cleanName);
    setMemory(createInitialWorldMemory());
    setShowIntroHint(true);
    setIsPaused(false);
    setGameSessionKey((k) => k + 1);
    setPhase('PLAYING');
    void audioManager.playDialogue(INTRO_CONTENT.introAudioKey);
  }, []);

  const handleReachEnding = useCallback(() => {
    audioManager.setGamePaused(false);
    audioManager.stopWindLoop();
    audioManager.stopCarLoop();
    setIsPaused(false);
    setPhase('ENDING');
    void audioManager.playEndingSequence(INTRO_CONTENT.endingAudioKey, 3);
  }, []);

  const handleRestart = useCallback(() => {
    audioManager.setGamePaused(false);
    audioManager.stopWindLoop();
    audioManager.stopCarLoop();
    audioManager.stopApplauseClip();
    audioManager.playSfx('select');
    audioManager.stopDialogue();
    setMemory(createInitialWorldMemory());
    setShowIntroHint(true);
    setIsPaused(false);
    setGameSessionKey((k) => k + 1);
    setPhase('PLAYING');
    void audioManager.playDialogue(INTRO_CONTENT.introAudioKey);
  }, []);

  const handleOpenPause = useCallback(() => {
    if (phase !== 'PLAYING') return;
    audioManager.playSfx('select');
    audioManager.setGamePaused(true);
    setIsPaused(true);
  }, [phase]);

  const handleResumePause = useCallback(() => {
    audioManager.playSfx('select');
    audioManager.setGamePaused(false);
    setIsPaused(false);
  }, []);

  const handleTogglePause = useCallback(() => {
    setIsPaused((prev) => {
      const next = !prev;
      audioManager.playSfx('select');
      audioManager.setGamePaused(next);
      return next;
    });
  }, []);

  const handleReturnToTitle = useCallback(() => {
    audioManager.setGamePaused(false);
    audioManager.stopWindLoop();
    audioManager.stopCarLoop();
    audioManager.stopApplauseClip();
    audioManager.stopDialogue();
    audioManager.playSfx('select');
    setIsPaused(false);
    setMemory(createInitialWorldMemory());
    setPhase('TITLE');
  }, []);

  const handleToggleMusic = useCallback(() => {
    audioManager.unlock();
    const next = !musicEnabled;
    setMusicEnabled(next);
    audioManager.setMusicEnabled(next);
  }, [musicEnabled]);

  const handleMusicVolumeChange = useCallback(
    (val: number) => {
      audioManager.unlock();
      setMusicVolume(val);
      if (val > 0 && !musicEnabled) {
        setMusicEnabled(true);
        audioManager.setMusicEnabled(true);
      }
      audioManager.setMusicVolume(val);
    },
    [musicEnabled]
  );

  const handleToggleNarrator = useCallback(() => {
    audioManager.unlock();
    const next = !narratorEnabled;
    setNarratorEnabled(next);
    audioManager.setNarratorEnabled(next);
  }, [narratorEnabled]);

  const handleNarratorVolumeChange = useCallback(
    (val: number) => {
      audioManager.unlock();
      setNarratorVolume(val);
      if (val > 0 && !narratorEnabled) {
        setNarratorEnabled(true);
        audioManager.setNarratorEnabled(true);
      }
      audioManager.setNarratorVolume(val);
    },
    [narratorEnabled]
  );

  const handleReplayDialogue = useCallback(() => {
    void audioManager.replayDialogue();
  }, []);

  return (
    <main className="relative w-full h-[100dvh] bg-[#F8F7F2] text-[#343434] overflow-hidden">
      {phase === 'TITLE' && (
        <TitleScreen
          onStart={handleStartGame}
          assetsReady={assets.ready}
          initialNarratorEnabled={narratorEnabled}
        />
      )}

      {phase !== 'TITLE' && (
        <AudioControls
          musicEnabled={musicEnabled}
          musicVolume={musicVolume}
          narratorEnabled={narratorEnabled}
          narratorVolume={narratorVolume}
          canReplay={true}
          isDialoguePlaying={isDialoguePlaying}
          completedCount={countCompletedScenes(memory)}
          totalScenes={SCENES.length}
          starsCount={memory.collectedStarIds.length}
          totalStars={TOTAL_STARS}
          showPauseButton={phase === 'PLAYING'}
          onOpenPause={handleOpenPause}
          onToggleMusic={handleToggleMusic}
          onMusicVolumeChange={handleMusicVolumeChange}
          onToggleNarrator={handleToggleNarrator}
          onNarratorVolumeChange={handleNarratorVolumeChange}
          onReplay={handleReplayDialogue}
        />
      )}

      {phase === 'PLAYING' && (
        <GameViewport
          key={gameSessionKey}
          playerName={playerName}
          assets={assets}
          memory={memory}
          showIntroHint={showIntroHint}
          isPaused={isPaused}
          onTogglePause={handleTogglePause}
          onDismissIntroHint={() => setShowIntroHint(false)}
          onMemoryChange={setMemory}
          onReplayDialogue={handleReplayDialogue}
          onReachEnding={handleReachEnding}
        />
      )}

      {phase === 'PLAYING' && isPaused && (
        <PauseModal
          musicEnabled={musicEnabled}
          musicVolume={musicVolume}
          narratorEnabled={narratorEnabled}
          narratorVolume={narratorVolume}
          onResume={handleResumePause}
          onRestart={handleRestart}
          onReturnToTitle={handleReturnToTitle}
          onToggleMusic={handleToggleMusic}
          onMusicVolumeChange={handleMusicVolumeChange}
          onToggleNarrator={handleToggleNarrator}
          onNarratorVolumeChange={handleNarratorVolumeChange}
        />
      )}

      {phase === 'ENDING' && (
        <EndingScreen
          playerName={playerName}
          memory={memory}
          assets={assets}
          onReplayAudio={handleReplayDialogue}
          onRestart={handleRestart}
        />
      )}
    </main>
  );
}
