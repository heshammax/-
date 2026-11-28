import { HeroPoseKey, SceneId } from '../data/storyData';

export type WalkFrameKey =
  | 'walk_01'
  | 'walk_02'
  | 'walk_03'
  | 'walk_04'
  | 'walk_05'
  | 'walk_06'
  | 'walk_07'
  | 'walk_08';

export type JumpFrameKey = 'jump_1' | 'jump_2' | 'jump_3' | 'jump_4';

export type HeroSpriteKey = HeroPoseKey | WalkFrameKey | JumpFrameKey;

const HERO_ASSET_PATHS: Record<HeroSpriteKey, string> = {
  front_standing: '/assets/aistudio/Standstill_88665e84.png',
  side_standing: '/assets/aistudio/Stand_991c1ddd.png',
  walk_01: '/assets/aistudio/Walk_1_2b4b00bf.png',
  walk_02: '/assets/aistudio/Walk_2_8a0011c4.png',
  walk_03: '/assets/aistudio/Walk_3_781e0f8a.png',
  walk_04: '/assets/aistudio/Walk_4_aaba9214.png',
  walk_05: '/assets/aistudio/Walk_5_da7126ed.png',
  walk_06: '/assets/aistudio/Walk_6_c016da9b.png',
  walk_07: '/assets/aistudio/Walk_7_dece3310.png',
  walk_08: '/assets/aistudio/Walk_8_dd4a0418.png',
  jump_1: '/assets/aistudio/jump_1_c2f1000a.png',
  jump_2: '/assets/aistudio/jump_2_c1e87ae4.png',
  jump_3: '/assets/aistudio/jump_3_on_air_bdf93f3d.png',
  jump_4: '/assets/aistudio/jump_4_8cc25770.png',
  happy: '/assets/aistudio/happy_9499a44f.png',
  sad: '/assets/aistudio/sad_58270041.png',
  surprised: '/assets/aistudio/impressed_44ced10b.png',
  confused: '/assets/aistudio/confused_765e8d4a.png',
  thinking: '/assets/aistudio/think_8cd08039.png',
  calm: '/assets/aistudio/relax_f912ea8d.png',
  waving: '/assets/aistudio/main_character_bf70c886.png',
};

const CAR_ASSET_PATHS = {
  toyCar: '/assets/aistudio/toy_car_cb62dd49.png',
  realCar: '/assets/aistudio/Car_f2bb321c.png',
};

const CERTIFICATE_ASSET_PATHS = {
  tenStars: '/assets/aistudio/cer_10_cfc4626b.png',
  regular: '/assets/aistudio/cer_ee38397a.png',
};

export const WALK_FRAME_KEYS: WalkFrameKey[] = [
  'walk_01',
  'walk_02',
  'walk_03',
  'walk_04',
  'walk_05',
  'walk_06',
  'walk_07',
  'walk_08',
];

export const JUMP_FRAME_KEYS: JumpFrameKey[] = [
  'jump_1',
  'jump_2',
  'jump_3',
  'jump_4',
];

export interface SpriteMetrics {
  /** Center X of the character's head/torso in source image pixels */
  anchorX: number;
  /** Lowest solid foot pixel Y in source image pixels (ignoring faint ground shadow) */
  footBottomY: number;
  /** Solid character height (footBottomY - topHeadY) for scale matching */
  bodyHeight: number;
}

export interface CarMetrics {
  anchorX: number;
  wheelBottomY: number;
  widthSpan: number;
}

