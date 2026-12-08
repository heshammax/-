import {
  BELL_STAR_X,
  CAT_STAR_X,
  COURAGE_STAR_POS,
  HeroPoseKey,
  LUCK_STAR_POS,
  NpcMood,
  PATH_PROPS,
  PLATFORMS,
  SCENES,
  STARS,
  SceneDefinition,
  SceneId,
  StarId,
  TREE_STAR_X,
  WORLD_CONFIG,
} from '../data/storyData';
import {
  HeroSpriteKey,
  JUMP_FRAME_KEYS,
  LoadedGameAssets,
  WALK_FRAME_KEYS,
} from './assetLoader';
import { WorldAtmosphere, WorldMemory } from './worldState';

export interface Particle {
  x: number;
  y: number; // world Y (0 = ground, negative = up)
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  kind: 'circle' | 'heart' | 'star' | 'petal';
}

export interface InteractivePropState {
  catJoyTimer: number;
  catPetsCount: number;
  cutenessStarDropped: boolean;
  treeShakeTimer: number;
  treeSearchStep: 0 | 1 | 2; // 0=idle, 1=first searched, 2=dropped
  explorerStarY: number;
  explorerStarVy: number;
  ballY: number;
  ballX: number;
  bellSwing: number;
  bellRingsCount: number;
  curiosityStarDropped: boolean;
  flowersBloomed: boolean;
}

export interface HeroRenderState {
  x: number;
  jumpY: number; // >= 0 height above ground
  squashX: number;
  squashY: number;
  facing: 1 | -1;
  isWalking: boolean;
  walkFrameIndex: number;
  jumpFrameIndex: 0 | 1 | 2 | 3 | null;
  idleStage: 'stand' | 'standstill' | 'relax';
  isDrivingCar: boolean;
  isCarMoving: boolean;
  pose: HeroPoseKey;
  targetX: number | null;
  parachuteActive: boolean;
}

export interface RenderContextState {
  hero: HeroRenderState;
  memory: WorldMemory;
  activeSceneId: SceneId | null;
  dialogueOpen: boolean;
  nearbySceneId: SceneId | null;
  revealTimestamps: Partial<Record<SceneId, number>>;
  particles: Particle[];
  propsState: InteractivePropState;
  time: number;
  cameraX: number;
  cameraY: number;
  groundYRatio: number;
  isMobileViewport?: boolean;
}

