import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Flag,
  Hand,
  Loader2,
  MessageCircle,
  Search,
  Sparkles,
  Star,
} from 'lucide-react';
import {
  BELL_STAR_X,
  CAT_STAR_X,
  COURAGE_STAR_POS,
  ChoiceId,
  ChoiceOption,
  HeroPoseKey,
  INTRO_CONTENT,
  LUCK_STAR_POS,
  PATH_PROPS,
  PLATFORMS,
  PathPropItem,
  SCENES,
  STARS,
  SceneDefinition,
  SceneId,
  StarId,
  TOTAL_STARS,
  TREE_STAR_X,
  WORLD_CONFIG,
} from '../data/storyData';
import { LoadedGameAssets } from '../engine/assetLoader';
import { audioManager } from '../engine/audioManager';
import {
  InteractivePropState,
  Particle,
  WorldCanvasRenderer,
} from '../engine/canvasRenderer';
import {
  WorldMemory,
  applyChoiceToMemory,
  collectStarInMemory,
  stepAtmosphereLerp,
} from '../engine/worldState';
import { DialogueOverlay } from './DialogueOverlay';

interface GameViewportProps {
  playerName: string;
  assets: LoadedGameAssets;
  memory: WorldMemory;
  showIntroHint: boolean;
  isPaused: boolean;
  onTogglePause: () => void;
  onDismissIntroHint: () => void;
  onMemoryChange: (next: WorldMemory) => void;
  onReplayDialogue: () => void;
  onReachEnding: () => void;
}

const MAX_WALK_SPEED = 230;
const MAX_DRIVE_SPEED = 490;
const WALK_ANIM_FPS = 7.5;
const JUMP_VELOCITY = 640;
const GRAVITY = 1450;

const CAT_X = PATH_PROPS.find((p) => p.id === 'cat')?.x ?? 1220;
const TREE_X = PATH_PROPS.find((p) => p.id === 'tree')?.x ?? 1580;
const BALL_INIT_X = PATH_PROPS.find((p) => p.id === 'ball')?.x ?? 2880;
const BELL_X = PATH_PROPS.find((p) => p.id === 'bell')?.x ?? 3780;
const FLOWERS_X = PATH_PROPS.find((p) => p.id === 'flowers')?.x ?? 4460;

function findSupportingPlatform(x: number, jumpY: number): number {
  for (const p of PLATFORMS) {
    if (Math.abs(x - p.x) <= p.width * 0.5 + 8 && Math.abs(jumpY - p.y) <= 5) {
      return p.y;
    }
  }
  return 0;
}

function getMissingStarWorldX(starId: StarId, mem: WorldMemory, props: InteractivePropState): number {
  if (starId === 'star_loyalty') {
    return mem.hasLostCar ? WORLD_CONFIG.sadChildX : WORLD_CONFIG.lostCarX;
  }
  if (starId === 'star_explorer' && props.treeSearchStep === 2) return TREE_STAR_X;
  if (starId === 'star_cuteness' && props.cutenessStarDropped) return CAT_STAR_X;
  if (starId === 'star_curiosity' && props.curiosityStarDropped) return BELL_STAR_X;
  const def = STARS.find((s) => s.id === starId);
  return def?.defaultHintX ?? WORLD_CONFIG.heroStartX;
}