export interface LoadedGameAssets {
  hero: Partial<Record<HeroSpriteKey, HTMLImageElement>>;
  heroMetrics: Partial<Record<HeroSpriteKey, SpriteMetrics>>;
  walkRefBodyHeight: number;
  jumpRefBodyHeight: number;
  toyCar?: HTMLImageElement;
  toyCarMetrics?: CarMetrics;
  realCar?: HTMLImageElement;
  realCarMetrics?: CarMetrics;
  certificateTen?: HTMLImageElement;
  certificateRegular?: HTMLImageElement;
  npcs: Partial<Record<SceneId, HTMLImageElement>>;
  ready: boolean;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function computeSpriteMetrics(
  img: HTMLImageElement,
  isBodyMeasured: boolean,
  lockWhiteHeadCenter = false
): SpriteMetrics {
  const fallback: SpriteMetrics = {
    anchorX: img.width / 2,
    footBottomY: img.height - 4,
    bodyHeight: img.height,
  };

  try {
    const c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    if (!ctx) return fallback;
    ctx.drawImage(img, 0, 0);
    const { data } = ctx.getImageData(0, 0, img.width, img.height);

    let topY = img.height;
    let footBottomY = img.height - 4;

    // Scan from top to find top of character (solid alpha > 160)
    for (let y = 0; y < img.height; y++) {
      let rowHits = 0;
      for (let x = 0; x < img.width; x++) {
        if (data[(y * img.width + x) * 4 + 3] > 160) rowHits++;
      }
      if (rowHits >= 3) {
        topY = y;
        break;
      }
    }

    // Scan from bottom upward to find real solid shoe sole (ignoring faint drop shadow)
    const minFootScanY = Math.floor(img.height * 0.52);
    for (let y = img.height - 1; y >= minFootScanY; y--) {
      let darkHits = 0;
      for (let x = 0; x < img.width; x++) {
        const idx = (y * img.width + x) * 4;
        const a = data[idx + 3];
        const lum = data[idx] + data[idx + 1] + data[idx + 2];
        if (a > 175 && lum < 240) {
          darkHits++;
        }
      }
      if (darkHits >= 4) {
        footBottomY = y + 1;
        break;
      }
    }

    // Measure horizontal center of the head (white head interior for walk frames ignores scarf swing)
    const headStartY = Math.max(0, isBodyMeasured ? topY : Math.floor(img.height * 0.08));
    const headEndY = Math.min(
      img.height,
      Math.floor(headStartY + (footBottomY - headStartY) * (lockWhiteHeadCenter ? 0.45 : 0.42))
    );
    let whiteSumX = 0;
    let whiteCountX = 0;
    let sumX = 0;
    let countX = 0;

    for (let y = headStartY; y < headEndY; y++) {
      for (let x = 0; x < img.width; x++) {
        const idx = (y * img.width + x) * 4;
        const a = data[idx + 3];
        if (a > 130) {
          sumX += x;
          countX++;
          if (
            lockWhiteHeadCenter &&
            a > 200 &&
            data[idx] > 220 &&
            data[idx + 1] > 220 &&
            data[idx + 2] > 220
          ) {
            whiteSumX += x;
            whiteCountX++;
          }
        }
      }
    }

    const anchorX =
      lockWhiteHeadCenter && whiteCountX > 40
        ? whiteSumX / whiteCountX
        : countX > 20
        ? sumX / countX
        : img.width / 2;
    const bodyHeight = Math.max(80, footBottomY - topY);

    return { anchorX, footBottomY, bodyHeight };
  } catch {
    return fallback;
  }
}

function computeCarMetrics(img: HTMLImageElement): CarMetrics {
  const fallback: CarMetrics = {
    anchorX: img.width / 2,
    wheelBottomY: img.height - 4,
    widthSpan: img.width,
  };

  try {
    const c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    if (!ctx) return fallback;
    ctx.drawImage(img, 0, 0);
    const { data } = ctx.getImageData(0, 0, img.width, img.height);

    let minX = img.width;
    let maxX = 0;
    let wheelBottomY = img.height - 4;

    for (let y = 0; y < img.height; y++) {
      for (let x = 0; x < img.width; x++) {
        const a = data[(y * img.width + x) * 4 + 3];
        if (a > 160) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          wheelBottomY = y + 1;
        }
      }
    }

    const widthSpan = Math.max(40, maxX - minX + 1);
    const anchorX = minX <= maxX ? (minX + maxX) / 2 : img.width / 2;
    return { anchorX, wheelBottomY, widthSpan };
  } catch {
    return fallback;
  }
}

export async function preloadGameAssets(): Promise<LoadedGameAssets> {
  const hero: Partial<Record<HeroSpriteKey, HTMLImageElement>> = {};
  const heroMetrics: Partial<Record<HeroSpriteKey, SpriteMetrics>> = {};
  const npcs: Partial<Record<SceneId, HTMLImageElement>> = {};

  const heroEntries = Object.entries(HERO_ASSET_PATHS) as [HeroSpriteKey, string][];

  const [toyCarImg, realCarImg, certTenImg, certRegularImg] = await Promise.all([
    loadImage(CAR_ASSET_PATHS.toyCar),
    loadImage(CAR_ASSET_PATHS.realCar),
    loadImage(CERTIFICATE_ASSET_PATHS.tenStars),
    loadImage(CERTIFICATE_ASSET_PATHS.regular),
    ...heroEntries.map(async ([key, src]) => {
      const img = await loadImage(src);
      if (img) {
        hero[key] = img;
        const isWalk = key.startsWith('walk_');
        const isBodyMeasured =
          isWalk ||
          key.startsWith('jump_') ||
          key === 'side_standing' ||
          key === 'front_standing';
        heroMetrics[key] = computeSpriteMetrics(img, isBodyMeasured, isWalk);
      }
    }),
  ]);

  let walkSum = 0;
  let walkCount = 0;
  for (const wk of WALK_FRAME_KEYS) {
    const m = heroMetrics[wk];
    if (m) {
      walkSum += m.bodyHeight;
      walkCount++;
    }
  }
  const walkRefBodyHeight = walkCount > 0 ? walkSum / walkCount : 105;

  let jumpSum = 0;
  let jumpCount = 0;
  for (const jk of JUMP_FRAME_KEYS) {
    const m = heroMetrics[jk];
    if (m) {
      jumpSum += m.bodyHeight;
      jumpCount++;
    }
  }
  const jumpRefBodyHeight = jumpCount > 0 ? jumpSum / jumpCount : 178;

  try {
    const res = await fetch('/assets/characters/manifest.json');
    if (res.ok) {
      const manifest = (await res.json()) as Partial<Record<SceneId, string | null>>;
      const npcEntries = Object.entries(manifest) as [SceneId, string | null][];
      await Promise.all(
        npcEntries.map(async ([sceneId, path]) => {
          if (typeof path === 'string' && path.trim().length > 0) {
            const img = await loadImage(path);
            if (img) {
              npcs[sceneId] = img;
            }
          }
        })
      );
    }
  } catch {
    // Fallback hand-drawn Canvas NPCs are used automatically
  }

  return {
    hero,
    heroMetrics,
    walkRefBodyHeight,
    jumpRefBodyHeight,
    toyCar: toyCarImg ?? undefined,
    toyCarMetrics: toyCarImg ? computeCarMetrics(toyCarImg) : undefined,
    realCar: realCarImg ?? undefined,
    realCarMetrics: realCarImg ? computeCarMetrics(realCarImg) : undefined,
    certificateTen: certTenImg ?? undefined,
    certificateRegular: certRegularImg ?? undefined,
    npcs,
    ready: true,
  };
}