const HERO_TARGET_BODY_HEIGHT = 158;
const NPC_WORLD_HEIGHT = 160;

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function rgba(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${clamp01(alpha).toFixed(3)})`;
}

function seeded(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

export class WorldCanvasRenderer {
  private paperPattern: CanvasPattern | null = null;
  private cachedSkyGrad: CanvasGradient | null = null;
  private cachedSkyKey = '';
  private cachedGroundGrad: CanvasGradient | null = null;
  private cachedGroundKey = '';

  private ensurePaperPattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
    if (this.paperPattern) return this.paperPattern;

    const tile = document.createElement('canvas');
    tile.width = 160;
    tile.height = 160;
    const tctx = tile.getContext('2d');
    if (!tctx) return null;

    tctx.fillStyle = '#F8F7F2';
    tctx.fillRect(0, 0, 160, 160);

    for (let i = 0; i < 180; i++) {
      const x = seeded(i * 3.1) * 160;
      const y = seeded(i * 7.3) * 160;
      const alpha = 0.018 + seeded(i * 11.7) * 0.022;
      tctx.fillStyle =
        i % 2 === 0 ? `rgba(185, 182, 174, ${alpha})` : `rgba(52, 52, 52, ${alpha * 0.45})`;
      tctx.fillRect(x, y, 1.5, 1.5);
    }

    this.paperPattern = ctx.createPattern(tile, 'repeat');
    return this.paperPattern;
  }

  private sketchLine(
    ctx: CanvasRenderingContext2D,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    seed: number,
    color = '#343434',
    width = 2.2
  ): void {
    const mx = (x1 + x2) / 2 + (seeded(seed) - 0.5) * 3;
    const my = (y1 + y2) / 2 + (seeded(seed + 1) - 0.5) * 3;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(mx, my, x2, y2);
    ctx.stroke();
    ctx.restore();
  }

  private sketchCircle(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    r: number,
    fill: string | null,
    stroke = '#343434',
    lineWidth = 2.4
  ): void {
    ctx.save();
    ctx.beginPath();
    const steps = 20;
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const wobble = 1 + (seeded(i * 2.7 + cx * 0.01) - 0.5) * 0.035;
      const px = cx + Math.cos(a) * r * wobble;
      const py = cy + Math.sin(a) * r * wobble;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (lineWidth > 0) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
    }
    ctx.restore();
  }

  public getViewportTransform(
    viewW: number,
    viewH: number,
    cameraX: number,
    cameraY: number,
    groundYRatio: number
  ): { zoom: number; groundScreenY: number; offsetX: number } {
    const isShort = viewH < 520;
    const baseZoom = Math.min(viewW / 640, viewH / (isShort ? 470 : 600));
    const minZoom = isShort ? 0.58 : 0.68;
    const zoom = Math.max(minZoom, Math.min(1.18, baseZoom));
    const groundScreenY = viewH * groundYRatio + cameraY * zoom;
    const offsetX = viewW * 0.5 - cameraX * zoom;
    return { zoom, groundScreenY, offsetX };
  }

  public screenToWorld(
    screenX: number,
    screenY: number,
    viewW: number,
    viewH: number,
    cameraX: number,
    cameraY: number,
    groundYRatio: number
  ): { worldX: number; worldY: number } {
    const { zoom, groundScreenY, offsetX } = this.getViewportTransform(
      viewW,
      viewH,
      cameraX,
      cameraY,
      groundYRatio
    );
    return {
      worldX: (screenX - offsetX) / zoom,
      worldY: (screenY - groundScreenY) / zoom,
    };
  }

  public render(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    assets: LoadedGameAssets,
    state: RenderContextState
  ): void {
    const atm = state.memory.currentAtmosphere;
    const { zoom, groundScreenY, offsetX } = this.getViewportTransform(
      viewW,
      viewH,
      state.cameraX,
      state.cameraY,
      state.groundYRatio
    );
    const halfVisW = (viewW * 0.5) / zoom + 280;
    const minVisX = state.cameraX - halfVisW;
    const maxVisX = state.cameraX + halfVisW;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = state.isMobileViewport ? 'medium' : 'high';

    const pattern = this.ensurePaperPattern(ctx);
    if (pattern) {
      ctx.fillStyle = pattern;
      ctx.fillRect(0, 0, viewW, viewH);
    } else {
      ctx.fillStyle = '#F8F7F2';
      ctx.fillRect(0, 0, viewW, viewH);
    }

    this.drawAmbientSky(ctx, viewW, viewH, groundScreenY, atm, state.time);

    ctx.save();
    ctx.translate(offsetX, groundScreenY);
    ctx.scale(zoom, zoom);

    this.drawHillsAndClouds(ctx, state.cameraX, minVisX, maxVisX, atm, state.time);
    this.drawPath(ctx, minVisX, maxVisX, atm);

    for (const scene of SCENES) {
      if (scene.worldX < minVisX - 240 || scene.worldX > maxVisX + 240) continue;
      this.drawSceneEnvironment(ctx, scene, state.memory, state.time);
    }

    // End of the Journey wooden sign/board at far right
    if (WORLD_CONFIG.endingBoardX >= minVisX && WORLD_CONFIG.endingBoardX <= maxVisX) {
      this.drawEndingBoard(ctx, state.memory, state.time);
    }

    // Hand-drawn Jump Platforms (including cloud parkour platforms)
    this.drawPlatforms(ctx, minVisX, maxVisX, atm, state.time);

    // Interactive path props (Cat, Mystery Tree, Ball, Bell, Flowers)
    this.drawInteractiveProps(ctx, minVisX, maxVisX, state.propsState, state.memory, atm, state.time);

    // Lost Toy Car at far left (behind hero spawn) if not picked up yet
    if (
      !state.memory.hasLostCar &&
      WORLD_CONFIG.lostCarX >= minVisX &&
      WORLD_CONFIG.lostCarX <= maxVisX
    ) {
      this.drawToyCar(ctx, WORLD_CONFIG.lostCarX, 0, 1.0, state.time, true, assets);
    }

    // Collectible World Stars (Explorer, Courage, Curiosity, Cuteness, Luck)
    this.drawWorldStars(ctx, minVisX, maxVisX, state.memory, state.propsState, state.hero.x, state.time);

    // Tap-to-walk target ripple
    if (state.hero.targetX !== null && state.hero.isWalking) {
      const pulse = 0.5 + 0.5 * Math.sin(state.time * 6);
      ctx.save();
      ctx.strokeStyle = rgba('#7FA9C9', 0.55 + pulse * 0.25);
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(state.hero.targetX, 2, 16 + pulse * 6, 5 + pulse * 2, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 3 Main NPCs + 4th Sad Child looking for car
    for (const scene of SCENES) {
      if (scene.worldX < minVisX || scene.worldX > maxVisX) continue;
      this.drawNpc(ctx, scene, state, assets);
    }
    if (WORLD_CONFIG.sadChildX >= minVisX && WORLD_CONFIG.sadChildX <= maxVisX) {
      this.drawSadCarChild(ctx, state.memory, state.time, assets);
    }

    // Hero Stickman + real car + hand-drawn parachute
    this.drawHero(ctx, state.hero, state.memory, assets, state.time);

    // Missing Star Hint Arrows ("جرب هنا") when player asked to keep looking
    if (state.memory.showMissingHints) {
      this.drawMissingHintArrows(ctx, minVisX, maxVisX, state.memory, state.propsState, state.time);
    }

    // Particles (dust, hearts, star bursts, petals)
    this.drawParticles(ctx, state.particles);

    ctx.restore();
  }

  private drawAmbientSky(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    groundScreenY: number,
    atm: WorldAtmosphere,
    time: number
  ): void {
    const skyHeight = Math.max(viewH, groundScreenY);
    const qSkyH = Math.round(skyHeight / 8) * 8;
    const qSer = Math.round(atm.serenity * 40);
    const qBloom = Math.round(atm.bloom * 40);
    const qWarm = Math.round(atm.warmth * 40);
    const qPath = Math.round(atm.newPaths * 40);
    const skyKey = `${qSkyH}:${qSer}:${qBloom}:${qWarm}:${qPath}`;

    if (!this.cachedSkyGrad || this.cachedSkyKey !== skyKey) {
      const skyGrad = ctx.createLinearGradient(0, 0, 0, qSkyH);
      const blueAlpha = 0.08 + atm.serenity * 0.34 + atm.bloom * 0.12;
      const warmAlpha = 0.04 + atm.warmth * 0.36;
      const pinkAlpha = atm.newPaths * 0.22;

      skyGrad.addColorStop(0, rgba('#7FA9C9', blueAlpha));
      skyGrad.addColorStop(0.52, rgba('#E8AEB5', pinkAlpha));
      skyGrad.addColorStop(0.82, rgba('#F4D77A', warmAlpha * 0.85));
      skyGrad.addColorStop(1, 'rgba(248, 247, 242, 0)');
      this.cachedSkyGrad = skyGrad;
      this.cachedSkyKey = skyKey;
    }

    ctx.fillStyle = this.cachedSkyGrad;
    ctx.fillRect(0, 0, viewW, Math.min(viewH, skyHeight));

    // Warm sun & gentle rays (layered circles avoid per-frame gradient allocations)
    const sunStrength = clamp01(atm.warmth * 0.85 + atm.bloom * 0.45);
    if (sunStrength > 0.1) {
      const sunX = viewW * 0.18;
      const sunY = viewH * 0.15;
      const sunRadius = 38 + sunStrength * 36;
      ctx.save();
      ctx.fillStyle = rgba('#F4D77A', sunStrength * 0.14);
      ctx.beginPath();
      ctx.arc(sunX, sunY, sunRadius * 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = rgba('#F4D77A', sunStrength * 0.26);
      ctx.beginPath();
      ctx.arc(sunX, sunY, sunRadius * 1.65, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      if (sunStrength > 0.2) {
        const pulse = Math.sin(time * 1.4) * 1.5;
        this.sketchCircle(
          ctx,
          sunX,
          sunY,
          18 + sunStrength * 12 + pulse,
          rgba('#F4D77A', Math.min(0.95, sunStrength * 0.85)),
          rgba('#343434', sunStrength * 0.45),
          1.8
        );
      }
    }
  }

  private drawHillsAndClouds(
    ctx: CanvasRenderingContext2D,
    cameraX: number,
    minVisX: number,
    maxVisX: number,
    atm: WorldAtmosphere,
    time: number
  ): void {
    const hillStart = Math.max(-400, Math.floor(minVisX / 320) * 320 - 320);
    const hillEnd = Math.min(WORLD_CONFIG.width + 500, Math.ceil(maxVisX / 320) * 320 + 320);

    // Back rolling hill layer (vivid soft blue-green as bloom grows)
    const backHillFill = rgba('#7FA9C9', 0.05 + atm.serenity * 0.22 + atm.bloom * 0.18);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(hillStart, 0);
    for (let x = hillStart; x <= hillEnd; x += 320) {
      const h = 88 + Math.sin(x * 0.0025 + 2.2) * 34;
      ctx.quadraticCurveTo(x + 160, -h - 32, x + 320, -h * 0.6);
    }
    ctx.lineTo(hillEnd + 320, 0);
    ctx.closePath();
    ctx.fillStyle = backHillFill;
    ctx.fill();
    ctx.restore();

    const frontStart = Math.max(-400, Math.floor(minVisX / 260) * 260 - 260);
    const frontEnd = Math.min(WORLD_CONFIG.width + 500, Math.ceil(maxVisX / 260) * 260 + 260);

    // Front hill layer (richer sage green wash)
    const hillFill = rgba('#A8C9A0', 0.07 + atm.bloom * 0.62);
    const hillStroke = rgba('#343434', 0.25 + atm.bloom * 0.22);

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(frontStart, 0);
    for (let x = frontStart; x <= frontEnd; x += 260) {
      const h = 55 + Math.sin(x * 0.0032 + 1.1) * 36 + Math.cos(x * 0.0017) * 24;
      ctx.quadraticCurveTo(x + 130, -h - 24, x + 260, -h * 0.55);
    }
    ctx.lineTo(frontEnd + 260, 0);
    ctx.closePath();
    ctx.fillStyle = hillFill;
    ctx.fill();
    ctx.strokeStyle = hillStroke;
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.restore();

    // Clouds across expanded 5200px world + high sky clouds near parkour (culled to view)
    const cloudXs = [180, 620, 1120, 1650, 2180, 2760, 3300, 3860, 4420, 4920];
    cloudXs.forEach((baseX, idx) => {
      const drift = Math.sin(time * 0.25 + idx * 1.7) * 14 + cameraX * 0.06;
      const cx = baseX + drift;
      if (cx < minVisX || cx > maxVisX) return;
      const cy = -218 - (idx % 3) * 26;
      this.drawSketchCloud(ctx, cx, cy, 0.8 + (idx % 2) * 0.25, atm);
    });

    // High-altitude atmospheric clouds framing the tall parkour ascent
    const highClouds = [
      { x: 2220, y: -380, s: 0.9 },
      { x: 2820, y: -440, s: 1.05 },
      { x: 2300, y: -560, s: 0.95 },
      { x: 2740, y: -620, s: 0.85 },
    ];
    highClouds.forEach((hc, idx) => {
      const drift = Math.sin(time * 0.3 + idx * 2.1) * 16;
      const cx = hc.x + drift;
      if (cx < minVisX || cx > maxVisX) return;
      this.drawSketchCloud(ctx, cx, hc.y, hc.s, atm);
    });

    // Gentle soaring birds appear once bloom/warmth rises
    if (atm.bloom + atm.warmth > 0.5) {
      const birdXs = [520, 1280, 2050, 3150, 4050, 4720];
      birdXs.forEach((bx, idx) => {
        const flyX = bx + Math.sin(time * 0.7 + idx) * 22;
        if (flyX < minVisX || flyX > maxVisX) return;
        const flyY = -175 - (idx % 2) * 28 + Math.cos(time * 1.3 + idx) * 6;
        ctx.save();
        ctx.strokeStyle = rgba('#343434', 0.55);
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(flyX - 6, flyY, 6, Math.PI * 1.1, Math.PI * 1.9);
        ctx.arc(flyX + 6, flyY, 6, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();
        ctx.restore();
      });
    }
  }

  private drawSketchCloud(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    scale: number,
    atm: WorldAtmosphere
  ): void {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);

    ctx.fillStyle = rgba('#FFFFFF', 0.85);
    ctx.strokeStyle = rgba('#343434', 0.25 + atm.serenity * 0.2);
    ctx.lineWidth = 1.6;

    ctx.beginPath();
    ctx.arc(-18, 4, 15, Math.PI * 0.5, Math.PI * 1.5);
    ctx.arc(0, -6, 20, Math.PI, Math.PI * 2);
    ctx.arc(20, 4, 15, Math.PI * 1.5, Math.PI * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (atm.serenity > 0.35) {
      ctx.strokeStyle = rgba('#7FA9C9', Math.min(0.65, atm.serenity * 0.7));
      ctx.beginPath();
      ctx.arc(0, -4, 16, Math.PI * 1.1, Math.PI * 1.85);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawPath(
    ctx: CanvasRenderingContext2D,
    minVisX: number,
    maxVisX: number,
    atm: WorldAtmosphere
  ): void {
    const startX = Math.max(-300, Math.floor(minVisX / 60) * 60 - 60);
    const endX = Math.min(WORLD_CONFIG.width + 300, Math.ceil(maxVisX / 60) * 60 + 60);

    // Ground strip gradually shifts from warm gray to warm sunlit sage/sand (cached gradient)
    const groundKey = `${Math.round(atm.bloom * 40)}:${Math.round(atm.warmth * 40)}`;
    if (!this.cachedGroundGrad || this.cachedGroundKey !== groundKey) {
      const groundGrad = ctx.createLinearGradient(0, 0, 0, 260);
      groundGrad.addColorStop(
        0,
        atm.bloom > 0.35
          ? rgba('#A8C9A0', 0.22 + atm.bloom * 0.28)
          : rgba('#B9B6AE', 0.16 + atm.warmth * 0.15)
      );
      groundGrad.addColorStop(0.35, rgba('#F4D77A', atm.warmth * 0.16));
      groundGrad.addColorStop(1, 'rgba(248, 247, 242, 0)');
      this.cachedGroundGrad = groundGrad;
      this.cachedGroundKey = groundKey;
    }
    ctx.fillStyle = this.cachedGroundGrad;
    ctx.fillRect(startX, 0, endX - startX, 260);

    ctx.save();
    ctx.strokeStyle = '#343434';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(startX, 0);
    for (let x = startX; x <= endX; x += 60) {
      const y = Math.sin(x * 0.015) * 1.8 + (seeded(x) - 0.5) * 1.4;
      ctx.lineTo(x, y);
    }
    ctx.stroke();

    ctx.strokeStyle = rgba('#B9B6AE', 0.6);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(startX, 7);
    for (let x = startX; x <= endX; x += 75) {
      const y = 7 + Math.cos(x * 0.02) * 1.6;
      ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Grass tufts + colorful little blooms along the visible stretch of path
    const tuftColor =
      atm.bloom > 0.2 ? rgba('#A8C9A0', 0.55 + atm.bloom * 0.45) : rgba('#B9B6AE', 0.65);
    const flowerPalette = ['#F4D77A', '#E8AEB5', '#7FA9C9', '#A8C9A0'];
    const tuftStart = Math.max(80, Math.floor(minVisX / 120) * 120);
    const tuftEnd = Math.min(WORLD_CONFIG.width, Math.ceil(maxVisX / 120) * 120);
    for (let x = tuftStart; x < tuftEnd; x += 120) {
      const gx = x + seeded(x * 0.3) * 40;
      this.sketchLine(ctx, gx, 2, gx - 4, -8, x, tuftColor, 2.0);
      this.sketchLine(ctx, gx, 2, gx + 1, -11, x + 2, tuftColor, 2.0);
      this.sketchLine(ctx, gx, 2, gx + 6, -7, x + 4, tuftColor, 2.0);

      if (atm.bloom > 0.28 && seeded(x * 1.7) < atm.bloom) {
        const col = flowerPalette[Math.floor(seeded(x * 2.1) * flowerPalette.length)];
        this.drawFlower(ctx, gx + 18, 2, col, '#A8C9A0');
      }
    }
    ctx.restore();
  }

  private drawCloudPlatform(
    ctx: CanvasRenderingContext2D,
    cx: number,
    topY: number,
    width: number,
    atm: WorldAtmosphere,
    time: number,
    index: number
  ): void {
    const halfW = width * 0.5;
    const bob = Math.sin(time * 1.45 + index * 1.35) * 1.6;

    ctx.save();
    ctx.translate(cx, topY + bob);

    // Subtle soft sky-tinted underside shadow for depth (no colored rectangle!)
    ctx.fillStyle = rgba('#7FA9C9', 0.16 + atm.serenity * 0.08);
    ctx.beginPath();
    ctx.ellipse(0, 28, halfW * 0.86, 13, 0, 0, Math.PI * 2);
    ctx.fill();

    // Sculpted pure-white hand-drawn fluffy cloud spanning platform width,
    // with its gentle top crest aligned right at y=0 (player landing height).
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = rgba('#343434', 0.52);
    ctx.lineWidth = 2.2;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    ctx.beginPath();
    ctx.moveTo(-halfW + 18, 30);
    ctx.bezierCurveTo(-halfW - 10, 29, -halfW - 12, 4, -halfW + 14, 4);
    ctx.quadraticCurveTo(-halfW + 24, -7, -halfW * 0.34, 1);
    ctx.bezierCurveTo(-halfW * 0.22, -10, halfW * 0.22, -10, halfW * 0.34, 1);
    ctx.quadraticCurveTo(halfW - 24, -7, halfW - 14, 4);
    ctx.bezierCurveTo(halfW + 12, 4, halfW + 10, 29, halfW - 18, 30);
    ctx.quadraticCurveTo(halfW * 0.35, 36, 0, 32);
    ctx.quadraticCurveTo(-halfW * 0.35, 36, -halfW + 18, 30);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Subtle internal hand-drawn cloud fluff curves
    ctx.strokeStyle = rgba('#7FA9C9', 0.36);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(-halfW * 0.38, 12, 13, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(halfW * 0.36, 13, 12, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();

    ctx.restore();
  }

  private drawPlatforms(
    ctx: CanvasRenderingContext2D,
    minVisX: number,
    maxVisX: number,
    atm: WorldAtmosphere,
    time: number
  ): void {
    for (let i = 0; i < PLATFORMS.length; i++) {
      const p = PLATFORMS[i];
      if (p.x < minVisX || p.x > maxVisX) continue;
      const topY = -p.y;
      const halfW = p.width / 2;

      if (p.inClouds) {
        // Upper 4 platforms are pure white hand-drawn clouds with no colored rectangular bar
        this.drawCloudPlatform(ctx, p.x, topY, p.width, atm, time, i);
        continue;
      }

      ctx.save();
      this.sketchLine(ctx, p.x - halfW + 18, 0, p.x - halfW + 18, topY + 14, 910 + i * 2, rgba('#B9B6AE', 0.7), 2.4);
      this.sketchLine(ctx, p.x + halfW - 18, 0, p.x + halfW - 18, topY + 14, 911 + i * 2, rgba('#B9B6AE', 0.7), 2.4);

      ctx.fillStyle = rgba(p.accentColor, 0.5 + atm.bloom * 0.35 + Math.sin(time * 2 + i) * 0.03);
      ctx.strokeStyle = '#343434';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.roundRect(p.x - halfW, topY, p.width, 16, 8);
      ctx.fill();
      ctx.stroke();

      this.sketchLine(
        ctx,
        p.x - halfW + 14,
        topY + 8,
        p.x + halfW - 14,
        topY + 8,
        920 + i,
        rgba('#343434', 0.3),
        1.4
      );
      ctx.restore();
    }
  }

  private drawSingleStar(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    color: string,
    time: number,
    phase: number,
    glowColor = color,
    alpha = 1
  ): void {
    ctx.save();
    ctx.globalAlpha = alpha;
    // Lightweight soft halo (avoids per-frame createRadialGradient allocations on mobile)
    ctx.fillStyle = rgba(glowColor, 0.22);
    ctx.beginPath();
    ctx.arc(x, y, 27, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = rgba(glowColor, 0.34);
    ctx.beginPath();
    ctx.arc(x, y, 17, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(x, y);
    ctx.rotate(Math.sin(time * 2.1 + phase) * 0.14);
    ctx.fillStyle = color;
    ctx.strokeStyle = '#343434';
    ctx.lineWidth = 2.2;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let p = 0; p < 10; p++) {
      const r = p % 2 === 0 ? 13.5 : 6.4;
      const a = (p / 10) * Math.PI * 2 - Math.PI / 2;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (p === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private drawWorldStars(
    ctx: CanvasRenderingContext2D,
    minVisX: number,
    maxVisX: number,
    memory: WorldMemory,
    props: InteractivePropState,
    heroX: number,
    time: number
  ): void {
    // 1. Courage Star on Cloud 4 (shimmers & opens when player approaches the top cloud)
    if (
      !memory.collectedStarIds.includes('star_courage') &&
      COURAGE_STAR_POS.x >= minVisX &&
      COURAGE_STAR_POS.x <= maxVisX
    ) {
      const bob = Math.sin(time * 3.1) * 6;
      const nearTopCloud = Math.abs(heroX - COURAGE_STAR_POS.x) < 220;
      this.drawSingleStar(
        ctx,
        COURAGE_STAR_POS.x,
        -COURAGE_STAR_POS.y + bob,
        '#7FA9C9',
        time,
        1,
        '#F4D77A',
        nearTopCloud ? 1 : 0.75
      );
    }

    // 2. Luck Star lying on the ground
    if (
      !memory.collectedStarIds.includes('star_luck') &&
      LUCK_STAR_POS.x >= minVisX &&
      LUCK_STAR_POS.x <= maxVisX
    ) {
      const bob = Math.sin(time * 2.7 + 2) * 3;
      this.drawSingleStar(
        ctx,
        LUCK_STAR_POS.x,
        -LUCK_STAR_POS.y + bob,
        '#F4D77A',
        time,
        2
      );
    }

    // 3. Explorer Star dropped from Mystery Tree (or peeking behind leaves)
    const treeX = PATH_PROPS.find((p) => p.id === 'tree')?.x ?? 1580;
    if (
      !memory.collectedStarIds.includes('star_explorer') &&
      treeX >= minVisX - 80 &&
      treeX <= maxVisX + 80
    ) {
      if (props.treeSearchStep === 2) {
        const bob = Math.sin(time * 3.5) * 3;
        this.drawSingleStar(
          ctx,
          TREE_STAR_X,
          -props.explorerStarY + bob,
          '#A8C9A0',
          time,
          3,
          '#F4D77A'
        );
      } else if (Math.abs(heroX - treeX) < 160 || memory.showMissingHints) {
        this.drawSingleStar(ctx, treeX + 20, -135, '#A8C9A0', time, 3, '#F4D77A', 0.45);
      }
    }

    // 4. Cuteness Star popped from Cat after 3 pets
    if (
      props.cutenessStarDropped &&
      !memory.collectedStarIds.includes('star_cuteness') &&
      CAT_STAR_X >= minVisX &&
      CAT_STAR_X <= maxVisX
    ) {
      const bob = Math.sin(time * 3.4) * 5;
      this.drawSingleStar(ctx, CAT_STAR_X, -42 + bob, '#E8AEB5', time, 4, '#F4D77A');
    }

    // 5. Curiosity Star popped from Bell after 2-3 rings
    if (
      props.curiosityStarDropped &&
      !memory.collectedStarIds.includes('star_curiosity') &&
      BELL_STAR_X >= minVisX &&
      BELL_STAR_X <= maxVisX
    ) {
      const bob = Math.sin(time * 3.4) * 5;
      this.drawSingleStar(ctx, BELL_STAR_X, -44 + bob, '#F4D77A', time, 5);
    }
  }

  private drawToyCar(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    scale: number,
    time: number,
    sparkle: boolean,
    assets?: LoadedGameAssets
  ): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    if (sparkle) {
      const pulse = 0.2 + 0.14 * Math.sin(time * 4.5);
      ctx.fillStyle = rgba('#F4D77A', pulse);
      ctx.beginPath();
      ctx.arc(0, -18, 36, 0, Math.PI * 2);
      ctx.fill();
    }

    const toyImg = assets?.toyCar;
    if (toyImg) {
      const metrics = assets?.toyCarMetrics;
      const targetW = 66;
      const imgScale = targetW / (metrics?.widthSpan ?? toyImg.width);
      const drawW = toyImg.width * imgScale;
      const drawH = toyImg.height * imgScale;
      const anchorX = (metrics?.anchorX ?? toyImg.width / 2) * imgScale;
      const wheelBottomY = (metrics?.wheelBottomY ?? toyImg.height - 4) * imgScale;
      ctx.drawImage(toyImg, -anchorX, -wheelBottomY, drawW, drawH);
      ctx.restore();
      return;
    }

    // Fallback sketch if asset has not finished loading
    ctx.fillStyle = '#7FA9C9';
    ctx.strokeStyle = '#343434';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(-20, -18, 40, 12, 5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#F4D77A';
    ctx.beginPath();
    ctx.roundRect(-11, -28, 22, 12, 5);
    ctx.fill();
    ctx.stroke();

    this.sketchCircle(ctx, -11, -5, 5.2, '#343434', '#343434', 0);
    this.sketchCircle(ctx, 11, -5, 5.2, '#343434', '#343434', 0);
    ctx.restore();
  }

  private drawInteractiveProps(
    ctx: CanvasRenderingContext2D,
    minVisX: number,
    maxVisX: number,
    props: InteractivePropState,
    memory: WorldMemory,
    atm: WorldAtmosphere,
    time: number
  ): void {
    // 1. Cute Hand-Drawn Cat
    const catProp = PATH_PROPS.find((p) => p.id === 'cat');
    if (catProp && catProp.x >= minVisX && catProp.x <= maxVisX) {
      const cx = catProp.x;
      const happyJump = props.catJoyTimer > 0 ? Math.abs(Math.sin(props.catJoyTimer * 12)) * 12 : 0;

      ctx.save();
      ctx.fillStyle = rgba('#B9B6AE', 0.45);
      ctx.beginPath();
      ctx.ellipse(cx, 2, 20, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.translate(cx, -happyJump);

      const wag = Math.sin(time * (props.catJoyTimer > 0 ? 11 : 3.2)) * 8;
      ctx.strokeStyle = '#343434';
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(14, -10);
      ctx.quadraticCurveTo(28, -24 + wag * 0.4, 24 + wag * 0.3, -36);
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#343434';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.ellipse(0, -15, 16, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#E8AEB5';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-10, -26);
      ctx.lineTo(10, -26);
      ctx.stroke();

      this.sketchCircle(ctx, -4, -37, 15, '#FFFFFF', '#343434', 2.6);

      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#343434';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-15, -46);
      ctx.lineTo(-17, -60);
      ctx.lineTo(-6, -50);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(7, -46);
      ctx.lineTo(9, -60);
      ctx.lineTo(-2, -50);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#343434';
      ctx.fillStyle = '#343434';
      ctx.lineWidth = 2;
      if (props.catJoyTimer > 0) {
        ctx.beginPath();
        ctx.arc(-9, -38, 3, Math.PI, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(1, -38, 3, Math.PI, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(-9, -38, 2.2, 0, Math.PI * 2);
        ctx.arc(1, -38, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = '#E8AEB5';
      ctx.beginPath();
      ctx.arc(-4, -33, 2.2, 0, Math.PI * 2);
      ctx.fill();
      this.sketchLine(ctx, -14, -34, -22, -36, 91, '#343434', 1.3);
      this.sketchLine(ctx, -14, -31, -22, -30, 92, '#343434', 1.3);
      this.sketchLine(ctx, 6, -34, 14, -36, 93, '#343434', 1.3);
      this.sketchLine(ctx, 6, -31, 14, -30, 94, '#343434', 1.3);

      ctx.restore();
    }

    // 2. Mystery Tree (shakes when searched!)
    const treeProp = PATH_PROPS.find((p) => p.id === 'tree');
    if (treeProp && treeProp.x >= minVisX && treeProp.x <= maxVisX) {
      const shakeAngle =
        props.treeShakeTimer > 0
          ? Math.sin(time * 38) * 0.06 * Math.min(1, props.treeShakeTimer)
          : 0;
      ctx.save();
      ctx.translate(treeProp.x, 0);
      ctx.rotate(shakeAngle);
      const canopyCol =
        memory.collectedStarIds.includes('star_explorer') || props.treeSearchStep === 2
          ? rgba('#A8C9A0', 0.94)
          : rgba('#A8C9A0', 0.65);
      this.drawSketchTree(ctx, 0, 0, 1.08, canopyCol);
      ctx.restore();
    }

    // 3. Bouncy Colorful Ball
    const ballProp = PATH_PROPS.find((p) => p.id === 'ball');
    if (ballProp && props.ballX >= minVisX && props.ballX <= maxVisX) {
      const bx = props.ballX;
      const by = -14 - props.ballY;

      ctx.save();
      ctx.fillStyle = rgba('#B9B6AE', 0.35);
      ctx.beginPath();
      ctx.ellipse(bx, 2, 13, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();

      this.sketchCircle(ctx, bx, by, 14, '#F4D77A', '#343434', 2.4);
      ctx.strokeStyle = '#7FA9C9';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(bx, by, 10, -0.6, 1.3);
      ctx.stroke();
      ctx.restore();
    }

    // 4. Park Bell on a Post
    const bellProp = PATH_PROPS.find((p) => p.id === 'bell');
    if (bellProp && bellProp.x >= minVisX && bellProp.x <= maxVisX) {
      const x = bellProp.x;
      this.sketchLine(ctx, x, 0, x, -75, 701, '#343434', 3.2);
      this.sketchLine(ctx, x, -75, x + 22, -75, 702, '#343434', 2.8);

      ctx.save();
      ctx.translate(x + 22, -73);
      ctx.rotate(Math.sin(time * 16) * props.bellSwing * 0.45);
      ctx.fillStyle = '#F4D77A';
      ctx.strokeStyle = '#343434';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-10, 22);
      ctx.quadraticCurveTo(-8, 4, 0, 4);
      ctx.quadraticCurveTo(8, 4, 10, 22);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      this.sketchCircle(ctx, 0, 24, 3.5, '#343434', '#343434', 0);
      ctx.restore();
    }

    // 5. Interactive Flower Patch
    const flProp = PATH_PROPS.find((p) => p.id === 'flowers');
    if (flProp && flProp.x >= minVisX && flProp.x <= maxVisX) {
      const fx = flProp.x;
      if (props.flowersBloomed || atm.bloom > 0.65) {
        this.drawFlower(ctx, fx - 16, 0, '#E8AEB5', '#A8C9A0');
        this.drawFlower(ctx, fx, 0, '#F4D77A', '#A8C9A0');
        this.drawFlower(ctx, fx + 18, 0, '#7FA9C9', '#A8C9A0');
      } else {
        [-14, 0, 14].forEach((dx, idx) => {
          this.sketchLine(ctx, fx + dx, 0, fx + dx, -14, 801 + idx, '#A8C9A0', 2.2);
          this.sketchCircle(
            ctx,
            fx + dx,
            -16,
            4.5,
            rgba('#E8AEB5', 0.65),
            '#343434',
            1.6
          );
        });
      }
    }
  }

  private drawSceneEnvironment(
    ctx: CanvasRenderingContext2D,
    scene: SceneDefinition,
    memory: WorldMemory,
    time: number
  ): void {
    const choice = memory.choices[scene.id];
    const x = scene.worldX;

    if (choice) {
      const pickedOpt = scene.choices.find((c) => c.id === choice);
      if (pickedOpt) {
        ctx.fillStyle = rgba(pickedOpt.accentColor, 0.14);
        ctx.beginPath();
        ctx.arc(x, -85, 225, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = rgba(pickedOpt.accentColor, 0.14);
        ctx.beginPath();
        ctx.arc(x, -85, 130, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (scene.id === 'scene_01') {
      const leafColor = choice
        ? rgba('#A8C9A0', 0.92)
        : rgba('#B9B6AE', 0.34);

      this.drawSketchTree(ctx, x + 150, 0, 1.0, leafColor);

      const friendsDist = choice ? 95 : 210;
      this.drawTinyBackgroundFriend(ctx, x + friendsDist, -6, Boolean(choice), '#F4D77A');
      this.drawTinyBackgroundFriend(ctx, x + friendsDist + 34, -6, Boolean(choice), '#A8C9A0');

      if (choice) {
        this.drawFlower(ctx, x - 80, 0, '#F4D77A', '#A8C9A0');
        this.drawFlower(ctx, x - 45, 0, '#E8AEB5', '#A8C9A0');
        this.drawFlower(ctx, x + 65, 0, '#F4D77A', '#A8C9A0');
        this.drawFlower(ctx, x + 95, 0, '#7FA9C9', '#A8C9A0');
      }
    }

    if (scene.id === 'scene_02') {
      if (choice) {
        const bob = Math.sin(time * 2.2) * 8;
        this.drawKite(ctx, x + 85, -135 + bob, '#A8C9A0', '#F4D77A', time);
        this.drawCozyHouse(ctx, x + 170, 0, '#F4D77A', '#E8AEB5');
        this.drawFlower(ctx, x + 120, 0, '#A8C9A0', '#A8C9A0');
        this.drawFlower(ctx, x + 142, 0, '#F4D77A', '#A8C9A0');
      } else {
        this.drawBrokenToy(ctx, x + 78, 0);
      }
    }

    if (scene.id === 'scene_03') {
      const canopyColor = choice
        ? rgba('#A8C9A0', 0.94)
        : rgba('#B9B6AE', 0.3);

      this.drawSketchTree(ctx, x + 135, 0, 1.32, canopyColor);

      if (choice) {
        this.drawButterfly(ctx, x - 65, -145, time, '#F4D77A');
        this.drawButterfly(ctx, x + 45, -175, time + 1.4, '#E8AEB5');
        this.drawButterfly(ctx, x + 155, -155, time + 2.5, '#7FA9C9');
        this.drawFlower(ctx, x + 75, 0, '#7FA9C9', '#A8C9A0');
        this.drawFlower(ctx, x + 102, 0, '#E8AEB5', '#A8C9A0');
      }
    }
  }

  private drawEndingBoard(
    ctx: CanvasRenderingContext2D,
    memory: WorldMemory,
    time: number
  ): void {
    const x = WORLD_CONFIG.endingBoardX;
    const atm = memory.currentAtmosphere;

    // Two wooden posts
    this.sketchLine(ctx, x - 52, 0, x - 52, -132, 401, '#343434', 3.4);
    this.sketchLine(ctx, x + 52, 0, x + 52, -132, 402, '#343434', 3.4);

    // Wooden signboard
    ctx.save();
    ctx.fillStyle = rgba('#F4D77A', 0.68 + atm.warmth * 0.25);
    ctx.strokeStyle = '#343434';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.roundRect(x - 68, -138, 136, 46, 12);
    ctx.fill();
    ctx.stroke();

    ctx.font = '800 18px "Readex Pro", "Cairo", sans-serif';
    ctx.fillStyle = '#343434';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('نهاية الرحلة', x, -115);

    // Festive garland dots
    const colors = ['#7FA9C9', '#F4D77A', '#A8C9A0', '#E8AEB5'];
    colors.forEach((c, i) => {
      const t = (i + 1) / (colors.length + 1);
      const px = lerp(x - 52, x + 52, t);
      const py = -88 + Math.sin(t * Math.PI) * 10 + Math.sin(time * 2.2 + i) * 1.5;
      this.sketchCircle(ctx, px, py + 7, 6.5, rgba(c, 0.5 + atm.bloom * 0.45), '#343434', 1.6);
    });
    ctx.restore();
  }

  private drawSketchTree(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    scale: number,
    leafFill: string
  ): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    ctx.fillStyle = rgba('#B9B6AE', 0.55);
    ctx.strokeStyle = '#343434';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-11, 0);
    ctx.quadraticCurveTo(-7, -55, -8, -105);
    ctx.lineTo(8, -105);
    ctx.quadraticCurveTo(7, -55, 11, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    this.sketchCircle(ctx, -26, -118, 34, leafFill, '#343434', 2.1);
    this.sketchCircle(ctx, 26, -118, 32, leafFill, '#343434', 2.1);
    this.sketchCircle(ctx, 0, -148, 40, leafFill, '#343434', 2.1);

    ctx.restore();
  }

  private drawTinyBackgroundFriend(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    waving: boolean,
    scarfColor: string
  ): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(0.62, 0.62);
    this.sketchLine(ctx, -6, 0, -4, -28, 11, '#343434', 2.6);
    this.sketchLine(ctx, 6, 0, 4, -28, 12, '#343434', 2.6);
    this.sketchCircle(ctx, 0, -42, 13, '#FFFFFF', '#343434', 2.4);
    this.sketchCircle(ctx, 0, -56, 6, rgba(scarfColor, 0.9), '#343434', 1.8);
    this.sketchCircle(ctx, 0, -76, 20, '#FFFFFF', '#343434', 2.5);
    ctx.fillStyle = '#343434';
    ctx.beginPath();
    ctx.arc(-6, -77, 2.3, 0, Math.PI * 2);
    ctx.arc(6, -77, 2.3, 0, Math.PI * 2);
    ctx.fill();
    if (waving) {
      this.sketchLine(ctx, 11, -46, 26, -70, 15, '#343434', 2.4);
    }
    ctx.restore();
  }

  private drawBench(ctx: CanvasRenderingContext2D, x: number, y: number, color: string): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = rgba(color, 0.62);
    ctx.strokeStyle = '#343434';
    ctx.lineWidth = 2;
    ctx.fillRect(-34, -26, 68, 8);
    ctx.strokeRect(-34, -26, 68, 8);
    this.sketchLine(ctx, -28, -18, -28, 0, 21, '#343434', 2.2);
    this.sketchLine(ctx, 28, -18, 28, 0, 22, '#343434', 2.2);
    ctx.restore();
  }

  private drawWindSwirl(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    time: number,
    color: string
  ): void {
    ctx.save();
    ctx.translate(x + Math.sin(time * 1.4) * 12, y);
    ctx.strokeStyle = rgba(color, 0.85);
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-24, 0);
    ctx.quadraticCurveTo(0, -10, 20, -2);
    ctx.arc(20, -8, 6, Math.PI * 0.5, Math.PI * 2.1, true);
    ctx.stroke();
    ctx.restore();
  }

  private drawFlower(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    petalColor: string,
    stemColor: string
  ): void {
    ctx.save();
    ctx.translate(x, y);
    this.sketchLine(ctx, 0, 0, 0, -20, x, stemColor, 2.2);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      this.sketchCircle(
        ctx,
        Math.cos(a) * 6,
        -22 + Math.sin(a) * 6,
        4.2,
        rgba(petalColor, 0.92),
        '#343434',
        1.2
      );
    }
    this.sketchCircle(ctx, 0, -22, 3.5, '#F4D77A', '#343434', 1.2);
    ctx.restore();
  }

  private drawSwing(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    seatColor: string,
    time: number
  ): void {
    const sway = Math.sin(time * 1.8) * 0.1;
    ctx.save();
    ctx.translate(x, y - 140);
    this.sketchLine(ctx, -35, 0, 35, 0, 301, '#343434', 2.4);
    this.sketchLine(ctx, -32, 0, -40, 140, 302, '#343434', 2.2);
    this.sketchLine(ctx, 32, 0, 40, 140, 303, '#343434', 2.2);
    ctx.rotate(sway);
    this.sketchLine(ctx, -14, 0, -14, 102, 304, '#343434', 1.6);
    this.sketchLine(ctx, 14, 0, 14, 102, 305, '#343434', 1.6);
    ctx.fillStyle = rgba(seatColor, 0.92);
    ctx.strokeStyle = '#343434';
    ctx.lineWidth = 2;
    ctx.fillRect(-19, 100, 38, 8);
    ctx.strokeRect(-19, 100, 38, 8);
    ctx.restore();
  }

  private drawBrokenToy(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = rgba('#B9B6AE', 0.55);
    ctx.strokeStyle = '#343434';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-22, -22, 26, 16, 4);
    ctx.fill();
    ctx.stroke();
    this.sketchCircle(ctx, 14, -5, 5.5, rgba('#E8AEB5', 0.72), '#343434', 1.8);
    this.sketchCircle(ctx, -14, -5, 5.5, rgba('#E8AEB5', 0.72), '#343434', 1.8);
    ctx.restore();
  }

  private drawKite(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    c1: string,
    c2: string,
    time: number
  ): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(time * 2) * 0.12);
    ctx.strokeStyle = '#343434';
    ctx.lineWidth = 2;
    ctx.fillStyle = rgba(c1, 0.92);
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.lineTo(18, 0);
    ctx.lineTo(0, 26);
    ctx.lineTo(-18, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    this.sketchLine(ctx, 0, -24, 0, 26, 71, '#343434', 1.4);
    this.sketchLine(ctx, -18, 0, 18, 0, 72, '#343434', 1.4);
    ctx.strokeStyle = c2;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(0, 26);
    ctx.quadraticCurveTo(10, 48, -6, 72);
    ctx.stroke();
    ctx.restore();
  }

  private drawCalmBubbles(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    time: number,
    color: string
  ): void {
    for (let i = 0; i < 3; i++) {
      const floatY = y - ((time * 14 + i * 24) % 55);
      const r = 6 + i * 3;
      this.sketchCircle(
        ctx,
        x + i * 16,
        floatY,
        r,
        rgba(color, 0.4),
        rgba('#343434', 0.4),
        1.4
      );
    }
  }

  private drawCozyHouse(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    glowColor: string,
    roofColor: string
  ): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#343434';
    ctx.lineWidth = 2.1;
    ctx.fillRect(-38, -74, 76, 74);
    ctx.strokeRect(-38, -74, 76, 74);
    ctx.fillStyle = rgba(roofColor, 0.85);
    ctx.beginPath();
    ctx.moveTo(-46, -74);
    ctx.lineTo(0, -112);
    ctx.lineTo(46, -74);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = rgba(glowColor, 0.95);
    ctx.fillRect(-14, -52, 28, 24);
    ctx.strokeRect(-14, -52, 28, 24);
    this.sketchLine(ctx, 0, -52, 0, -28, 501, '#343434', 1.4);
    this.sketchLine(ctx, -14, -40, 14, -40, 502, '#343434', 1.4);
    ctx.restore();
  }

  private drawButterfly(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    time: number,
    color: string
  ): void {
    const px = x + Math.sin(time * 1.7) * 16;
    const py = y + Math.cos(time * 2.5) * 10;
    const flap = 0.55 + Math.abs(Math.sin(time * 9)) * 0.45;
    ctx.save();
    ctx.translate(px, py);
    ctx.scale(flap, 1);
    this.sketchCircle(ctx, -7, -3, 7, rgba(color, 0.92), '#343434', 1.4);
    this.sketchCircle(ctx, 7, -3, 7, rgba(color, 0.92), '#343434', 1.4);
    this.sketchCircle(ctx, -5, 5, 5, rgba(color, 0.85), '#343434', 1.3);
    this.sketchCircle(ctx, 5, 5, 5, rgba(color, 0.85), '#343434', 1.3);
    ctx.restore();
  }

  private drawNpc(
    ctx: CanvasRenderingContext2D,
    scene: SceneDefinition,
    state: RenderContextState,
    assets: LoadedGameAssets
  ): void {
    const choiceId = state.memory.choices[scene.id];
    const pickedOpt = choiceId ? scene.choices.find((c) => c.id === choiceId) : null;
    const revealStart = state.revealTimestamps[scene.id];
    const revealElapsed =
      choiceId && revealStart !== undefined ? Math.max(0, state.time - revealStart) : choiceId ? 2.0 : 0;

    // Two-stage emotional reveal:
    // 0..1.4s -> authentic hidden emotion face (sad / frustrated / shy) in full color
    // >= 1.4s -> joyful relief (happy)
    const mood: NpcMood = !pickedOpt
      ? scene.initialNpcMood
      : revealElapsed < 1.4
      ? scene.initialNpcMood
      : pickedOpt.npcReactionMood;

    const colorStrength = !pickedOpt ? 0.22 : clamp01(0.22 + (revealElapsed / 0.75) * 0.78);
    const x = scene.worldX;

    ctx.save();
    ctx.fillStyle = rgba('#B9B6AE', 0.45);
    ctx.beginPath();
    ctx.ellipse(x, 2, 26, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const customImg = assets.npcs[scene.id];
    ctx.save();
    // Fade NPC softly while hidden without triggering expensive software ctx.filter on mobile
    if (colorStrength < 0.99) {
      ctx.globalAlpha = 0.78 + colorStrength * 0.22;
    }

    if (customImg) {
      const scale = NPC_WORLD_HEIGHT / customImg.height;
      const w = customImg.width * scale;
      const h = customImg.height * scale;
      ctx.drawImage(customImg, x - w / 2, -h + 4, w, h);
    } else {
      const breathe = Math.sin(state.time * 2.2 + scene.order) * 0.014;
      ctx.save();
      ctx.translate(x, 0);
      ctx.scale(1 - breathe * 0.4, 1 + breathe);

      this.sketchLine(ctx, -11, -48, -12, -2, 601, '#343434', 4.5);
      this.sketchLine(ctx, 11, -48, 12, -2, 602, '#343434', 4.5);
      ctx.fillStyle = '#343434';
      ctx.beginPath();
      ctx.ellipse(-14, -2, 9, 4.5, 0, 0, Math.PI * 2);
      ctx.ellipse(14, -2, 9, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#343434';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(-17, -104, 34, 58, 16);
      ctx.fill();
      ctx.stroke();

      if (mood === 'happy') {
        this.sketchLine(ctx, -16, -94, -34, -122, 603, '#343434', 4);
        this.sketchLine(ctx, 16, -94, 34, -122, 604, '#343434', 4);
        this.sketchCircle(ctx, -35, -124, 5, '#343434', '#343434', 0);
        this.sketchCircle(ctx, 35, -124, 5, '#343434', '#343434', 0);
      } else if (mood === 'sad' || mood === 'shy') {
        this.sketchLine(ctx, -16, -94, -10, -56, 605, '#343434', 4);
        this.sketchLine(ctx, 16, -94, 10, -56, 606, '#343434', 4);
        this.sketchCircle(ctx, -9, -54, 4.8, '#343434', '#343434', 0);
        this.sketchCircle(ctx, 9, -54, 4.8, '#343434', '#343434', 0);
      } else {
        this.sketchLine(ctx, -16, -94, -26, -58, 607, '#343434', 4);
        this.sketchLine(ctx, 16, -94, 26, -58, 608, '#343434', 4);
        this.sketchCircle(ctx, -27, -56, 4.8, '#343434', '#343434', 0);
        this.sketchCircle(ctx, 27, -56, 4.8, '#343434', '#343434', 0);
      }

      const accColor = pickedOpt
        ? scene.accessoryColor
        : rgba('#B9B6AE', 0.85);

      if (scene.accessoryType === 'scarf') {
        ctx.fillStyle = accColor;
        ctx.strokeStyle = '#343434';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.roundRect(-19, -110, 38, 12, 6);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(10, -102);
        ctx.lineTo(28, -82);
        ctx.lineTo(15, -76);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (scene.accessoryType === 'satchel') {
        ctx.strokeStyle = accColor;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(-14, -98);
        ctx.lineTo(15, -62);
        ctx.stroke();
        ctx.fillStyle = accColor;
        ctx.strokeStyle = '#343434';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.roundRect(8, -68, 16, 16, 4);
        ctx.fill();
        ctx.stroke();
      }

      this.sketchCircle(ctx, 0, -138, 34, '#FFFFFF', '#343434', 4.2);

      if (scene.accessoryType === 'cap') {
        ctx.fillStyle = accColor;
        ctx.strokeStyle = '#343434';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(0, -148, 28, Math.PI, Math.PI * 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        this.sketchLine(ctx, -28, -148, -42, -145, 619, '#343434', 3.4);
      }

      ctx.fillStyle = '#343434';
      ctx.strokeStyle = '#343434';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';

      if (mood === 'happy') {
        ctx.beginPath();
        ctx.arc(-11, -138, 4.5, Math.PI, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(11, -138, 4.5, Math.PI, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, -129, 7, 0.15, Math.PI - 0.15);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.ellipse(-11, -138, 3.6, 6, 0, 0, Math.PI * 2);
        ctx.ellipse(11, -138, 3.6, 6, 0, 0, Math.PI * 2);
        ctx.fill();

        if (mood === 'sad' || mood === 'frustrated') {
          this.sketchLine(ctx, -16, -149, -7, -147, 621, '#343434', 2.2);
          this.sketchLine(ctx, 16, -149, 7, -147, 622, '#343434', 2.2);
          ctx.beginPath();
          ctx.arc(0, -122, 6, Math.PI + 0.3, Math.PI * 2 - 0.3);
          ctx.stroke();
        } else if (mood === 'shy') {
          ctx.fillStyle = rgba('#E8AEB5', pickedOpt ? 0.65 : 0.3);
          ctx.beginPath();
          ctx.arc(-17, -129, 4.5, 0, Math.PI * 2);
          ctx.arc(17, -129, 4.5, 0, Math.PI * 2);
          ctx.fill();
          this.sketchLine(ctx, -4, -126, 4, -126, 623, '#343434', 2.4);
        } else {
          ctx.beginPath();
          ctx.arc(0, -130, 5.5, 0.2, Math.PI - 0.2);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
    ctx.restore();

    // Hidden "..." bubble above head (glides down and fades gently when revealed!)
    const bob = Math.sin(state.time * 3 + scene.order) * 4;
    const baseBubbleY = -196 + bob;

    if (!pickedOpt) {
      ctx.save();
      ctx.fillStyle = '#F8F7F2';
      ctx.strokeStyle = '#343434';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(x - 20, baseBubbleY - 14, 40, 25, 11);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#343434';
      [-7, 0, 7].forEach((dx) => {
        ctx.beginPath();
        ctx.arc(x + dx, baseBubbleY - 1.5, 2.3, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
    } else {
      // Smoothly drop & fade the "..." bubble on reveal
      if (revealElapsed < 0.7) {
        const t = clamp01(revealElapsed / 0.7);
        ctx.save();
        ctx.globalAlpha = 1 - t;
        const dropY = baseBubbleY + t * 28;
        ctx.fillStyle = '#F8F7F2';
        ctx.strokeStyle = '#343434';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(x - 20, dropY - 14, 40, 25, 11);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#343434';
        [-7, 0, 7].forEach((dx) => {
          ctx.beginPath();
          ctx.arc(x + dx, dropY - 1.5, 2.3, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.restore();
      }

      // Show revealed true emotion tag briefly, then checkmark once happy
      if (revealElapsed >= 0.2 && revealElapsed < 1.6) {
        ctx.save();
        ctx.fillStyle = rgba(pickedOpt.accentColor, 0.92);
        ctx.strokeStyle = '#343434';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(x - 28, baseBubbleY - 18, 56, 26, 12);
        ctx.fill();
        ctx.stroke();
        ctx.font = '700 13px "Cairo", sans-serif';
        ctx.fillStyle = '#343434';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(scene.hiddenEmotionLabel, x, baseBubbleY - 5);
        ctx.restore();
      } else if (!state.dialogueOpen && revealElapsed >= 1.6) {
        ctx.save();
        ctx.fillStyle = rgba('#A8C9A0', 0.94);
        ctx.strokeStyle = '#343434';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(x - 18, baseBubbleY - 14, 36, 24, 10);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#343434';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(x - 6, baseBubbleY - 2);
        ctx.lineTo(x - 1, baseBubbleY + 3);
        ctx.lineTo(x + 7, baseBubbleY - 6);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  private drawSadCarChild(
    ctx: CanvasRenderingContext2D,
    memory: WorldMemory,
    time: number,
    assets: LoadedGameAssets
  ): void {
    const x = WORLD_CONFIG.sadChildX;
    const happy = memory.returnedCar;

    // Small wooden sitting stool/box
    ctx.save();
    ctx.fillStyle = rgba('#B9B6AE', 0.45);
    ctx.strokeStyle = '#343434';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x - 22, -24, 44, 24, 6);
    ctx.fill();
    ctx.stroke();

    // Child character sitting/standing
    ctx.translate(x, happy ? 0 : -14);
    const breathe = Math.sin(time * 2.2) * 0.015;
    ctx.scale(1 - breathe * 0.4, 1 + breathe);

    // Legs
    this.sketchLine(ctx, -9, -38, -10, 0, 811, '#343434', 4.2);
    this.sketchLine(ctx, 9, -38, 10, 0, 812, '#343434', 4.2);

    // Body
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#343434';
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.roundRect(-16, -92, 32, 54, 15);
    ctx.fill();
    ctx.stroke();

    // Striped cozy vest accent
    ctx.fillStyle = happy ? '#F4D77A' : '#7FA9C9';
    ctx.strokeStyle = '#343434';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(-14, -90, 28, 16, 8);
    ctx.fill();
    ctx.stroke();

    // Arms
    if (happy) {
      this.sketchLine(ctx, -14, -82, -30, -108, 813, '#343434', 3.8);
      this.sketchLine(ctx, 14, -82, 30, -108, 814, '#343434', 3.8);
    } else {
      this.sketchLine(ctx, -14, -82, -10, -48, 813, '#343434', 3.8);
      this.sketchLine(ctx, 14, -82, 10, -48, 814, '#343434', 3.8);
    }

    // Head
    this.sketchCircle(ctx, 0, -124, 31, '#FFFFFF', '#343434', 4.0);

    // Face
    ctx.fillStyle = '#343434';
    ctx.strokeStyle = '#343434';
    ctx.lineWidth = 2.4;
    if (happy) {
      ctx.beginPath();
      ctx.arc(-10, -124, 4.2, Math.PI, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(10, -124, 4.2, Math.PI, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -115, 6.5, 0.15, Math.PI - 0.15);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.ellipse(-10, -124, 3.4, 5.5, 0, 0, Math.PI * 2);
      ctx.ellipse(10, -124, 3.4, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      this.sketchLine(ctx, -15, -135, -6, -132, 815, '#343434', 2.0);
      this.sketchLine(ctx, 15, -135, 6, -132, 816, '#343434', 2.0);
      ctx.beginPath();
      ctx.arc(0, -110, 5.5, Math.PI + 0.3, Math.PI * 2 - 0.3);
      ctx.stroke();
    }
    ctx.restore();

    if (happy) {
      this.drawToyCar(ctx, x - 52, 0, 0.92, time, false, assets);
    } else {
      // Tiny car thought bubble above sad 4th child
      const bob = Math.sin(time * 2.8) * 3.5;
      ctx.save();
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#343434';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(x - 24, -196 + bob, 48, 26, 11);
      ctx.fill();
      ctx.stroke();
      ctx.font = '700 13px "Cairo", sans-serif';
      ctx.fillStyle = '#343434';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('عربيتي؟', x, -183 + bob);
      ctx.restore();
    }
  }

  private drawMissingHintArrows(
    ctx: CanvasRenderingContext2D,
    minVisX: number,
    maxVisX: number,
    memory: WorldMemory,
    props: InteractivePropState,
    time: number
  ): void {
    const missingSet = new Set<StarId>();
    for (const s of STARS) {
      if (!memory.collectedStarIds.includes(s.id)) {
        missingSet.add(s.id);
      }
    }

    const spots: { x: number; y: number }[] = [];
    for (const s of STARS) {
      if (!missingSet.has(s.id)) continue;
      if (s.id === 'star_loyalty') {
        if (!memory.hasLostCar) {
          spots.push({ x: WORLD_CONFIG.lostCarX, y: 65 });
        } else {
          spots.push({ x: WORLD_CONFIG.sadChildX, y: 185 });
        }
      } else if (s.id === 'star_explorer' && props.treeSearchStep === 2) {
        spots.push({ x: TREE_STAR_X, y: 65 });
      } else if (s.id === 'star_cuteness' && props.cutenessStarDropped) {
        spots.push({ x: CAT_STAR_X, y: 80 });
      } else if (s.id === 'star_curiosity' && props.curiosityStarDropped) {
        spots.push({ x: BELL_STAR_X, y: 80 });
      } else {
        spots.push({ x: s.defaultHintX, y: s.defaultHintY });
      }
    }

    const bob = Math.sin(time * 5) * 6;
    for (const spot of spots) {
      if (spot.x < minVisX || spot.x > maxVisX) continue;
      const tipY = -spot.y - 26 + bob;
      ctx.save();
      // Badge "جرب هنا"
      ctx.fillStyle = '#F4D77A';
      ctx.strokeStyle = '#343434';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(spot.x - 36, tipY - 34, 72, 24, 10);
      ctx.fill();
      ctx.stroke();

      ctx.font = '800 13px "Cairo", sans-serif';
      ctx.fillStyle = '#343434';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('جرب هنا', spot.x, tipY - 22);

      // Downward arrow triangle
      ctx.fillStyle = '#F4D77A';
      ctx.beginPath();
      ctx.moveTo(spot.x - 7, tipY - 10);
      ctx.lineTo(spot.x + 7, tipY - 10);
      ctx.lineTo(spot.x, tipY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawHero(
    ctx: CanvasRenderingContext2D,
    hero: HeroRenderState,
    _memory: WorldMemory,
    assets: LoadedGameAssets,
    time: number
  ): void {
    // Driving mode: render uploaded Car image flipped by direction instead of walk frames
    if (hero.isDrivingCar) {
      ctx.save();
      ctx.fillStyle = rgba('#B9B6AE', 0.45);
      ctx.beginPath();
      ctx.ellipse(hero.x, 3, 74, 8.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      const carImg = assets.realCar;
      if (carImg) {
        const metrics = assets.realCarMetrics;
        const targetCarWidth = 192;
        const scale = targetCarWidth / (metrics?.widthSpan ?? carImg.width);
        const drawW = carImg.width * scale;
        const drawH = carImg.height * scale;
        const anchorX = (metrics?.anchorX ?? carImg.width / 2) * scale;
        const wheelBottomY = (metrics?.wheelBottomY ?? carImg.height - 4) * scale;
        const rumbleY = hero.isCarMoving
          ? Math.sin(time * 30) * 1.8
          : Math.sin(time * 10) * 0.45;

        ctx.save();
        ctx.translate(hero.x, -hero.jumpY + rumbleY);
        ctx.scale(hero.facing, 1);
        ctx.drawImage(carImg, -anchorX, -wheelBottomY, drawW, drawH);
        ctx.restore();
      }
      return;
    }

    // Shadow shrinks smoothly during jump
    const airScale = Math.max(0.45, 1 - hero.jumpY / 240);
    ctx.save();
    ctx.fillStyle = rgba('#B9B6AE', 0.5 * airScale);
    ctx.beginPath();
    ctx.ellipse(hero.x, 2, 26 * airScale, 5.5 * airScale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Hand-drawn pencil parachute above hero when gliding down from cloud star
    if (hero.parachuteActive && hero.jumpY > 6) {
      const sway = Math.sin(time * 3.5) * 0.08;
      ctx.save();
      ctx.translate(hero.x, -hero.jumpY - 145);
      ctx.rotate(sway);

      this.sketchLine(ctx, -38, -42, -10, 48, 951, '#343434', 1.5);
      this.sketchLine(ctx, 38, -42, 10, 48, 952, '#343434', 1.5);
      this.sketchLine(ctx, 0, -45, 0, 42, 953, '#343434', 1.3);

      ctx.fillStyle = rgba('#7FA9C9', 0.85);
      ctx.strokeStyle = '#343434';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, -42, 42, Math.PI, Math.PI * 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = rgba('#F4D77A', 0.9);
      ctx.beginPath();
      ctx.moveTo(-14, -42);
      ctx.quadraticCurveTo(0, -86, 14, -42);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.restore();
    }

    let spriteKey: HeroSpriteKey;
    let isWalkFrame = false;
    let isJumpFrame = false;

    if (hero.jumpFrameIndex !== null) {
      spriteKey = JUMP_FRAME_KEYS[hero.jumpFrameIndex];
      isJumpFrame = true;
    } else if (hero.isWalking) {
      const idx =
        ((hero.walkFrameIndex % WALK_FRAME_KEYS.length) + WALK_FRAME_KEYS.length) %
        WALK_FRAME_KEYS.length;
      spriteKey = WALK_FRAME_KEYS[idx];
      isWalkFrame = true;
    } else if (hero.pose !== 'side_standing') {
      spriteKey = hero.pose;
    } else if (hero.idleStage === 'relax') {
      spriteKey = 'calm';
    } else if (hero.idleStage === 'standstill') {
      spriteKey = 'front_standing';
    } else {
      spriteKey = 'side_standing';
    }

    const img =
      assets.hero[spriteKey] ?? assets.hero.side_standing ?? assets.hero.front_standing;
    if (!img) return;

    const metrics = assets.heroMetrics[spriteKey];
    const standingMetrics = assets.heroMetrics.side_standing;

    let scale: number;
    if (isWalkFrame) {
      // Unified height across all 8 walk frames eliminates per-frame scale wobble
      const refWalkH = assets.walkRefBodyHeight || 105;
      scale = HERO_TARGET_BODY_HEIGHT / refWalkH;
    } else if (isJumpFrame) {
      // Slightly smaller nimble jump proportion matching Stand/Walk head sizing cleanly
      const refJumpH = assets.jumpRefBodyHeight || 178;
      scale = (HERO_TARGET_BODY_HEIGHT * 0.74) / refJumpH;
    } else {
      const refStandingH = standingMetrics?.bodyHeight ?? 161;
      scale = HERO_TARGET_BODY_HEIGHT / refStandingH;
    }

    const drawW = Math.round(img.width * scale);
    const drawH = Math.round(img.height * scale);
    const anchorX = Math.round((metrics?.anchorX ?? img.width / 2) * scale);
    const footBottomY = Math.round((metrics?.footBottomY ?? img.height - 4) * scale);

    const isFrontIdleBreathing = spriteKey === 'front_standing' && !isWalkFrame && !isJumpFrame;
    const breatheBobY = isFrontIdleBreathing ? Math.sin(time * 2.5) * 3.0 : 0;
    const breatheY =
      isWalkFrame || isJumpFrame
        ? 1
        : isFrontIdleBreathing
        ? 1 + Math.sin(time * 2.5) * 0.018
        : 1 + Math.sin(time * 2.2) * 0.009;
    const breatheX =
      isWalkFrame || isJumpFrame
        ? 1
        : isFrontIdleBreathing
        ? 1 - Math.sin(time * 2.5) * 0.01
        : 1 - Math.sin(time * 2.2) * 0.004;

    const isDirectional =
      isWalkFrame || isJumpFrame || spriteKey === 'side_standing';
    const drawFacing = isDirectional ? hero.facing : 1;

    ctx.save();
    ctx.translate(Math.round(hero.x), Math.round(-hero.jumpY + breatheBobY));
    ctx.scale(drawFacing * hero.squashX * breatheX, hero.squashY * breatheY);
    ctx.drawImage(img, -anchorX, -footBottomY, drawW, drawH);
    ctx.restore();
  }

  private drawParticles(ctx: CanvasRenderingContext2D, particles: Particle[]): void {
    for (const p of particles) {
      const alpha = clamp01(p.life / p.maxLife);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.globalAlpha = alpha;

      if (p.kind === 'heart') {
        ctx.fillStyle = p.color;
        ctx.strokeStyle = '#343434';
        ctx.lineWidth = 1.4;
        const s = p.size * 0.65;
        ctx.beginPath();
        ctx.moveTo(0, s * 0.8);
        ctx.bezierCurveTo(-s * 1.4, -s * 0.3, -s * 0.6, -s * 1.3, 0, -s * 0.4);
        ctx.bezierCurveTo(s * 0.6, -s * 1.3, s * 1.4, -s * 0.3, 0, s * 0.8);
        ctx.fill();
        ctx.stroke();
      } else if (p.kind === 'star') {
        ctx.fillStyle = p.color;
        ctx.strokeStyle = '#343434';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 0.55, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }
}