export function GameViewport({
  playerName,
  assets,
  memory,
  showIntroHint,
  isPaused,
  onTogglePause,
  onDismissIntroHint,
  onMemoryChange,
  onReplayDialogue,
  onReachEnding,
}: GameViewportProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<WorldCanvasRenderer>(new WorldCanvasRenderer());

  const simRef = useRef({
    heroX: WORLD_CONFIG.heroStartX,
    heroVx: 0,
    jumpY: 0,
    jumpVy: 0,
    jumpElapsed: 0,
    jumpLandTimer: 0,
    squashX: 1,
    squashY: 1,
    facing: 1 as 1 | -1,
    isWalking: false,
    walkAnimTimer: 0,
    idleTimer: 0,
    isDrivingCar: false,
    isCarMoving: false,
    pose: 'side_standing' as HeroPoseKey,
    poseOverride: 'waving' as HeroPoseKey | null,
    poseOverrideTimer: 2.6,
    greetedApproachIds: new Set<SceneId>(),
    targetX: null as number | null,
    heldLeft: false,
    heldRight: false,
    cameraX: WORLD_CONFIG.heroStartX + 90,
    cameraY: 0,
    viewportWidth: 960,
    groundYRatio: 0.68,
    time: 0,
    endingTriggered: false,
    parachuteActive: false,
    cloud4ParachuteUsedThisClimb: false,
    windActive: false,
    revealTimestamps: {} as Partial<Record<SceneId, number>>,
    particles: [] as Particle[],
    propsState: {
      catJoyTimer: 0,
      catPetsCount: 0,
      cutenessStarDropped: false,
      treeShakeTimer: 0,
      treeSearchStep: 0,
      explorerStarY: 135,
      explorerStarVy: 0,
      ballY: 0,
      ballX: BALL_INIT_X,
      bellSwing: 0,
      bellRingsCount: 0,
      curiosityStarDropped: false,
      flowersBloomed: false,
    } as InteractivePropState,
    ballVy: 0,
    ballVx: 0,
  });

  const memoryRef = useRef<WorldMemory>(memory);
  useEffect(() => {
    memoryRef.current = memory;
  }, [memory]);

  const [activeScene, setActiveScene] = useState<SceneDefinition | null>(null);
  const [nearbyScene, setNearbyScene] = useState<SceneDefinition | null>(null);
  const [nearbyProp, setNearbyProp] = useState<PathPropItem | null>(null);
  const [nearSadChild, setNearSadChild] = useState(false);
  const [isDrivingUi, setIsDrivingUi] = useState(false);
  const [treeSearching, setTreeSearching] = useState(false);
  const [treeSearchStepUi, setTreeSearchStepUi] = useState<0 | 1 | 2>(0);
  const [endingConfirmOpen, setEndingConfirmOpen] = useState(false);
  const [offscreenHintDir, setOffscreenHintDir] = useState<{ left: boolean; right: boolean }>({
    left: false,
    right: false,
  });

  const [toastMessage, setToastMessage] = useState<{
    title: string;
    subtitle?: string;
  } | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const treeTimerRef = useRef<number | null>(null);
  const scenePoseTimerRef = useRef<number | null>(null);

  const activeSceneRef = useRef<SceneDefinition | null>(null);
  useEffect(() => {
    activeSceneRef.current = activeScene;
  }, [activeScene]);

  const endingConfirmRef = useRef(false);
  useEffect(() => {
    endingConfirmRef.current = endingConfirmOpen;
  }, [endingConfirmOpen]);

  const isPausedRef = useRef(isPaused);
  useEffect(() => {
    isPausedRef.current = isPaused;
    if (isPaused) {
      simRef.current.heldLeft = false;
      simRef.current.heldRight = false;
      simRef.current.heroVx = 0;
    }
  }, [isPaused]);

  const canvasMetricsRef = useRef({
    width: typeof window !== 'undefined' ? window.innerWidth : 960,
    height: typeof window !== 'undefined' ? window.innerHeight : 640,
    isMobileViewport:
      typeof window !== 'undefined'
        ? window.innerWidth < 768 || navigator.maxTouchPoints > 0
        : false,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const syncMetrics = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        canvasMetricsRef.current = {
          width: rect.width,
          height: rect.height,
          isMobileViewport: rect.width < 768 || navigator.maxTouchPoints > 0,
        };
      }
    };

    syncMetrics();
    const ro =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(syncMetrics) : null;
    ro?.observe(canvas);
    window.addEventListener('resize', syncMetrics);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', syncMetrics);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      if (treeTimerRef.current !== null) window.clearTimeout(treeTimerRef.current);
      if (scenePoseTimerRef.current !== null) window.clearTimeout(scenePoseTimerRef.current);
      audioManager.stopWindLoop();
      audioManager.stopCarLoop();
    };
  }, []);

  const showToast = useCallback((title: string, subtitle?: string, durationMs = 3600) => {
    setToastMessage({ title, subtitle });
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, durationMs);
  }, []);

  const spawnParticles = useCallback(
    (
      x: number,
      y: number,
      count: number,
      colors: string[],
      kind: Particle['kind'],
      speed = 95
    ) => {
      const list = simRef.current.particles;
      const MAX_PARTICLES = canvasMetricsRef.current.isMobileViewport ? 42 : 65;
      for (let i = 0; i < count; i++) {
        if (list.length >= MAX_PARTICLES) {
          list.shift();
        }
        const angle = -Math.PI * 0.15 - Math.random() * Math.PI * 0.7;
        const mag = speed * (0.45 + Math.random() * 0.75);
        list.push({
          x: x + (Math.random() - 0.5) * 18,
          y: y + (Math.random() - 0.5) * 10,
          vx: Math.cos(angle) * mag,
          vy: Math.sin(angle) * mag - (kind === 'heart' ? 35 : 0),
          life: 0.65 + Math.random() * 0.45,
          maxLife: 1.0,
          size: kind === 'heart' ? 12 : 7 + Math.random() * 5,
          color: colors[i % colors.length],
          kind,
        });
      }
    },
    []
  );

  const awardWorldStar = useCallback(
    (
      starId: StarId,
      x: number,
      y: number,
      sfxKey: 'star' | 'triadSuccess',
      customTitle?: string,
      customSub?: string
    ) => {
      const mem = memoryRef.current;
      if (mem.collectedStarIds.includes(starId)) return;

      const starDef = STARS.find((s) => s.id === starId);
      const updated = collectStarInMemory(mem, starId);
      memoryRef.current = updated;
      onMemoryChange(updated);

      audioManager.playSfx(sfxKey);
      spawnParticles(
        x,
        -y,
        14,
        [starDef?.color ?? '#F4D77A', '#F4D77A', '#FFFFFF'],
        'star',
        130
      );

      if (!simRef.current.isDrivingCar) {
        simRef.current.poseOverride = 'happy';
        simRef.current.poseOverrideTimer = 1.65;
        simRef.current.idleTimer = 0;
      }

      showToast(
        customTitle ?? `حصلت على ${starDef?.name ?? 'نجمة جديدة'}!`,
        customSub ?? starDef?.shortNote
      );
    },
    [onMemoryChange, showToast, spawnParticles]
  );

  const triggerJump = useCallback(() => {
    if (activeSceneRef.current || endingConfirmRef.current || isPausedRef.current) return;
    const sim = simRef.current;
    if (sim.isDrivingCar) return;
    const floorY = findSupportingPlatform(sim.heroX, sim.jumpY);
    const isGrounded = sim.jumpVy === 0 && (sim.jumpY <= 2 || floorY > 0);
    if (isGrounded) {
      audioManager.unlock();
      onDismissIntroHint();
      sim.idleTimer = 0;
      sim.poseOverride = null;
      sim.poseOverrideTimer = 0;
      sim.jumpElapsed = 0;
      sim.jumpLandTimer = 0;
      sim.jumpVy = JUMP_VELOCITY;
      sim.squashX = 0.88;
      sim.squashY = 1.14;
      audioManager.playSfx('jump');
      spawnParticles(sim.heroX, -sim.jumpY - 4, 5, ['#B9B6AE', '#F4D77A'], 'circle', 65);
    }
  }, [onDismissIntroHint, spawnParticles]);

  const handleTreeSearch = useCallback(() => {
    const sim = simRef.current;
    if (sim.propsState.treeSearchStep >= 2 || treeSearching) return;

    audioManager.unlock();
    onDismissIntroHint();
    sim.idleTimer = 0;
    audioManager.playSfx('bush');

    if (sim.propsState.treeSearchStep === 0) {
      sim.propsState.treeShakeTimer = 2.0;
      setTreeSearching(true);
      spawnParticles(TREE_X, -120, 7, ['#A8C9A0', '#B9B6AE'], 'circle', 75);

      if (treeTimerRef.current !== null) window.clearTimeout(treeTimerRef.current);
      treeTimerRef.current = window.setTimeout(() => {
        simRef.current.propsState.treeSearchStep = 1;
        setTreeSearchStepUi(1);
        setTreeSearching(false);
        showToast('في حاجة بتلمع جوا الشجرة!', 'اضغط «ابحث تاني» عشان تنزل النجمة');
      }, 2000);
    } else if (sim.propsState.treeSearchStep === 1) {
      sim.propsState.treeShakeTimer = 1.2;
      sim.propsState.treeSearchStep = 2;
      setTreeSearchStepUi(2);
      sim.propsState.explorerStarY = 135;
      sim.propsState.explorerStarVy = 120;
      audioManager.playSfx('star');
      spawnParticles(TREE_STAR_X, -135, 10, ['#A8C9A0', '#F4D77A'], 'star', 100);
      showToast('النجمة وقعت جنب الشجرة!', 'امشي ناحيتها وخدها');
    }
  }, [onDismissIntroHint, showToast, spawnParticles, treeSearching]);

  const triggerPropInteraction = useCallback(
    (propId: PathPropItem['id']) => {
      const sim = simRef.current;
      audioManager.unlock();
      onDismissIntroHint();
      sim.idleTimer = 0;

      if (propId === 'cat') {
        sim.propsState.catJoyTimer = 1.4;
        sim.propsState.catPetsCount += 1;
        audioManager.playSfx('catMeow');
        spawnParticles(CAT_X, -48, 7, ['#E8AEB5', '#F4D77A'], 'heart', 85);

        if (sim.propsState.catPetsCount < 3) {
          showToast(`مياو! القطة فرحانة (${sim.propsState.catPetsCount}/٣)`, 'طبطب عليها كمان!');
        } else if (!sim.propsState.cutenessStarDropped) {
          sim.propsState.cutenessStarDropped = true;
          spawnParticles(CAT_STAR_X, -42, 12, ['#E8AEB5', '#F4D77A'], 'star', 110);
          showToast('القطة بتشكرك!', 'ظهرت نجمة اللطافة قدامك، خدها!');
        }
      } else if (propId === 'tree') {
        handleTreeSearch();
      } else if (propId === 'ball') {
        sim.ballVy = 430;
        sim.ballVx = sim.heroX <= sim.propsState.ballX ? 110 : -110;
        audioManager.playSfx('ball');
        spawnParticles(sim.propsState.ballX, -15, 5, ['#7FA9C9', '#F4D77A'], 'circle', 75);
      } else if (propId === 'bell') {
        sim.propsState.bellSwing = 1.0;
        sim.propsState.bellRingsCount += 1;
        audioManager.playSfx('bell');
        spawnParticles(BELL_X, -55, 7, ['#F4D77A', '#7FA9C9'], 'star', 85);

        if (sim.propsState.bellRingsCount === 1) {
          showToast('رنّه تاني، يمكن في حاجة مستخبية');
        } else if (!sim.propsState.curiosityStarDropped) {
          sim.propsState.curiosityStarDropped = true;
          spawnParticles(BELL_STAR_X, -44, 12, ['#F4D77A', '#7FA9C9'], 'star', 110);
          showToast('طلعت نجمة الفضول!', 'امشي ناحيتها وخدها');
        }
      } else if (propId === 'flowers') {
        sim.propsState.flowersBloomed = true;
        audioManager.playSfx('select');
        spawnParticles(FLOWERS_X, -24, 9, ['#E8AEB5', '#F4D77A', '#A8C9A0'], 'circle', 110);
      }
    },
    [handleTreeSearch, onDismissIntroHint, showToast, spawnParticles]
  );

  const handleSadChildInteraction = useCallback(() => {
    const mem = memoryRef.current;
    audioManager.unlock();
    onDismissIntroHint();
    simRef.current.idleTimer = 0;

    if (mem.returnedCar) return;

    if (!mem.hasLostCar) {
      audioManager.playSfx('question');
      showToast(
        'ممكن تدور لي على عربيتي؟',
        'ارجع لبداية الطريق خالص ناحية الشمال وهتلاقيها!'
      );
      return;
    }

    const withCarReturned: WorldMemory = {
      ...mem,
      returnedCar: true,
    };
    const finalMem = collectStarInMemory(withCarReturned, 'star_loyalty');
    memoryRef.current = finalMem;
    onMemoryChange(finalMem);

    audioManager.playSfx('triadSuccess');
    spawnParticles(WORLD_CONFIG.sadChildX, -95, 18, ['#7FA9C9', '#F4D77A', '#E8AEB5'], 'star', 145);
    showToast('دي آخر نجمة يا بطل!', 'أخدت نجمة المساعدة والوفاء');
  }, [onDismissIntroHint, onMemoryChange, showToast, spawnParticles]);

  const tryFinishAtBoard = useCallback(() => {
    const sim = simRef.current;
    if (sim.endingTriggered || endingConfirmRef.current) return;

    sim.heldLeft = false;
    sim.heldRight = false;
    sim.targetX = null;

    audioManager.stopWindLoop();
    audioManager.stopCarLoop();
    const starsCount = memoryRef.current.collectedStarIds.length;
    if (starsCount >= TOTAL_STARS) {
      sim.endingTriggered = true;
      onReachEnding();
    } else {
      audioManager.playSfx('question');
      setEndingConfirmOpen(true);
    }
  }, [onReachEnding]);

  const openScene = useCallback(
    (scene: SceneDefinition) => {
      const sim = simRef.current;
      sim.isWalking = false;
      sim.heroVx = 0;
      sim.targetX = null;
      sim.heldLeft = false;
      sim.heldRight = false;
      sim.idleTimer = 0;
      sim.poseOverride = null;
      sim.poseOverrideTimer = 0;
      sim.facing = scene.worldX >= sim.heroX ? 1 : -1;
      sim.pose = 'surprised';

      if (scenePoseTimerRef.current !== null) {
        window.clearTimeout(scenePoseTimerRef.current);
      }
      scenePoseTimerRef.current = window.setTimeout(() => {
        if (activeSceneRef.current?.id === scene.id && simRef.current.pose === 'surprised') {
          simRef.current.pose = 'confused';
        }
      }, 650);

      if (sim.isDrivingCar) {
        audioManager.stopCarLoop();
      }
      onDismissIntroHint();
      audioManager.playSfx('question');
      setActiveScene(scene);

      const alreadyRevealed = Boolean(memoryRef.current.choices[scene.id]);
      if (alreadyRevealed) {
        audioManager.stopDialogue();
        audioManager.setActiveDialogueKey(scene.hiddenAudioKey);
      } else {
        void audioManager.playDialogue(scene.hiddenAudioKey);
      }
    },
    [onDismissIntroHint]
  );

  // Keyboard movement, jump & pause handlers
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (!activeSceneRef.current && !endingConfirmRef.current && !isPausedRef.current) {
          e.preventDefault();
          onTogglePause();
        }
        return;
      }
      if (activeSceneRef.current || endingConfirmRef.current || isPausedRef.current) return;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        simRef.current.heldRight = true;
        simRef.current.targetX = null;
        simRef.current.idleTimer = 0;
        onDismissIntroHint();
      } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        simRef.current.heldLeft = true;
        simRef.current.targetX = null;
        simRef.current.idleTimer = 0;
        onDismissIntroHint();
      } else if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        triggerJump();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        simRef.current.heldRight = false;
      } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        simRef.current.heldLeft = false;
      }
    };

    const clearHeld = () => {
      simRef.current.heldLeft = false;
      simRef.current.heldRight = false;
    };

    const onVisibilityChange = () => {
      if (document.hidden) clearHeld();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearHeld);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearHeld);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [onDismissIntroHint, onTogglePause, triggerJump]);

  // Main 60fps Simulation Loop
  useEffect(() => {
    let rafId = 0;
    let lastNow = performance.now();

    const loop = (now: number) => {
      const dt = Math.min((now - lastNow) / 1000, 0.05);
      lastNow = now;

      const sim = simRef.current;
      const mem = memoryRef.current;
      const dialogueOpen = activeSceneRef.current !== null;
      const gamePaused = isPausedRef.current;
      const paused = dialogueOpen || endingConfirmRef.current || gamePaused;
      const simDt = gamePaused ? 0 : dt;
      sim.time += simDt;

      stepAtmosphereLerp(mem, simDt);

      // Squash & stretch recovery
      sim.squashX += (1 - sim.squashX) * Math.min(1, simDt * 12);
      sim.squashY += (1 - sim.squashY) * Math.min(1, simDt * 12);

      // Jump landing settle timer & pose timer
      if (sim.jumpLandTimer > 0) {
        sim.jumpLandTimer = Math.max(0, sim.jumpLandTimer - simDt);
      }
      if (sim.poseOverrideTimer > 0) {
        sim.poseOverrideTimer = Math.max(0, sim.poseOverrideTimer - simDt);
        if (sim.poseOverrideTimer <= 0) {
          sim.poseOverride = null;
        }
      }

      // Vertical & Parachute Physics (only run gravity when genuinely airborne and unpaused!)
      const prevJumpY = sim.jumpY;
      const groundedPlatformY =
        !sim.isDrivingCar && sim.jumpVy === 0 && sim.jumpY > 0
          ? findSupportingPlatform(sim.heroX, sim.jumpY)
          : 0;

      if (!gamePaused && !sim.isDrivingCar && sim.jumpY > 0 && sim.jumpVy === 0 && groundedPlatformY === 0) {
        sim.jumpVy = -30;
      }

      const isAirborne =
        !sim.isDrivingCar && (sim.jumpVy !== 0 || (sim.jumpY > 0 && groundedPlatformY === 0));

      if (!gamePaused && isAirborne) {
        sim.jumpElapsed += dt;
        sim.jumpY += sim.jumpVy * dt;
        sim.jumpVy -= GRAVITY * dt;

        // Gentle hand-drawn parachute descent after collecting Courage star
        if (sim.parachuteActive && sim.jumpVy < -72) {
          sim.jumpVy = -72;
        }

        let landedOnPlatform = false;
        if (sim.jumpVy <= 0 && !sim.parachuteActive) {
          for (const p of PLATFORMS) {
            if (
              Math.abs(sim.heroX - p.x) <= p.width * 0.5 + 8 &&
              prevJumpY >= p.y - 6 &&
              sim.jumpY <= p.y
            ) {
              sim.jumpY = p.y;
              sim.jumpVy = 0;
              sim.jumpLandTimer = 0.13;
              sim.squashX = 1.12;
              sim.squashY = 0.88;
              if (p.id !== 'plat_cloud_4') {
                sim.cloud4ParachuteUsedThisClimb = false;
              }
              spawnParticles(
                sim.heroX,
                -p.y - 2,
                4,
                [p.inClouds ? '#FFFFFF' : p.accentColor],
                'circle',
                48
              );
              landedOnPlatform = true;

              // Start high-altitude wind gust sound when reaching cloud 2+ and climbing upward
              if (
                (p.id === 'plat_cloud_2' ||
                  p.id === 'plat_cloud_3' ||
                  p.id === 'plat_cloud_4') &&
                !sim.windActive
              ) {
                sim.windActive = true;
                audioManager.startWindLoop();
              }
              break;
            }
          }
        }

        if (!landedOnPlatform && sim.jumpY <= 0) {
          sim.jumpY = 0;
          sim.jumpVy = 0;
          sim.jumpLandTimer = 0.13;
          sim.parachuteActive = false;
          sim.cloud4ParachuteUsedThisClimb = false;
          if (sim.windActive) {
            sim.windActive = false;
            audioManager.stopWindLoop();
          }
          sim.squashX = 1.14;
          sim.squashY = 0.86;
          spawnParticles(sim.heroX, -2, 4, ['#B9B6AE'], 'circle', 50);
        }
      }

      // Interactive Props & Dropped Star Physics
      if (!gamePaused) {
        if (sim.propsState.catJoyTimer > 0) {
          sim.propsState.catJoyTimer = Math.max(0, sim.propsState.catJoyTimer - dt);
        }
        if (sim.propsState.treeShakeTimer > 0) {
          sim.propsState.treeShakeTimer = Math.max(0, sim.propsState.treeShakeTimer - dt);
        }
        if (sim.propsState.bellSwing > 0) {
          sim.propsState.bellSwing = Math.max(0, sim.propsState.bellSwing - dt * 0.7);
        }
        if (sim.propsState.treeSearchStep === 2 && sim.propsState.explorerStarY > 26) {
          sim.propsState.explorerStarY += sim.propsState.explorerStarVy * dt;
          sim.propsState.explorerStarVy -= 920 * dt;
          if (sim.propsState.explorerStarY <= 26) {
            sim.propsState.explorerStarY = 26;
            sim.propsState.explorerStarVy = 0;
          }
        }
        if (sim.propsState.ballY > 0 || sim.ballVy > 0 || Math.abs(sim.ballVx) > 1) {
          sim.propsState.ballY += sim.ballVy * dt;
          sim.ballVy -= 1150 * dt;
          sim.propsState.ballX = Math.max(
            BALL_INIT_X - 160,
            Math.min(BALL_INIT_X + 160, sim.propsState.ballX + sim.ballVx * dt)
          );
          sim.ballVx *= Math.pow(0.25, dt);
          if (sim.propsState.ballY <= 0) {
            sim.propsState.ballY = 0;
            if (Math.abs(sim.ballVy) > 95) {
              sim.ballVy = -sim.ballVy * 0.55;
            } else {
              sim.ballVy = 0;
            }
          }
        }

        // Particles update
        for (let i = sim.particles.length - 1; i >= 0; i--) {
          const p = sim.particles[i];
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          if (p.kind !== 'heart') {
            p.vy += 220 * dt;
          }
          p.life -= dt;
          if (p.life <= 0) {
            sim.particles.splice(i, 1);
          }
        }
      }

      // Horizontal Movement & World Triggers
      if (!paused) {
        let desiredDir = 0;
        if (sim.heldRight && !sim.heldLeft) desiredDir = 1;
        else if (sim.heldLeft && !sim.heldRight) desiredDir = -1;
        else if (sim.targetX !== null) {
          const diff = sim.targetX - sim.heroX;
          if (Math.abs(diff) <= 10) {
            sim.targetX = null;
          } else {
            desiredDir = diff > 0 ? 1 : -1;
          }
        }

        const maxSpeed = sim.isDrivingCar ? MAX_DRIVE_SPEED : MAX_WALK_SPEED;
        const accel = sim.isDrivingCar ? 15 : 12;
        const targetVx = desiredDir * maxSpeed;
        sim.heroVx += (targetVx - sim.heroVx) * Math.min(1, dt * accel);

        if (Math.abs(sim.heroVx) > 14) {
          sim.idleTimer = 0;
          if (desiredDir !== 0) {
            sim.facing = desiredDir as 1 | -1;
          }
          const step = sim.heroVx * dt;
          sim.heroX = Math.max(
            WORLD_CONFIG.minX,
            Math.min(WORLD_CONFIG.endingBoardX + 45, sim.heroX + step)
          );
          if (sim.isDrivingCar) {
            sim.isWalking = false;
            sim.isCarMoving = true;
            sim.walkAnimTimer = 0;
          } else {
            sim.isWalking = true;
            sim.isCarMoving = false;
            sim.walkAnimTimer += dt;
            if (sim.poseOverride) {
              sim.poseOverride = null;
              sim.poseOverrideTimer = 0;
            }
          }
        } else {
          sim.heroVx = 0;
          sim.isWalking = false;
          sim.isCarMoving = false;
          sim.walkAnimTimer = 0;
          sim.pose = 'side_standing';
          if (
            !sim.isDrivingCar &&
            !isAirborne &&
            sim.jumpLandTimer <= 0 &&
            !sim.poseOverride
          ) {
            sim.idleTimer += dt;
          }
        }

        const heroCenterY = sim.jumpY + 75;

        // 1. Reaching top Cloud 4 opens hand-drawn parachute automatically every climb!
        const reachedTopCloud =
          !sim.isDrivingCar &&
          Math.abs(sim.heroX - COURAGE_STAR_POS.x) <= 82 &&
          (sim.jumpY >= 488 || Math.abs(heroCenterY - COURAGE_STAR_POS.y) < 68);

        if (reachedTopCloud && !sim.parachuteActive && !sim.cloud4ParachuteUsedThisClimb) {
          sim.cloud4ParachuteUsedThisClimb = true;
          sim.parachuteActive = true;
          sim.jumpY = Math.max(sim.jumpY, 507);
          sim.jumpVy = Math.max(sim.jumpVy, 95);
          audioManager.playSfx('parachuteOpen');
          spawnParticles(
            sim.heroX,
            -sim.jumpY - 12,
            10,
            ['#FFFFFF', '#F4D77A', '#7FA9C9'],
            'circle',
            95
          );
        }

        // First-time arrival at Cloud 4 also awards the Courage Star
        if (reachedTopCloud && !mem.collectedStarIds.includes('star_courage')) {
          awardWorldStar(
            'star_courage',
            COURAGE_STAR_POS.x,
            COURAGE_STAR_POS.y,
            'triadSuccess',
            'مبروك! دي الشجاعة، حاولت تطلع لفوق',
            'حصلت على نجمة الشجاعة!'
          );
        }

        // 2. Collect Luck Star lying on the ground
        if (
          !mem.collectedStarIds.includes('star_luck') &&
          Math.abs(sim.heroX - LUCK_STAR_POS.x) < 46 &&
          Math.abs(heroCenterY - LUCK_STAR_POS.y) < 75
        ) {
          awardWorldStar('star_luck', LUCK_STAR_POS.x, LUCK_STAR_POS.y, 'star');
        }

        // 3. Collect Explorer Star dropped from Mystery Tree
        if (
          sim.propsState.treeSearchStep === 2 &&
          !mem.collectedStarIds.includes('star_explorer') &&
          Math.abs(sim.heroX - TREE_STAR_X) < 44 &&
          Math.abs(heroCenterY - sim.propsState.explorerStarY) < 75
        ) {
          awardWorldStar(
            'star_explorer',
            TREE_STAR_X,
            sim.propsState.explorerStarY,
            'triadSuccess'
          );
        }

        // 4. Collect Cuteness Star dropped by Cat after 3 pets
        if (
          sim.propsState.cutenessStarDropped &&
          !mem.collectedStarIds.includes('star_cuteness') &&
          Math.abs(sim.heroX - CAT_STAR_X) < 44 &&
          Math.abs(heroCenterY - 42) < 75
        ) {
          awardWorldStar('star_cuteness', CAT_STAR_X, 42, 'star');
        }

        // 5. Collect Curiosity Star dropped by Bell after 2 rings
        if (
          sim.propsState.curiosityStarDropped &&
          !mem.collectedStarIds.includes('star_curiosity') &&
          Math.abs(sim.heroX - BELL_STAR_X) < 44 &&
          Math.abs(heroCenterY - 44) < 75
        ) {
          awardWorldStar('star_curiosity', BELL_STAR_X, 44, 'star');
        }

        // 6. Pick up Lost Toy Car at far left -> transforms into real drivable Car!
        if (
          !mem.hasLostCar &&
          Math.abs(sim.heroX - WORLD_CONFIG.lostCarX) < 55 &&
          sim.jumpY < 55
        ) {
          const updatedCar: WorldMemory = { ...mem, hasLostCar: true };
          memoryRef.current = updatedCar;
          onMemoryChange(updatedCar);

          sim.isDrivingCar = true;
          setIsDrivingUi(true);
          sim.facing = 1;
          sim.jumpY = 0;
          sim.jumpVy = 0;
          sim.jumpLandTimer = 0;
          sim.idleTimer = 0;
          sim.poseOverride = null;
          sim.poseOverrideTimer = 0;

          audioManager.playSfx('select');
          audioManager.startCarLoop();
          spawnParticles(
            WORLD_CONFIG.lostCarX,
            -28,
            20,
            ['#F4D77A', '#7FA9C9', '#FFFFFF'],
            'star',
            150
          );
          showToast(
            'العربية بتتحول!',
            'يلا سوق العربية يمين لحد الطفل الحزين!'
          );
        }

        // 6b. Driving right until reaching the 4th Sad Child -> completes car quest & stops to idle
        if (
          sim.isDrivingCar &&
          !mem.returnedCar &&
          Math.abs(sim.heroX - WORLD_CONFIG.sadChildX) <= 105
        ) {
          sim.isDrivingCar = false;
          sim.isCarMoving = false;
          setIsDrivingUi(false);
          sim.heroVx = 0;
          sim.heldLeft = false;
          sim.heldRight = false;
          sim.targetX = null;
          sim.idleTimer = 0;
          sim.pose = 'side_standing';
          sim.poseOverride = 'happy';
          sim.poseOverrideTimer = 1.9;
          audioManager.stopCarLoop();

          const withCarReturned: WorldMemory = {
            ...mem,
            returnedCar: true,
          };
          const finalMem = collectStarInMemory(withCarReturned, 'star_loyalty');
          memoryRef.current = finalMem;
          onMemoryChange(finalMem);

          audioManager.playSfx('triadSuccess');
          spawnParticles(
            WORLD_CONFIG.sadChildX,
            -95,
            18,
            ['#7FA9C9', '#F4D77A', '#E8AEB5'],
            'star',
            145
          );
          showToast('دي آخر نجمة يا بطل!', 'وصلت العربية وأخدت نجمة المساعدة والوفاء');
        }

        // 7. Proximity to 3 main NPCs + first approach surprised look
        let foundNearby: SceneDefinition | null = null;
        for (const scene of SCENES) {
          const dist = Math.abs(sim.heroX - scene.worldX);
          if (
            !sim.isDrivingCar &&
            dist <= 185 &&
            !mem.choices[scene.id] &&
            !sim.greetedApproachIds.has(scene.id)
          ) {
            sim.greetedApproachIds.add(scene.id);
            sim.poseOverride = 'surprised';
            sim.poseOverrideTimer = 0.85;
            sim.idleTimer = 0;
          }
          if (dist <= WORLD_CONFIG.interactDistance) {
            foundNearby = scene;
            break;
          }
        }
        setNearbyScene((prev) => (prev?.id === foundNearby?.id ? prev : foundNearby));

        // 8. Proximity to 4th Sad Child (lost car quest)
        const isNearSad =
          !mem.returnedCar && Math.abs(sim.heroX - WORLD_CONFIG.sadChildX) <= 115;
        setNearSadChild((prev) => (prev === isNearSad ? prev : isNearSad));

        // 9. Proximity to Interactive Path Props
        let foundProp: PathPropItem | null = null;
        for (const prop of PATH_PROPS) {
          const propX = prop.id === 'ball' ? sim.propsState.ballX : prop.x;
          if (Math.abs(sim.heroX - propX) <= 90) {
            if (prop.id === 'tree' && sim.propsState.treeSearchStep >= 2) continue;
            foundProp = prop;
            break;
          }
        }
        setNearbyProp((prev) => (prev?.id === foundProp?.id ? prev : foundProp));

        // 10. Off-screen directional hints when showMissingHints is enabled
        if (mem.showMissingHints) {
          const halfView = sim.viewportWidth * 0.45;
          let hasLeft = false;
          let hasRight = false;
          for (const s of STARS) {
            if (mem.collectedStarIds.includes(s.id)) continue;
            const wx = getMissingStarWorldX(s.id, mem, sim.propsState);
            if (wx < sim.cameraX - halfView) hasLeft = true;
            if (wx > sim.cameraX + halfView) hasRight = true;
          }
          setOffscreenHintDir((prev) =>
            prev.left === hasLeft && prev.right === hasRight
              ? prev
              : { left: hasLeft, right: hasRight }
          );
        } else {
          setOffscreenHintDir((prev) =>
            !prev.left && !prev.right ? prev : { left: false, right: false }
          );
        }

        // 11. End of Journey Board trigger (far right)
        if (
          sim.heroX >= WORLD_CONFIG.endingBoardX - 55 &&
          !sim.endingTriggered &&
          !endingConfirmRef.current
        ) {
          tryFinishAtBoard();
        }
      }

      // Camera tracking (horizontal + smooth upward climb follow)
      const targetCamX = activeSceneRef.current
        ? (sim.heroX + activeSceneRef.current.worldX) / 2
        : sim.heroX + sim.facing * 75;
      const clampedCam = Math.max(240, Math.min(WORLD_CONFIG.width - 240, targetCamX));
      sim.cameraX += (clampedCam - sim.cameraX) * Math.min(1, dt * 5.2);

      const { width: viewW, height: viewH, isMobileViewport } = canvasMetricsRef.current;
      const isShortScreen = viewH < 520;
      const camThreshold = sim.parachuteActive
        ? isShortScreen
          ? 24
          : 72
        : isShortScreen
        ? 55
        : 110;
      const targetCamY = Math.max(0, sim.jumpY - camThreshold);
      sim.cameraY += (targetCamY - sim.cameraY) * Math.min(1, dt * 4.5);

      // Render Canvas (uses ResizeObserver-cached dimensions to avoid per-frame layout reads)
      const canvas = canvasRef.current;
      if (canvas && viewW > 0 && viewH > 0) {
        sim.viewportWidth = viewW;
        const isPortraitOrSmall = viewH > viewW || viewH < 620;
        const desiredGroundRatio = dialogueOpen
          ? isPortraitOrSmall
            ? 0.41
            : 0.46
          : isPortraitOrSmall
          ? 0.65
          : 0.72;
        sim.groundYRatio += (desiredGroundRatio - sim.groundYRatio) * Math.min(1, dt * 7);

        const dpr = Math.min(window.devicePixelRatio || 1, isMobileViewport ? 1.5 : 2);
        const pixelW = Math.round(viewW * dpr);
        const pixelH = Math.round(viewH * dpr);
        if (canvas.width !== pixelW || canvas.height !== pixelH) {
          canvas.width = pixelW;
          canvas.height = pixelH;
        }

        const ctx = canvas.getContext('2d');
        if (ctx) {
          let jumpFrameIndex: 0 | 1 | 2 | 3 | null = null;
          if (!sim.isDrivingCar) {
            const standingOnPlatform =
              sim.jumpVy === 0 &&
              sim.jumpY > 0 &&
              findSupportingPlatform(sim.heroX, sim.jumpY) > 0;
            if ((sim.jumpVy !== 0 || (sim.jumpY > 0 && !standingOnPlatform))) {
              if (sim.jumpElapsed < 0.085 || sim.jumpVy > JUMP_VELOCITY * 0.62) {
                jumpFrameIndex = 0;
              } else if (sim.jumpVy > 110) {
                jumpFrameIndex = 1;
              } else if (sim.jumpVy >= -180 || sim.parachuteActive) {
                jumpFrameIndex = 2;
              } else {
                jumpFrameIndex = 3;
              }
            } else if (sim.jumpLandTimer > 0 && !sim.isWalking) {
              jumpFrameIndex = 3;
            }
          }

          const idleStage: 'stand' | 'standstill' | 'relax' =
            sim.idleTimer >= 120
              ? 'relax'
              : sim.idleTimer >= 30
              ? 'standstill'
              : 'stand';

          const walkFrameIndex = Math.floor(sim.walkAnimTimer * WALK_ANIM_FPS) % 8;
          const activePose: HeroPoseKey = dialogueOpen
            ? sim.pose
            : sim.poseOverride ?? 'side_standing';

          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          rendererRef.current.render(ctx, viewW, viewH, assets, {
            hero: {
              x: sim.heroX,
              jumpY: sim.jumpY,
              squashX: sim.squashX,
              squashY: sim.squashY,
              facing: sim.facing,
              isWalking: sim.isWalking,
              walkFrameIndex,
              jumpFrameIndex,
              idleStage,
              isDrivingCar: sim.isDrivingCar,
              isCarMoving: sim.isCarMoving,
              pose: activePose,
              targetX: sim.targetX,
              parachuteActive: sim.parachuteActive,
            },
            memory: mem,
            activeSceneId: activeSceneRef.current?.id ?? null,
            dialogueOpen,
            nearbySceneId: null,
            revealTimestamps: sim.revealTimestamps,
            particles: sim.particles,
            propsState: sim.propsState,
            time: sim.time,
            cameraX: sim.cameraX,
            cameraY: sim.cameraY,
            groundYRatio: sim.groundYRatio,
            isMobileViewport,
          });
        }
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [
    assets,
    awardWorldStar,
    onMemoryChange,
    showToast,
    spawnParticles,
    tryFinishAtBoard,
  ]);

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (activeScene || endingConfirmOpen || isPaused) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    audioManager.unlock();
    onDismissIntroHint();

    const rect = canvas.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;
    const sim = simRef.current;
    const { worldX, worldY } = rendererRef.current.screenToWorld(
      clickX,
      clickY,
      rect.width,
      rect.height,
      sim.cameraX,
      sim.cameraY,
      sim.groundYRatio
    );

    // 1. Tap interactive path prop (cat, mystery tree, ball, bell, flowers)
    for (const prop of PATH_PROPS) {
      const px = prop.id === 'ball' ? sim.propsState.ballX : prop.x;
      const topHit = prop.id === 'tree' ? -210 : -115;
      if (
        Math.abs(worldX - px) < 60 &&
        worldY > topHit &&
        worldY < 30 &&
        Math.abs(sim.heroX - px) <= 135
      ) {
        triggerPropInteraction(prop.id);
        return;
      }
    }

    // 2. Tap nearby 4th sad child
    if (
      !memoryRef.current.returnedCar &&
      Math.abs(worldX - WORLD_CONFIG.sadChildX) < 60 &&
      worldY > -195 &&
      worldY < 25 &&
      Math.abs(sim.heroX - WORLD_CONFIG.sadChildX) <= 145
    ) {
      handleSadChildInteraction();
      return;
    }

    // 3. Tap nearby End of Journey board
    if (
      Math.abs(worldX - WORLD_CONFIG.endingBoardX) < 65 &&
      worldY > -195 &&
      worldY < 25 &&
      Math.abs(sim.heroX - WORLD_CONFIG.endingBoardX) <= 135
    ) {
      tryFinishAtBoard();
      return;
    }

    // 4. Tap directly on a nearby NPC
    for (const scene of SCENES) {
      if (
        Math.abs(worldX - scene.worldX) < 58 &&
        worldY > -210 &&
        worldY < 25 &&
        Math.abs(sim.heroX - scene.worldX) <= WORLD_CONFIG.interactDistance + 40
      ) {
        openScene(scene);
        return;
      }
    }
  };

  const handleThinkingStart = useCallback(() => {
    if (simRef.current.pose === 'confused' || simRef.current.pose === 'surprised') {
      simRef.current.pose = 'thinking';
    }
  }, []);

  const handleSelectChoice = (choice: ChoiceOption) => {
    if (!activeScene) return;
    if (scenePoseTimerRef.current !== null) {
      window.clearTimeout(scenePoseTimerRef.current);
      scenePoseTimerRef.current = null;
    }
    simRef.current.pose = choice.heroReactionPose;

    if (!choice.isAccepted) {
      return;
    }

    if (simRef.current.revealTimestamps[activeScene.id] === undefined) {
      simRef.current.revealTimestamps[activeScene.id] = simRef.current.time;
    }

    const { nextMemory, newlyAwardedStars } = applyChoiceToMemory(
      memoryRef.current,
      activeScene.id,
      choice.id
    );
    memoryRef.current = nextMemory;
    onMemoryChange(nextMemory);
    spawnParticles(activeScene.worldX, -95, 14, [choice.accentColor, '#F4D77A'], 'star', 140);

    if (newlyAwardedStars.length > 0) {
      audioManager.playSfx('star');
      if (newlyAwardedStars.includes('star_problem_solver')) {
        showToast('أخدت نجمة حلّال المشاكل!', 'ساعدت كل الأطفال الثلاثة بلطفك!');
      } else {
        const starDef = STARS.find((s) => s.id === newlyAwardedStars[0]);
        if (starDef) {
          showToast(`حصلت على ${starDef.name}!`);
        }
      }
    }
  };

  const handleContinueAfterOutcome = () => {
    if (!activeScene) return;
    if (scenePoseTimerRef.current !== null) {
      window.clearTimeout(scenePoseTimerRef.current);
      scenePoseTimerRef.current = null;
    }
    audioManager.playSfx('select');
    audioManager.stopDialogue();

    setActiveScene(null);
    simRef.current.pose = 'side_standing';
    simRef.current.idleTimer = 0;
    if (simRef.current.isDrivingCar) {
      audioManager.startCarLoop();
    }
  };

  const handleCloseTemporary = () => {
    if (!activeScene) return;
    if (scenePoseTimerRef.current !== null) {
      window.clearTimeout(scenePoseTimerRef.current);
      scenePoseTimerRef.current = null;
    }
    simRef.current.pose = 'side_standing';
    simRef.current.idleTimer = 0;
    audioManager.stopDialogue();
    setActiveScene(null);
    if (simRef.current.isDrivingCar) {
      audioManager.startCarLoop();
    }
  };

  const handleConfirmFinishYes = () => {
    audioManager.playSfx('select');
    setEndingConfirmOpen(false);
    simRef.current.endingTriggered = true;
    onReachEnding();
  };

  const handleConfirmFinishNo = () => {
    audioManager.playSfx('select');
    setEndingConfirmOpen(false);
    simRef.current.heroX = WORLD_CONFIG.endingBoardX - 135;
    simRef.current.targetX = null;
    const withHints: WorldMemory = {
      ...memoryRef.current,
      showMissingHints: true,
    };
    memoryRef.current = withHints;
    onMemoryChange(withHints);
    showToast('اتبع أسهم «جرب هنا»!', 'هتلاقي كل النجوم اللي لسه ناقصة');
  };

  const isNearbyNpcHidden = nearbyScene ? !memory.choices[nearbyScene.id] : false;
  const missingStarsCount = Math.max(0, TOTAL_STARS - memory.collectedStarIds.length);

  return (
    <div className="relative w-full h-full overflow-hidden select-none">
      <canvas
        ref={canvasRef}
        onPointerDown={handleCanvasPointerDown}
        className="block w-full h-full touch-none"
      />

      {/* Personalized First Welcome Greeting Banner */}
      {showIntroHint && !activeScene && !endingConfirmOpen && (
        <div
          dir="rtl"
          className="pointer-events-none fixed inset-x-0 top-[max(4rem,calc(env(safe-area-inset-top)+3.5rem))] sm:top-20 z-20 flex justify-center px-3 sm:px-4"
        >
          <div className="pointer-events-auto sketch-border max-w-md bg-[#F8F7F2]/95 px-3.5 sm:px-4 py-2 sm:py-2.5 text-center">
            <p className="text-xs sm:text-base font-bold text-[#343434] leading-snug">
              أهلاً يا {playerName}! {INTRO_CONTENT.subtitle}
            </p>
          </div>
        </div>
      )}

      {/* Celebratory Toast (Stars, Clues, Courage, Lost Car) */}
      {toastMessage && !activeScene && !endingConfirmOpen && (
        <div
          dir="rtl"
          className="pointer-events-none fixed inset-x-0 top-[max(4rem,calc(env(safe-area-inset-top)+3.5rem))] sm:top-20 z-20 flex justify-center px-3 sm:px-4"
        >
          <div className="sketch-border max-w-md bg-[#F4D77A]/96 px-3.5 sm:px-4 py-2 sm:py-2.5 text-center flex items-center gap-2.5">
            <Star className="w-5 h-5 fill-[#FFFFFF] text-[#343434] shrink-0" />
            <div className="text-right">
              <p className="text-sm sm:text-base font-extrabold text-[#343434] leading-snug">
                {toastMessage.title}
              </p>
              {toastMessage.subtitle && (
                <p className="text-xs font-semibold text-[#343434]/85 leading-snug">
                  {toastMessage.subtitle}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Off-screen Missing Star Edge Hints when player chose to keep searching */}
      {memory.showMissingHints && !activeScene && !endingConfirmOpen && (
        <>
          {offscreenHintDir.left && (
            <div className="pointer-events-none fixed left-3 top-1/2 -translate-y-1/2 z-20">
              <div className="sketch-border bg-[#F4D77A]/95 px-3 py-1.5 text-xs sm:text-sm font-extrabold text-[#343434] animate-bounce">
                ◀ جرب هنا
              </div>
            </div>
          )}
          {offscreenHintDir.right && (
            <div className="pointer-events-none fixed right-3 top-1/2 -translate-y-1/2 z-20">
              <div className="sketch-border bg-[#F4D77A]/95 px-3 py-1.5 text-xs sm:text-sm font-extrabold text-[#343434] animate-bounce">
                جرب هنا ▶
              </div>
            </div>
          )}
        </>
      )}

      {/* Hidden NPC Hint + Explicit Tap-to-Talk Button */}
      {!activeScene && !endingConfirmOpen && nearbyScene && (
        <div
          dir="rtl"
          className="pointer-events-none fixed inset-x-0 bottom-[max(5.25rem,calc(env(safe-area-inset-bottom)+4.75rem))] sm:bottom-24 z-20 flex flex-col items-center gap-1.5 sm:gap-2 px-3 sm:px-4"
        >
          {isNearbyNpcHidden && (
            <div className="sketch-border bg-[#F8F7F2]/96 px-3.5 sm:px-4 py-1 sm:py-1.5 text-xs sm:text-sm font-bold text-[#343434]">
              {nearbyScene.hiddenHint}
            </div>
          )}
          <button
            type="button"
            onClick={() => openScene(nearbyScene)}
            className="pointer-events-auto sketch-btn px-4 sm:px-5 py-2.5 sm:py-3 min-h-[46px] sm:min-h-[50px] bg-[#F4D77A] hover:bg-[#f0ce63] text-[#343434] text-sm sm:text-base font-bold flex items-center gap-2 cursor-pointer"
          >
            <MessageCircle className="w-4 h-4 shrink-0" />
            <span>
              {isNearbyNpcHidden
                ? `اضغط عشان تكلمه: ${nearbyScene.title}`
                : `نتكلم تاني: ${nearbyScene.title}`}
            </span>
          </button>
        </div>
      )}

      {/* 4th Sad Child Lost Car Button */}
      {!activeScene && !endingConfirmOpen && !nearbyScene && nearSadChild && (
        <div
          dir="rtl"
          className="pointer-events-none fixed inset-x-0 bottom-[max(5.25rem,calc(env(safe-area-inset-bottom)+4.75rem))] sm:bottom-24 z-20 flex justify-center px-3 sm:px-4"
        >
          <button
            type="button"
            onClick={handleSadChildInteraction}
            className={`pointer-events-auto sketch-btn px-5 py-2.5 sm:py-3 min-h-[46px] sm:min-h-[50px] text-[#343434] text-sm sm:text-base font-bold flex items-center gap-2 cursor-pointer ${
              memory.hasLostCar
                ? 'bg-[#A8C9A0] hover:bg-[#97be8e]'
                : 'bg-[#7FA9C9]/90 hover:bg-[#7FA9C9]'
            }`}
          >
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>
              {memory.hasLostCar ? 'ادّي الطفل عربيته' : 'اسأل الطفل الحزين'}
            </span>
          </button>
        </div>
      )}

      {/* Interactive Path Prop Button (Cat, Mystery Tree, Ball, Bell, Flowers) */}
      {!activeScene && !endingConfirmOpen && !nearbyScene && !nearSadChild && nearbyProp && (
        <div
          dir="rtl"
          className="pointer-events-none fixed inset-x-0 bottom-[max(5.25rem,calc(env(safe-area-inset-bottom)+4.75rem))] sm:bottom-24 z-20 flex justify-center px-3 sm:px-4"
        >
          {nearbyProp.id === 'tree' ? (
            <button
              type="button"
              disabled={treeSearching}
              onClick={handleTreeSearch}
              className="pointer-events-auto sketch-btn px-5 py-2.5 min-h-[48px] bg-[#A8C9A0]/95 hover:bg-[#97be8e] disabled:opacity-90 text-[#343434] text-sm font-bold flex items-center gap-2 cursor-pointer disabled:cursor-wait"
            >
              {treeSearching ? (
                <>
                  <Loader2 className="w-4 h-4 shrink-0 animate-spin" />
                  <span>جاري البحث في الشجرة...</span>
                </>
              ) : (
                <>
                  <Search className="w-4 h-4 shrink-0" />
                  <span>{treeSearchStepUi === 1 ? 'ابحث تاني' : 'ابحث في الشجرة'}</span>
                </>
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => triggerPropInteraction(nearbyProp.id)}
              className="pointer-events-auto sketch-btn px-5 py-2.5 min-h-[46px] bg-[#E8AEB5]/90 hover:bg-[#E8AEB5] text-[#343434] text-sm font-bold flex items-center gap-2 cursor-pointer"
            >
              <Hand className="w-4 h-4 shrink-0" />
              <span>
                {nearbyProp.id === 'cat'
                  ? 'طبطب على القطة'
                  : nearbyProp.id === 'ball'
                  ? 'نطّط الكورة'
                  : nearbyProp.id === 'bell'
                  ? 'رِن الجرس'
                  : 'فتّح الزهور'}
              </span>
            </button>
          )}
        </div>
      )}

      {/* Movement + Jump Controls */}
      {!activeScene && !endingConfirmOpen && (
        <div
          dir="ltr"
          className="pointer-events-none fixed inset-x-0 bottom-[max(0.75rem,env(safe-area-inset-bottom))] sm:bottom-6 z-20 flex items-center justify-between px-3 sm:px-8"
        >
          <div className="flex items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              aria-label="امشي شمال"
              onContextMenu={(e) => e.preventDefault()}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture?.(e.pointerId);
                audioManager.unlock();
                onDismissIntroHint();
                simRef.current.heldLeft = true;
                simRef.current.targetX = null;
                simRef.current.idleTimer = 0;
              }}
              onPointerUp={(e) => {
                if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
                  e.currentTarget.releasePointerCapture(e.pointerId);
                }
                simRef.current.heldLeft = false;
              }}
              onPointerCancel={() => {
                simRef.current.heldLeft = false;
              }}
              className="pointer-events-auto sketch-btn w-14 h-14 sm:w-16 sm:h-16 bg-[#F8F7F2]/94 hover:bg-[#7FA9C9]/25 flex items-center justify-center text-[#343434] cursor-pointer touch-none select-none"
            >
              <ChevronLeft className="w-7 h-7" />
            </button>

            <button
              type="button"
              aria-label="امشي يمين"
              onContextMenu={(e) => e.preventDefault()}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture?.(e.pointerId);
                audioManager.unlock();
                onDismissIntroHint();
                simRef.current.heldRight = true;
                simRef.current.targetX = null;
                simRef.current.idleTimer = 0;
              }}
              onPointerUp={(e) => {
                if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
                  e.currentTarget.releasePointerCapture(e.pointerId);
                }
                simRef.current.heldRight = false;
              }}
              onPointerCancel={() => {
                simRef.current.heldRight = false;
              }}
              className="pointer-events-auto sketch-btn w-14 h-14 sm:w-16 sm:h-16 bg-[#F8F7F2]/94 hover:bg-[#F4D77A]/35 flex items-center justify-center text-[#343434] cursor-pointer touch-none select-none"
            >
              <ChevronRight className="w-7 h-7" />
            </button>
          </div>

          <button
            type="button"
            aria-label="نُط"
            disabled={isDrivingUi}
            onContextMenu={(e) => e.preventDefault()}
            onPointerDown={triggerJump}
            className={`pointer-events-auto sketch-btn px-4 sm:px-5 h-14 sm:h-16 flex items-center gap-1.5 text-[#343434] font-bold text-base touch-none select-none ${
              isDrivingUi
                ? 'bg-[#B9B6AE]/45 opacity-45 cursor-not-allowed'
                : 'bg-[#F4D77A]/95 hover:bg-[#f0ce63] cursor-pointer'
            }`}
          >
            <ArrowUp className="w-5 h-5 shrink-0" />
            <span>نُط</span>
          </button>
        </div>
      )}

      {/* Missing Stars Confirmation Modal at End of Journey Board */}
      {endingConfirmOpen && (
        <div
          dir="rtl"
          className="fixed inset-0 z-30 flex items-center justify-center bg-[#343434]/35 px-4"
        >
          <div className="sketch-border max-w-md w-full bg-[#F8F7F2] px-6 py-6 flex flex-col items-center text-center gap-4">
            <div className="w-14 h-14 rounded-full bg-[#F4D77A]/70 border-2 border-[#343434] flex items-center justify-center">
              <Flag className="w-7 h-7 text-[#343434]" />
            </div>
            <h2 className="font-display-ar text-xl sm:text-2xl font-extrabold text-[#343434]">
              متأكد يا {playerName}؟
            </h2>
            <p className="text-sm sm:text-base font-bold text-[#343434]/85 leading-relaxed">
              لسه ناقص {missingStarsCount} نجوم مخبية في الطريق. تحب ننهي اللعبة دلوقتي ولا ترجع تدور عليهم؟
            </p>
            <div className="flex flex-col sm:flex-row gap-3 w-full pt-1">
              <button
                type="button"
                onClick={handleConfirmFinishNo}
                className="sketch-btn flex-1 min-h-[48px] px-4 py-2.5 bg-[#A8C9A0] hover:bg-[#97be8e] text-[#343434] font-extrabold text-sm sm:text-base cursor-pointer"
              >
                لا، هرجع أدور
              </button>
              <button
                type="button"
                onClick={handleConfirmFinishYes}
                className="sketch-btn flex-1 min-h-[48px] px-4 py-2.5 bg-white hover:bg-[#F4D77A]/40 text-[#343434] font-bold text-sm sm:text-base cursor-pointer"
              >
                نعم، ننهي الرحلة
              </button>
            </div>
          </div>
        </div>
      )}

      {activeScene && (
        <DialogueOverlay
          scene={activeScene}
          playerName={playerName}
          previousChoiceId={memory.choices[activeScene.id] as ChoiceId | null}
          onSelectChoice={handleSelectChoice}
          onThinkingStart={handleThinkingStart}
          onReplayAudio={onReplayDialogue}
          onContinue={handleContinueAfterOutcome}
          onCloseTemporary={handleCloseTemporary}
        />
      )}
    </div>
  );
}
