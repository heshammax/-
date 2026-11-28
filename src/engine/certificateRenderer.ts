import { CertificateBadge } from '../data/storyData';

function sketchRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  lineWidth: number
): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  ctx.beginPath();
  ctx.moveTo(x, y + 2);
  ctx.quadraticCurveTo(x + w * 0.5, y - 3, x + w, y + 1);
  ctx.quadraticCurveTo(x + w + 3, y + h * 0.5, x + w - 1, y + h);
  ctx.quadraticCurveTo(x + w * 0.5, y + h + 3, x + 2, y + h - 1);
  ctx.quadraticCurveTo(x - 3, y + h * 0.5, x, y + 2);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}

function drawHandStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  fill: string
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = fill;
  ctx.strokeStyle = '#343434';
  ctx.lineWidth = 2.2;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : outerR * 0.48;
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawCornerFlower(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  petalColor: string
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = '#343434';
  ctx.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    ctx.fillStyle = petalColor;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 12, Math.sin(a) * 12, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = '#F4D77A';
  ctx.beginPath();
  ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawTopGoldMedal(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number
): void {
  ctx.save();
  ctx.translate(cx, cy);

  // Two flowing ribbons behind medal
  ctx.strokeStyle = '#343434';
  ctx.lineWidth = 2.4;
  ctx.lineJoin = 'round';

  // Left blue ribbon
  ctx.fillStyle = '#7FA9C9';
  ctx.beginPath();
  ctx.moveTo(-22, 16);
  ctx.lineTo(-34, 60);
  ctx.lineTo(-18, 50);
  ctx.lineTo(-8, 64);
  ctx.lineTo(0, 22);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Right coral-pink ribbon
  ctx.fillStyle = '#E8AEB5';
  ctx.beginPath();
  ctx.moveTo(22, 16);
  ctx.lineTo(34, 60);
  ctx.lineTo(18, 50);
  ctx.lineTo(8, 64);
  ctx.lineTo(0, 22);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Soft gold aura
  const aura = ctx.createRadialGradient(0, 0, 10, 0, 0, 56);
  aura.addColorStop(0, 'rgba(244, 215, 122, 0.55)');
  aura.addColorStop(1, 'rgba(244, 215, 122, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 0, 56, 0, Math.PI * 2);
  ctx.fill();

  // Scalloped golden outer medallion edge
  ctx.fillStyle = '#F4D77A';
  ctx.strokeStyle = '#343434';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  const points = 24;
  for (let i = 0; i < points; i++) {
    const a = (i / points) * Math.PI * 2;
    const r = i % 2 === 0 ? 40 : 35.5;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Inner embossed gold ring
  ctx.fillStyle = '#FFF5CC';
  ctx.beginPath();
  ctx.arc(0, 0, 29, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Center star
  drawHandStar(ctx, 0, -5, 13.5, '#F4D77A');

  // Crisp "10" stamp inside lower medal face
  ctx.fillStyle = '#343434';
  ctx.font = '800 13px "Readex Pro", "Cairo", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('10', 0, 17);

  ctx.restore();
}

export interface CertificateRenderOptions {
  playerName: string;
  badge: CertificateBadge;
  starsCollected: number;
  totalStars: number;
  heroImage?: HTMLImageElement;
  templateImage?: HTMLImageElement;
}

function fitCertificateFont(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  startSize: number,
  minSize: number,
  weight: string,
  family: string
): number {
  let size = startSize;
  while (size > minSize) {
    ctx.font = `${weight} ${size}px ${family}`;
    if (ctx.measureText(text).width <= maxWidth) {
      return size;
    }
    size -= 1;
  }
  ctx.font = `${weight} ${minSize}px ${family}`;
  return minSize;
}

function renderTemplateCertificate(
  ctx: CanvasRenderingContext2D,
  templateImg: HTMLImageElement,
  options: CertificateRenderOptions
): void {
  // Render at crisp 2x resolution matching the 709x532 uploaded templates
  const S = 2;
  const W = 709 * S;
  const H = 532 * S;
  ctx.canvas.width = W;
  ctx.canvas.height = H;

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(templateImg, 0, 0, W, H);

  ctx.direction = 'rtl';
  ctx.textAlign = 'center';

  const safeName = options.playerName.trim() || 'صديقنا الجميل';

  // 1. Player Name centered directly above the hand-drawn name line (x=282..492, y=256)
  ctx.fillStyle = '#242424';
  ctx.textBaseline = 'alphabetic';
  fitCertificateFont(
    ctx,
    safeName,
    218 * S,
    26 * S,
    15 * S,
    '800',
    '"Readex Pro", "Cairo", sans-serif'
  );
  ctx.fillText(safeName, 387 * S, 248 * S);

  // 2. Earned Trait Title inside the "لقبك:" box (free slot left of pre-printed "لقبك:" at x=246..442, y=273..314)
  ctx.fillStyle = '#242424';
  ctx.textBaseline = 'middle';
  fitCertificateFont(
    ctx,
    options.badge.title,
    184 * S,
    22 * S,
    13 * S,
    '800',
    '"Cairo", "Readex Pro", sans-serif'
  );
  ctx.fillText(options.badge.title, 344 * S, 294 * S);

  // 3. Short Trait Subtitle centered between the two dashes (-  -) at x=236..534, y=343
  ctx.fillStyle = '#343434';
  ctx.textBaseline = 'middle';
  fitCertificateFont(
    ctx,
    options.badge.subtitle,
    286 * S,
    16 * S,
    10.5 * S,
    '700',
    '"Cairo", sans-serif'
  );
  ctx.fillText(options.badge.subtitle, 385 * S, 343 * S);

  // 4. Collected Star Count ONLY on the 0-9 stars template (between "جمعت" and "من 10 نجوم في رحلتك")
  if (options.starsCollected < options.totalStars) {
    ctx.fillStyle = '#0B57D0';
    ctx.textBaseline = 'middle';
    ctx.font = `800 ${17.5 * S}px "Readex Pro", "Cairo", sans-serif`;
    ctx.fillText(String(options.starsCollected), 427 * S, 372 * S);
  }

  ctx.restore();
}

export function renderCertificateToCanvas(
  canvas: HTMLCanvasElement,
  options: CertificateRenderOptions
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  if (options.templateImage) {
    renderTemplateCertificate(ctx, options.templateImage, options);
    return;
  }

  const W = 1200;
  const H = 850;
  canvas.width = W;
  canvas.height = H;

  const hasGoldMedal = Boolean(options.badge.grandBadgeTitle);

  ctx.fillStyle = '#F8F7F2';
  ctx.fillRect(0, 0, W, H);

  const topGlow = ctx.createRadialGradient(140, 120, 10, 140, 120, 290);
  topGlow.addColorStop(0, `${options.badge.accentColor}45`);
  topGlow.addColorStop(1, 'rgba(248, 247, 242, 0)');
  ctx.fillStyle = topGlow;
  ctx.fillRect(0, 0, W, H);

  const bottomGlow = ctx.createRadialGradient(W - 160, H - 140, 10, W - 160, H - 140, 310);
  bottomGlow.addColorStop(0, 'rgba(168, 201, 160, 0.28)');
  bottomGlow.addColorStop(1, 'rgba(248, 247, 242, 0)');
  ctx.fillStyle = bottomGlow;
  ctx.fillRect(0, 0, W, H);

  sketchRect(ctx, 42, 42, W - 84, H - 84, '#343434', 4);
  sketchRect(ctx, 60, 60, W - 120, H - 120, '#B9B6AE', 2.2);

  drawCornerFlower(ctx, 96, 96, '#E8AEB5');
  drawCornerFlower(ctx, W - 96, 96, '#7FA9C9');
  drawHandStar(ctx, 98, H - 98, 22, '#F4D77A');
  drawHandStar(ctx, W - 98, H - 98, 22, '#A8C9A0');

  if (options.heroImage) {
    const targetH = 265;
    const scale = targetH / options.heroImage.height;
    const drawW = options.heroImage.width * scale;
    ctx.drawImage(options.heroImage, 118, H - 120 - targetH, drawW, targetH);
  }

  const textCenterX = options.heroImage ? W * 0.56 : W * 0.5;
  ctx.save();
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#343434';

  // Top Round Golden Medal when all 10 stars are collected
  if (hasGoldMedal) {
    drawTopGoldMedal(ctx, textCenterX, 122);
    ctx.font = '800 18px "Cairo", sans-serif';
    ctx.fillStyle = '#55524C';
    ctx.fillText('وسام الـ ١٠ نجوم الذهبي', textCenterX, 204);
  }

  const titleY = hasGoldMedal ? 256 : 168;
  ctx.font = `800 ${hasGoldMedal ? 46 : 52}px "Readex Pro", "Cairo", sans-serif`;
  ctx.fillStyle = '#343434';
  ctx.fillText('شهادة تقدير من حكاية جواك', textCenterX, titleY);

  ctx.strokeStyle = '#F4D77A';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(textCenterX - 210, titleY + 22);
  ctx.quadraticCurveTo(textCenterX, titleY + 15, textCenterX + 210, titleY + 24);
  ctx.stroke();

  const introY = hasGoldMedal ? 318 : 258;
  ctx.font = '600 28px "Cairo", sans-serif';
  ctx.fillStyle = '#55524C';
  ctx.fillText('تُقدّم بكل حب إلى البطل:', textCenterX, introY);

  const safeName = options.playerName.trim() || 'صديقنا الجميل';
  const nameY = hasGoldMedal ? 392 : 340;
  ctx.font = '800 58px "Readex Pro", "Cairo", sans-serif';
  ctx.fillStyle = '#343434';
  ctx.fillText(safeName, textCenterX, nameY);

  ctx.strokeStyle = '#343434';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(textCenterX - 185, nameY + 24);
  ctx.quadraticCurveTo(textCenterX, nameY + 19, textCenterX + 185, nameY + 26);
  ctx.stroke();

  // Trait-based Title Box
  const boxY = hasGoldMedal ? 446 : 400;
  ctx.fillStyle = `${options.badge.accentColor}65`;
  ctx.beginPath();
  ctx.roundRect(textCenterX - 255, boxY, 510, 72, 20);
  ctx.fill();
  sketchRect(ctx, textCenterX - 255, boxY, 510, 72, '#343434', 2.8);

  ctx.font = '800 32px "Cairo", sans-serif';
  ctx.fillStyle = '#343434';
  ctx.fillText(`لقبك: ${options.badge.title}`, textCenterX, boxY + 47);

  ctx.font = '600 24px "Cairo", sans-serif';
  ctx.fillStyle = '#343434';
  ctx.fillText(options.badge.subtitle, textCenterX, boxY + 116);

  // Stars summary
  const starsY = hasGoldMedal ? 632 : 636;
  drawHandStar(ctx, textCenterX + 180, starsY - 9, 16, '#F4D77A');
  ctx.font = '700 27px "Cairo", sans-serif';
  ctx.fillText(
    `جمعت ${options.starsCollected} من ${options.totalStars} نجوم في رحلتك`,
    textCenterX - 12,
    starsY
  );

  ctx.font = '700 27px "Cairo", sans-serif';
  ctx.fillStyle = '#343434';
  ctx.fillText('مع كل الحب — فريق لعبة حكاية جواك', textCenterX, 742);

  ctx.restore();
}

export function downloadCertificatePng(
  options: CertificateRenderOptions
): void {
  const offscreen = document.createElement('canvas');
  renderCertificateToCanvas(offscreen, options);
  const dataUrl = offscreen.toDataURL('image/png');
  const link = document.createElement('a');
  const cleanName = (options.playerName.trim() || 'بطل').replace(/\s+/g, '-');
  link.download = `شهادة-حكاية-جواك-${cleanName}.png`;
  link.href = dataUrl;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
