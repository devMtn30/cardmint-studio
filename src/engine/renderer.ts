import JSZip from 'jszip';
import { FREE_LIMITS } from '../config/monetization';
import { getBackgroundById, getTemplateById } from '../data/presets';
import type { AspectRatioKey, BackgroundPreset, ExportScale, FontStyleKey, StudioState } from '../types/studio';
import { wrapTextLines } from './textLayout';

export interface RenderOptions {
  scale: ExportScale;
  isPro: boolean;
  previewProLock?: boolean;
  mockupImage?: HTMLImageElement | null;
  logoImage?: HTMLImageElement | null;
}

export function getCanvasDimensions(
  aspectRatio: AspectRatioKey,
  scale: ExportScale = 1,
): { width: number; height: number; baseWidth: number; baseHeight: number } {
  const baseMap: Record<AspectRatioKey, { width: number; height: number }> = {
    '4:5': { width: 1080, height: 1350 },
    '1:1': { width: 1080, height: 1080 },
    '16:9': { width: 1280, height: 720 },
    og: { width: 1200, height: 630 },
  };
  const base = baseMap[aspectRatio] ?? baseMap['4:5'];
  return {
    baseWidth: base.width,
    baseHeight: base.height,
    width: base.width * scale,
    height: base.height * scale,
  };
}

export function canExportCurrentConfig(
  state: StudioState,
  isPro: boolean,
  options?: { bulkZip?: boolean },
): { allowed: boolean; reason?: 'watermark' | 'scale' | 'template' | 'zip' | 'slides' } {
  if (isPro) return { allowed: true };
  if (options?.bulkZip) return { allowed: false, reason: 'zip' };
  const template = getTemplateById(state.templateId);
  if (template.isPro) return { allowed: false, reason: 'template' };
  if (!state.showWatermark) return { allowed: false, reason: 'watermark' };
  if (state.exportScale > FREE_LIMITS.maxExportScale) return { allowed: false, reason: 'scale' };
  if (state.mode === 'carousel' && state.carouselSlides.length > FREE_LIMITS.maxCarouselSlides) {
    return { allowed: false, reason: 'slides' };
  }
  return { allowed: true };
}

function getFontFamily(style: FontStyleKey): string {
  switch (style) {
    case 'editorial':
      return '"Georgia", "Nanum Myeongjo", "Noto Serif KR", serif';
    case 'mono':
      return '"JetBrains Mono", "Pretendard Variable", ui-monospace, monospace';
    case 'modern':
    default:
      return '"Pretendard Variable", "Pretendard", "Plus Jakarta Sans", system-ui, sans-serif';
  }
}

export function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawBackground(
  ctx: CanvasRenderingContext2D,
  bg: BackgroundPreset,
  width: number,
  height: number,
  showGrid: boolean,
): void {
  const rad = (bg.angleDeg * Math.PI) / 180;
  const cx = width / 2;
  const cy = height / 2;
  const len = Math.max(width, height) * 0.72;
  const grad = ctx.createLinearGradient(
    cx - Math.cos(rad) * len,
    cy - Math.sin(rad) * len,
    cx + Math.cos(rad) * len,
    cy + Math.sin(rad) * len,
  );
  grad.addColorStop(0, bg.stops[0]);
  grad.addColorStop(0.55, bg.stops[1]);
  grad.addColorStop(1, bg.stops[2] ?? bg.stops[1]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Ambient mesh glows
  const g1 = ctx.createRadialGradient(
    width * 0.18,
    height * 0.15,
    10,
    width * 0.18,
    height * 0.15,
    width * 0.65,
  );
  g1.addColorStop(0, bg.glowColor);
  g1.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, width, height);

  if (bg.glowColor2) {
    const g2 = ctx.createRadialGradient(
      width * 0.85,
      height * 0.85,
      10,
      width * 0.85,
      height * 0.85,
      width * 0.6,
    );
    g2.addColorStop(0, bg.glowColor2);
    g2.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, width, height);
  }

  if (showGrid) {
    ctx.fillStyle = bg.dotColor;
    const step = 36;
    for (let x = step / 2; x < width; x += step) {
      for (let y = step / 2; y < height; y += step) {
        ctx.beginPath();
        ctx.arc(x, y, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function drawBrandAvatar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  accent: string,
  name: string,
  logoImage?: HTMLImageElement | null,
): void {
  ctx.save();
  drawRoundedRect(ctx, x, y, size, size, size * 0.3);
  ctx.clip();
  if (logoImage && logoImage.width > 0 && logoImage.height > 0) {
    ctx.drawImage(logoImage, x, y, size, size);
  } else {
    ctx.fillStyle = accent;
    ctx.fillRect(x, y, size, size);
    ctx.fillStyle = '#090B10';
    ctx.font = `800 ${Math.round(size * 0.5)}px "Pretendard Variable", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText((name.trim()[0] ?? 'C').toUpperCase(), x + size / 2, y + size / 2 + 1);
  }
  ctx.restore();
}

function drawPill(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  bgColor: string,
  textColor: string,
  font: string,
  padX = 20,
  height = 42,
): number {
  ctx.save();
  ctx.font = font;
  const textW = ctx.measureText(text).width;
  const pillW = Math.ceil(textW + padX * 2);
  drawRoundedRect(ctx, x, y, pillW, height, height / 2);
  ctx.fillStyle = bgColor;
  ctx.fill();
  ctx.fillStyle = textColor;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + padX, y + height / 2 + 1);
  ctx.restore();
  return pillW;
}

function drawWatermark(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  bg: BackgroundPreset,
): void {
  const label = 'Made with CardMint';
  ctx.save();
  ctx.font = '700 20px "Plus Jakarta Sans", "Pretendard Variable", sans-serif';
  const textW = ctx.measureText(label).width;
  const pillW = textW + 46;
  const pillH = 38;
  const x = width - pillW - 34;
  const y = height - pillH - 28;
  drawRoundedRect(ctx, x, y, pillW, pillH, 19);
  ctx.fillStyle = bg.type === 'light' ? 'rgba(15, 23, 42, 0.86)' : 'rgba(9, 11, 16, 0.72)';
  ctx.fill();
  ctx.strokeStyle = bg.type === 'light' ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Mint spark dot
  ctx.beginPath();
  ctx.arc(x + 20, y + pillH / 2, 5, 0, Math.PI * 2);
  ctx.fillStyle = '#10B981';
  ctx.fill();

  ctx.fillStyle = '#F8FAFC';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 32, y + pillH / 2 + 1);
  ctx.restore();
}

function drawProPreviewTag(ctx: CanvasRenderingContext2D, width: number): void {
  ctx.save();
  const label = 'PRO PREVIEW';
  ctx.font = '800 18px "JetBrains Mono", monospace';
  const w = ctx.measureText(label).width + 32;
  const x = width - w - 34;
  const y = 28;
  drawRoundedRect(ctx, x, y, w, 34, 17);
  ctx.fillStyle = 'rgba(245, 158, 11, 0.94)';
  ctx.fill();
  ctx.fillStyle = '#090B10';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 16, y + 18);
  ctx.restore();
}

function renderCarouselSlide(
  ctx: CanvasRenderingContext2D,
  state: StudioState,
  bg: BackgroundPreset,
  width: number,
  height: number,
  slideIndex: number,
  logoImage?: HTMLImageElement | null,
): void {
  const slide = state.carouselSlides[slideIndex] ?? state.carouselSlides[0]!;
  const total = state.carouselSlides.length;
  const accent = state.brand.accentColor;
  const family = getFontFamily(state.fontStyle);
  const padX = Math.round(width * 0.085);
  const padY = Math.round(height * 0.085);
  const innerW = width - padX * 2;
  const isCompact = height < 900;

  // Inner subtle frame card
  drawRoundedRect(ctx, padX * 0.55, padY * 0.55, width - padX * 1.1, height - padY * 1.1, 36);
  ctx.fillStyle = bg.cardSurface;
  ctx.fill();
  ctx.strokeStyle = bg.cardBorder;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Top bar: eyebrow + slide counter
  const pillFont = `700 ${isCompact ? 18 : 22}px "JetBrains Mono", "Pretendard Variable", sans-serif`;
  const badgeBg = bg.type === 'light' ? 'rgba(5, 150, 105, 0.12)' : 'rgba(255,255,255,0.1)';
  if (slide.eyebrow.trim()) {
    drawPill(ctx, slide.eyebrow.toUpperCase(), padX, padY, badgeBg, accent, pillFont, 22, isCompact ? 38 : 44);
  }

  ctx.font = `700 ${isCompact ? 20 : 24}px "JetBrains Mono", monospace`;
  ctx.fillStyle = bg.mutedColor;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    `${String(slideIndex + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`,
    width - padX,
    padY + (isCompact ? 19 : 22),
  );

  // Accent bar
  const titleTop = padY + (isCompact ? 96 : 165);
  drawRoundedRect(ctx, padX, titleTop - 32, 76, 8, 4);
  ctx.fillStyle = accent;
  ctx.fill();

  // Headline
  const titleSize = isCompact ? 54 : 74;
  const titleLineH = Math.round(titleSize * 1.24);
  ctx.font = `800 ${titleSize}px ${family}`;
  ctx.fillStyle = bg.textColor;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  const titleLines = wrapTextLines(
    slide.title,
    innerW,
    (s) => ctx.measureText(s).width,
    isCompact ? 3 : 4,
  );
  titleLines.forEach((line, idx) => {
    ctx.fillText(line, padX, titleTop + idx * titleLineH);
  });

  // Body
  const bodyTop = titleTop + titleLines.length * titleLineH + (isCompact ? 32 : 52);
  const bodySize = isCompact ? 27 : 34;
  const bodyLineH = Math.round(bodySize * 1.52);
  ctx.font = `500 ${bodySize}px ${family}`;
  ctx.fillStyle = bg.mutedColor;
  const maxBodyLines = Math.max(2, Math.floor((height - padY - 140 - bodyTop) / bodyLineH));
  const bodyLines = wrapTextLines(slide.body, innerW, (s) => ctx.measureText(s).width, maxBodyLines);
  bodyLines.forEach((line, idx) => {
    ctx.fillText(line, padX, bodyTop + idx * bodyLineH);
  });

  // Progress dots
  const footerY = height - padY - 78;
  ctx.strokeStyle = bg.cardBorder;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(padX, footerY - 26);
  ctx.lineTo(width - padX, footerY - 26);
  ctx.stroke();

  // Left brand identity
  drawBrandAvatar(ctx, padX, footerY, 52, accent, state.brand.name, logoImage);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = `700 22px ${family}`;
  ctx.fillStyle = bg.textColor;
  ctx.fillText(state.brand.name, padX + 68, footerY + 2);
  ctx.font = `500 18px "JetBrains Mono", monospace`;
  ctx.fillStyle = bg.mutedColor;
  ctx.fillText(state.brand.handle, padX + 68, footerY + 29);

  // Right footnote / progress
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.font = `700 20px ${family}`;
  ctx.fillStyle = accent;
  ctx.fillText(slide.footnote, width - padX, footerY + 26);

  // Small slide progress indicators centered bottom above watermark safe zone
  const dotY = footerY - 58;
  const dotCount = Math.min(total, 10);
  const dotGap = 14;
  let dotX = padX;
  for (let i = 0; i < dotCount; i += 1) {
    const isActive = i === slideIndex;
    const dw = isActive ? 34 : 10;
    drawRoundedRect(ctx, dotX, dotY, dw, 10, 5);
    ctx.fillStyle = isActive ? accent : bg.cardBorder;
    ctx.fill();
    dotX += dw + dotGap;
  }
}

function renderQuoteCard(
  ctx: CanvasRenderingContext2D,
  state: StudioState,
  bg: BackgroundPreset,
  width: number,
  height: number,
  logoImage?: HTMLImageElement | null,
): void {
  const quote = state.quote;
  const accent = state.brand.accentColor;
  const family = getFontFamily(state.fontStyle);
  const padX = Math.round(width * 0.085);
  const cardW = width - padX * 2;
  const cardH = Math.round(height * 0.72);
  const cardX = padX;
  const cardY = Math.round((height - cardH) / 2);

  // Shadow
  ctx.save();
  ctx.shadowColor = bg.type === 'light' ? 'rgba(15, 23, 42, 0.14)' : 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = 60;
  ctx.shadowOffsetY = 24;
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 36);
  if (quote.cardTone === 'editorial-light') {
    ctx.fillStyle = 'rgba(255,255,255,0.96)';
  } else if (quote.cardTone === 'neon-border') {
    ctx.fillStyle = 'rgba(10, 14, 22, 0.9)';
  } else {
    ctx.fillStyle = bg.cardSurface;
  }
  ctx.fill();
  ctx.restore();

  // Border
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 36);
  if (quote.cardTone === 'neon-border') {
    const borderGrad = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY + cardH);
    borderGrad.addColorStop(0, accent);
    borderGrad.addColorStop(1, '#38BDF8');
    ctx.strokeStyle = borderGrad;
    ctx.lineWidth = 4;
  } else {
    ctx.strokeStyle = quote.cardTone === 'editorial-light' ? 'rgba(15,23,42,0.12)' : bg.cardBorder;
    ctx.lineWidth = 2;
  }
  ctx.stroke();

  const useLightText =
    quote.cardTone === 'neon-border' || (quote.cardTone === 'glass-dark' && bg.type !== 'light');
  const innerTextColor = useLightText ? '#F8FAFC' : '#0F172A';
  const innerMutedColor = useLightText ? '#94A3B8' : '#475569';
  const innerPad = Math.round(cardW * 0.085);

  // Oversized opening quote mark
  ctx.font = '800 112px Georgia, serif';
  ctx.fillStyle = accent;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('“', cardX + innerPad - 8, cardY + innerPad * 0.5);

  // Quote body centered vertically inside upper area
  const qSize = width >= 1200 ? 40 : cardH < 700 ? 34 : 46;
  const qLineH = Math.round(qSize * 1.48);
  ctx.font = `700 ${qSize}px ${family}`;
  ctx.fillStyle = innerTextColor;
  const lines = wrapTextLines(
    quote.text,
    cardW - innerPad * 2,
    (s) => ctx.measureText(s).width,
    7,
  );
  const textAreaTop = cardY + innerPad + 68;
  const textAreaH = cardH - innerPad * 2 - 170;
  const blockH = lines.length * qLineH;
  const startY = textAreaTop + Math.max(0, (textAreaH - blockH) / 2);

  lines.forEach((line, idx) => {
    ctx.fillText(line, cardX + innerPad, startY + idx * qLineH);
  });

  // Author row
  const rowY = cardY + cardH - innerPad - 58;
  drawBrandAvatar(ctx, cardX + innerPad, rowY, 60, accent, quote.author, logoImage);
  ctx.font = `800 24px ${family}`;
  ctx.fillStyle = innerTextColor;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  const authorW = ctx.measureText(quote.author).width;
  ctx.fillText(quote.author, cardX + innerPad + 78, rowY + 4);

  if (quote.verified) {
    const bx = cardX + innerPad + 78 + authorW + 14;
    const by = rowY + 17;
    ctx.beginPath();
    ctx.arc(bx, by, 11, 0, Math.PI * 2);
    ctx.fillStyle = accent;
    ctx.fill();
    ctx.strokeStyle = '#090B10';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(bx - 5, by);
    ctx.lineTo(bx - 1, by + 4);
    ctx.lineTo(bx + 6, by - 4);
    ctx.stroke();
  }

  ctx.font = '500 19px "JetBrains Mono", monospace';
  ctx.fillStyle = innerMutedColor;
  ctx.fillText(`${quote.handle}  ·  ${quote.source}`, cardX + innerPad + 78, rowY + 34);
}

function drawDemoDashboard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  accent: string,
  isMobileFrame = false,
): void {
  ctx.save();
  ctx.fillStyle = '#0B1019';
  ctx.fillRect(x, y, w, h);

  const isPortrait = isMobileFrame || h > w * 1.15;

  if (isPortrait) {
    const p = Math.max(14, Math.round(w * 0.065));
    const topInset = isMobileFrame ? 52 : Math.max(18, Math.round(w * 0.08));
    const innerW = w - p * 2;

    // Header row safely below Dynamic Island
    ctx.fillStyle = '#F8FAFC';
    ctx.font = `700 ${Math.max(14, Math.round(w * 0.055))}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('Revenue', x + p, y + topInset, Math.max(60, innerW * 0.6));

    ctx.fillStyle = accent;
    ctx.font = `700 ${Math.max(11, Math.round(w * 0.04))}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'right';
    ctx.fillText('+184%', x + w - p, y + topInset + 3, Math.max(40, innerW * 0.35));

    // Hero MRR Card (full width)
    const heroTop = y + topInset + Math.round(h * 0.075);
    const heroH = Math.round(h * 0.16);
    drawRoundedRect(ctx, x + p, heroTop, innerW, heroH, 14);
    ctx.fillStyle = '#131B2B';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#94A3B8';
    ctx.font = `600 ${Math.max(10, Math.round(w * 0.036))}px "JetBrains Mono", monospace`;
    ctx.fillText('MRR', x + p + 14, heroTop + 14, innerW - 28);

    ctx.fillStyle = accent;
    ctx.font = `800 ${Math.max(18, Math.round(w * 0.085))}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText('$14,820', x + p + 14, heroTop + Math.round(heroH * 0.42), innerW - 28);

    // 2-column compact metric cards
    const gap = Math.round(p * 0.65);
    const subTop = heroTop + heroH + gap;
    const subH = Math.round(h * 0.145);
    const mW = (innerW - gap) / 2;
    const subMetrics = [
      { label: 'EXPORTS', value: '48.9K' },
      { label: 'CONV.', value: '6.4%' },
    ];
    subMetrics.forEach((m, i) => {
      const mx = x + p + i * (mW + gap);
      drawRoundedRect(ctx, mx, subTop, mW, subH, 12);
      ctx.fillStyle = '#131B2B';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.fillStyle = '#94A3B8';
      ctx.font = `600 ${Math.max(9, Math.round(w * 0.03))}px "JetBrains Mono", monospace`;
      ctx.fillText(m.label, mx + 12, subTop + 12, Math.max(40, mW - 24));

      ctx.fillStyle = '#F8FAFC';
      ctx.font = `800 ${Math.max(14, Math.round(w * 0.062))}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(m.value, mx + 12, subTop + Math.round(subH * 0.44), Math.max(40, mW - 24));
    });

    // 7-bar mobile chart panel
    const chartTop = subTop + subH + gap;
    const chartH = Math.max(60, y + h - p - chartTop);
    drawRoundedRect(ctx, x + p, chartTop, innerW, chartH, 14);
    ctx.fillStyle = '#111827';
    ctx.fill();

    const mobileBars = [0.32, 0.48, 0.4, 0.64, 0.72, 0.84, 0.96];
    const barInnerW = innerW - 28;
    const step = barInnerW / mobileBars.length;
    mobileBars.forEach((ratio, idx) => {
      const bw = Math.max(8, step * 0.58);
      const bh = Math.max(10, (chartH - 32) * ratio);
      const bx = x + p + 14 + idx * step;
      const by = chartTop + chartH - 16 - bh;
      drawRoundedRect(ctx, bx, by, bw, bh, 6);
      ctx.fillStyle = idx >= mobileBars.length - 2 ? accent : 'rgba(56, 189, 248, 0.55)';
      ctx.fill();
    });

    ctx.restore();
    return;
  }

  const p = Math.max(18, Math.round(w * 0.04));
  // Header strip
  ctx.fillStyle = '#F8FAFC';
  ctx.font = `700 ${Math.max(14, Math.round(w * 0.025))}px "Plus Jakarta Sans", sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('Revenue Overview', x + p, y + p, Math.max(80, (w - p * 2) * 0.65));

  ctx.fillStyle = accent;
  ctx.font = `700 ${Math.max(12, Math.round(w * 0.018))}px "JetBrains Mono", monospace`;
  ctx.textAlign = 'right';
  ctx.fillText('+184% MoM', x + w - p, y + p + 2, Math.max(60, (w - p * 2) * 0.3));

  // Metric cards
  const cardTop = y + p + Math.round(h * 0.14);
  const gap = Math.round(p * 0.7);
  const mW = (w - p * 2 - gap * 2) / 3;
  const mH = Math.round(h * 0.24);
  const metrics = [
    { label: 'MRR', value: '$14,820' },
    { label: 'EXPORTS', value: '48,910' },
    { label: 'CONV.', value: '6.4%' },
  ];
  metrics.forEach((m, i) => {
    const mx = x + p + i * (mW + gap);
    drawRoundedRect(ctx, mx, cardTop, mW, mH, 12);
    ctx.fillStyle = '#131B2B';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#94A3B8';
    ctx.font = `600 ${Math.max(10, Math.round(w * 0.015))}px "JetBrains Mono", monospace`;
    ctx.fillText(m.label, mx + 14, cardTop + 14, Math.max(40, mW - 24));

    ctx.fillStyle = i === 0 ? accent : '#F8FAFC';
    ctx.font = `800 ${Math.max(14, Math.round(w * 0.028))}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(m.value, mx + 14, cardTop + Math.round(mH * 0.45), Math.max(40, mW - 24));
  });

  // Bar chart
  const chartTop = cardTop + mH + Math.round(h * 0.08);
  const chartH = Math.max(40, y + h - p - chartTop);
  drawRoundedRect(ctx, x + p, chartTop, w - p * 2, chartH, 14);
  ctx.fillStyle = '#111827';
  ctx.fill();

  const bars = [0.28, 0.42, 0.36, 0.54, 0.62, 0.58, 0.74, 0.85, 0.78, 0.96];
  const barInnerW = w - p * 2 - 36;
  const step = barInnerW / bars.length;
  bars.forEach((ratio, idx) => {
    const bw = Math.max(8, step * 0.62);
    const bh = Math.max(10, (chartH - 34) * ratio);
    const bx = x + p + 18 + idx * step;
    const by = chartTop + chartH - 16 - bh;
    drawRoundedRect(ctx, bx, by, bw, bh, 6);
    ctx.fillStyle = idx >= bars.length - 2 ? accent : 'rgba(56, 189, 248, 0.55)';
    ctx.fill();
  });

  ctx.restore();
}

function renderMockup(
  ctx: CanvasRenderingContext2D,
  state: StudioState,
  bg: BackgroundPreset,
  width: number,
  height: number,
  mockupImage?: HTMLImageElement | null,
): void {
  const m = state.mockup;
  const accent = state.brand.accentColor;
  const family = getFontFamily(state.fontStyle);
  const pad = Math.max(24, Math.min(140, m.padding));

  // Header text above frame
  const headerTop = Math.round(height * 0.055);
  let textBottomY = headerTop;
  if (m.badge.trim()) {
    ctx.font = '700 18px "JetBrains Mono", monospace';
    const bw = ctx.measureText(m.badge.toUpperCase()).width + 36;
    drawPill(
      ctx,
      m.badge.toUpperCase(),
      (width - bw) / 2,
      headerTop,
      bg.type === 'light' ? 'rgba(5,150,105,0.12)' : 'rgba(255,255,255,0.12)',
      accent,
      '700 18px "JetBrains Mono", monospace',
      18,
      36,
    );
    textBottomY += 50;
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.font = `800 ${height >= 1000 ? 48 : 38}px ${family}`;
  ctx.fillStyle = bg.textColor;
  const titleLines = wrapTextLines(m.title, width - 120, (s) => ctx.measureText(s).width, 2);
  titleLines.forEach((line, idx) => {
    ctx.fillText(line, width / 2, textBottomY + idx * 52);
  });
  textBottomY += titleLines.length * 52 + 8;

  if (m.caption.trim()) {
    const capSize = height >= 1000 ? 24 : 20;
    const capLineH = capSize + 10;
    ctx.font = `500 ${capSize}px ${family}`;
    ctx.fillStyle = bg.mutedColor;
    const capLines = wrapTextLines(m.caption, width - 120, (s) => ctx.measureText(s).width, 2);
    capLines.forEach((line, idx) => {
      ctx.fillText(line, width / 2, textBottomY + idx * capLineH);
    });
    textBottomY += capLines.length * capLineH + 10;
  }

  // Frame bounding box
  const availTop = textBottomY + Math.round(pad * 0.28);
  const availBottom = height - Math.round(pad * 0.72) - 24;
  const availW = width - pad * 2.2;
  const availH = Math.max(200, availBottom - availTop);

  let frameW = availW;
  let frameH = availH;
  if (m.frame === 'iphone') {
    frameW = Math.min(availW, availH * 0.5);
    frameH = frameW / 0.5;
  } else {
    frameW = Math.min(availW, availH * 1.62);
    frameH = Math.min(availH, frameW / 1.5);
  }
  const fx = (width - frameW) / 2;
  const fy = availTop + (availH - frameH) / 2;

  ctx.save();
  ctx.translate(width / 2, fy + frameH / 2);
  ctx.rotate((m.tiltDeg * Math.PI) / 180);
  ctx.translate(-width / 2, -(fy + frameH / 2));

  // Realistic elevation shadow
  const shadowAlpha = Math.min(0.65, (m.shadow / 100) * 0.58);
  ctx.save();
  ctx.shadowColor = `rgba(0, 0, 0, ${shadowAlpha})`;
  ctx.shadowBlur = 18 + m.shadow * 0.72;
  ctx.shadowOffsetY = 12 + m.shadow * 0.26;
  drawRoundedRect(ctx, fx, fy, frameW, frameH, m.cornerRadius + (m.frame === 'iphone' ? 18 : 0));
  ctx.fillStyle = m.frame === 'iphone' ? '#0F172A' : '#111827';
  ctx.fill();
  ctx.restore();

  // Outer bezel
  drawRoundedRect(ctx, fx, fy, frameW, frameH, m.cornerRadius + (m.frame === 'iphone' ? 18 : 0));
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = m.frame === 'iphone' ? 5 : 2;
  ctx.stroke();

  let screenX = fx;
  let screenY = fy;
  let screenW = frameW;
  let screenH = frameH;
  let screenR = m.cornerRadius;

  if (m.frame === 'macos') {
    const barH = 42;
    drawRoundedRect(ctx, fx, fy, frameW, frameH, m.cornerRadius);
    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#1E2433';
    ctx.fillRect(fx, fy, frameW, barH);
    const colors = ['#EF4444', '#F59E0B', '#10B981'];
    colors.forEach((c, i) => {
      ctx.beginPath();
      ctx.arc(fx + 22 + i * 20, fy + barH / 2, 6, 0, Math.PI * 2);
      ctx.fillStyle = c;
      ctx.fill();
    });
    ctx.font = '600 15px "JetBrains Mono", monospace';
    ctx.fillStyle = '#94A3B8';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(m.title, fx + frameW / 2, fy + barH / 2 + 1, Math.max(80, frameW - 180));
    ctx.restore();
    screenY = fy + barH;
    screenH = frameH - barH;
    screenR = 0;
  } else if (m.frame === 'browser') {
    const barH = 52;
    drawRoundedRect(ctx, fx, fy, frameW, frameH, m.cornerRadius);
    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#1B2230';
    ctx.fillRect(fx, fy, frameW, barH);
    ['#EF4444', '#F59E0B', '#10B981'].forEach((c, i) => {
      ctx.beginPath();
      ctx.arc(fx + 22 + i * 18, fy + barH / 2, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = c;
      ctx.fill();
    });
    const urlW = Math.max(160, frameW * 0.56);
    drawRoundedRect(ctx, fx + (frameW - urlW) / 2, fy + 10, urlW, 32, 10);
    ctx.fillStyle = '#0F172A';
    ctx.fill();
    ctx.font = '500 14px "JetBrains Mono", monospace';
    ctx.fillStyle = '#CBD5E1';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(m.urlLabel, fx + frameW / 2, fy + barH / 2 + 1, Math.max(80, urlW - 24));
    ctx.restore();
    screenY = fy + barH;
    screenH = frameH - barH;
    screenR = 0;
  } else if (m.frame === 'iphone') {
    const bezel = 12;
    screenX = fx + bezel;
    screenY = fy + bezel;
    screenW = frameW - bezel * 2;
    screenH = frameH - bezel * 2;
    screenR = Math.max(16, m.cornerRadius + 8);
  }

  // Draw screen content clipped
  ctx.save();
  if (m.frame === 'macos' || m.frame === 'browser') {
    drawRoundedRect(ctx, fx, fy, frameW, frameH, m.cornerRadius);
    ctx.clip();
    ctx.beginPath();
    ctx.rect(screenX, screenY, screenW, screenH);
    ctx.clip();
  } else {
    drawRoundedRect(ctx, screenX, screenY, screenW, screenH, screenR);
    ctx.clip();
  }

  if (mockupImage && mockupImage.width > 0 && mockupImage.height > 0) {
    // Cover-fit image cleanly inside frame
    const imgRatio = mockupImage.width / mockupImage.height;
    const boxRatio = screenW / screenH;
    let dw = screenW;
    let dh = screenH;
    let dx = screenX;
    let dy = screenY;
    if (imgRatio > boxRatio) {
      dh = screenH;
      dw = screenH * imgRatio;
      dx = screenX - (dw - screenW) / 2;
    } else {
      dw = screenW;
      dh = screenW / imgRatio;
      dy = screenY - (dh - screenH) / 2;
    }
    ctx.drawImage(mockupImage, dx, dy, dw, dh);
  } else {
    drawDemoDashboard(ctx, screenX, screenY, screenW, screenH, accent, m.frame === 'iphone');
  }

  if (m.frame === 'iphone') {
    // Dynamic island
    const islandW = Math.round(screenW * 0.32);
    drawRoundedRect(ctx, screenX + (screenW - islandW) / 2, screenY + 12, islandW, 24, 12);
    ctx.fillStyle = '#090B10';
    ctx.fill();
  }
  ctx.restore();
  ctx.restore();
}

function renderThumbnail(
  ctx: CanvasRenderingContext2D,
  state: StudioState,
  bg: BackgroundPreset,
  width: number,
  height: number,
  logoImage?: HTMLImageElement | null,
): void {
  const t = state.thumbnail;
  const accent = state.brand.accentColor;
  const family = getFontFamily(state.fontStyle);
  const padX = Math.round(width * 0.08);
  const isCompactH = height < 700;
  const padY = Math.round(height * (isCompactH ? 0.075 : 0.1));
  const isCenter = t.layout === 'bold-center';
  const isSplit = t.layout === 'split';

  if (isSplit) {
    // Right accent panel
    const panelX = Math.round(width * 0.64);
    ctx.save();
    ctx.fillStyle = bg.type === 'light' ? 'rgba(15, 23, 42, 0.06)' : 'rgba(255,255,255,0.06)';
    ctx.fillRect(panelX, 0, width - panelX, height);
    ctx.strokeStyle = bg.cardBorder;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(panelX, 0);
    ctx.lineTo(panelX, height);
    ctx.stroke();

    // Stylized metric badge visual inside right panel
    const cardW = width - panelX - 72;
    const cardH = Math.round(height * 0.56);
    const cardX = panelX + 36;
    const cardY = Math.round((height - cardH) / 2);
    drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 28);
    ctx.fillStyle = bg.cardSurface;
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `800 34px "JetBrains Mono", monospace`;
    ctx.fillStyle = accent;
    ctx.fillText(t.metricBadge, cardX + cardW / 2, cardY + cardH * 0.34);

    // Mini trend line
    ctx.strokeStyle = accent;
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    const lx0 = cardX + 42;
    const lw = cardW - 84;
    const ly0 = cardY + cardH * 0.72;
    ctx.moveTo(lx0, ly0);
    ctx.lineTo(lx0 + lw * 0.28, ly0 - 26);
    ctx.lineTo(lx0 + lw * 0.52, ly0 - 14);
    ctx.lineTo(lx0 + lw * 0.76, ly0 - 66);
    ctx.lineTo(lx0 + lw, ly0 - 102);
    ctx.stroke();
    ctx.restore();
  }

  const maxHeadlineW = isSplit ? Math.round(width * 0.52) : width - padX * 2;
  const textX = isCenter ? width / 2 : padX;

  // Kicker pill
  ctx.font = '800 20px "JetBrains Mono", monospace';
  const kText = t.kicker.toUpperCase();
  const kW = ctx.measureText(kText).width + 44;
  drawPill(
    ctx,
    kText,
    isCenter ? (width - kW) / 2 : padX,
    padY,
    bg.type === 'light' ? 'rgba(5,150,105,0.14)' : 'rgba(255,255,255,0.12)',
    accent,
    '800 20px "JetBrains Mono", monospace',
    22,
    42,
  );

  // Giant headline with accentWord highlighting
  const hSize = isCompactH ? (isSplit ? 52 : 56) : isSplit ? 68 : height >= 1000 ? 86 : 78;
  const hLineH = Math.round(hSize * 1.18);
  ctx.font = `900 ${hSize}px ${family}`;
  ctx.textBaseline = 'top';
  ctx.textAlign = isCenter ? 'center' : 'left';
  const lines = wrapTextLines(t.headline, maxHeadlineW, (s) => ctx.measureText(s).width, 3);
  const startY = padY + (isCompactH ? 62 : 84);
  const accentWord = t.accentWord.trim();

  lines.forEach((line, idx) => {
    const ly = startY + idx * hLineH;
    if (accentWord && line.includes(accentWord)) {
      const splitIdx = line.indexOf(accentWord);
      const before = line.slice(0, splitIdx);
      const after = line.slice(splitIdx + accentWord.length);
      const totalW = ctx.measureText(line).width;
      let cursorX = isCenter ? width / 2 - totalW / 2 : textX;
      ctx.textAlign = 'left';

      if (before) {
        ctx.fillStyle = bg.textColor;
        ctx.fillText(before, cursorX, ly);
        cursorX += ctx.measureText(before).width;
      }

      const wordW = ctx.measureText(accentWord).width;
      drawRoundedRect(ctx, cursorX - 10, ly - 4, wordW + 20, hSize + 10, 14);
      ctx.fillStyle = accent;
      ctx.fill();
      ctx.fillStyle = '#090B10';
      ctx.fillText(accentWord, cursorX, ly);
      cursorX += wordW;

      if (after) {
        ctx.fillStyle = bg.textColor;
        ctx.fillText(after, cursorX, ly);
      }
      ctx.textAlign = isCenter ? 'center' : 'left';
    } else {
      ctx.fillStyle = bg.textColor;
      ctx.fillText(line, textX, ly);
    }
  });

  // Subheadline
  const subTop = startY + lines.length * hLineH + (isCompactH ? 18 : 34);
  const subSize = isCompactH ? 22 : 28;
  const subLineH = isCompactH ? 30 : 40;
  ctx.font = `600 ${subSize}px ${family}`;
  ctx.fillStyle = bg.mutedColor;
  const subLines = wrapTextLines(t.subheadline, maxHeadlineW, (s) => ctx.measureText(s).width, 2);
  subLines.forEach((line, idx) => {
    ctx.fillText(line, textX, subTop + idx * subLineH);
  });

  // Bottom bar
  const footY = height - padY - 12;
  if (!isCenter) {
    drawBrandAvatar(ctx, padX, footY - 40, 48, accent, state.brand.name, logoImage);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = `700 22px ${family}`;
    ctx.fillStyle = bg.textColor;
    ctx.fillText(state.brand.handle, padX + 64, footY - 16);

    if (!isSplit && t.metricBadge.trim()) {
      ctx.font = '800 22px "JetBrains Mono", monospace';
      const mw = ctx.measureText(t.metricBadge).width + 40;
      drawPill(ctx, t.metricBadge, width - padX - mw, footY - 40, accent, '#090B10', '800 22px "JetBrains Mono", monospace', 20, 46);
    }
  } else if (t.metricBadge.trim()) {
    ctx.font = '800 20px "JetBrains Mono", monospace';
    const mw = ctx.measureText(t.metricBadge).width + 40;
    drawPill(ctx, t.metricBadge, (width - mw) / 2, footY - 40, accent, '#090B10', '800 20px "JetBrains Mono", monospace', 20, 42);
  }
}

export function renderStudioCanvas(
  ctx: CanvasRenderingContext2D,
  state: StudioState,
  options: RenderOptions,
  slideIndexOverride?: number,
): void {
  const { baseWidth, baseHeight } = getCanvasDimensions(state.aspectRatio, options.scale);
  const bg = getBackgroundById(state.backgroundId);
  const tpl = getTemplateById(state.templateId);

  ctx.save();
  ctx.scale(options.scale, options.scale);

  drawBackground(ctx, bg, baseWidth, baseHeight, state.showGrid);

  if (state.mode === 'carousel') {
    const idx = slideIndexOverride ?? state.activeSlideIndex;
    renderCarouselSlide(ctx, state, bg, baseWidth, baseHeight, idx, options.logoImage);
  } else if (state.mode === 'quote') {
    renderQuoteCard(ctx, state, bg, baseWidth, baseHeight, options.logoImage);
  } else if (state.mode === 'mockup') {
    renderMockup(ctx, state, bg, baseWidth, baseHeight, options.mockupImage);
  } else if (state.mode === 'thumbnail') {
    renderThumbnail(ctx, state, bg, baseWidth, baseHeight, options.logoImage);
  }

  // Enforce watermark for Free tier automatically
  if (!options.isPro || state.showWatermark) {
    drawWatermark(ctx, baseWidth, baseHeight, bg);
  }

  if (options.previewProLock && !options.isPro && tpl.isPro) {
    drawProPreviewTag(ctx, baseWidth);
  }

  ctx.restore();
}

export function loadImageElement(src: string | null): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export async function exportCanvasPngBlob(
  state: StudioState,
  options: { scale: ExportScale; isPro: boolean; slideIndex?: number },
): Promise<Blob> {
  const dims = getCanvasDimensions(state.aspectRatio, options.scale);
  const canvas = document.createElement('canvas');
  canvas.width = dims.width;
  canvas.height = dims.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize Canvas 2D context');
  }
  const [mockupImage, logoImage] = await Promise.all([
    loadImageElement(state.mockup.imageDataUrl),
    loadImageElement(state.brand.logoDataUrl),
  ]);
  renderStudioCanvas(
    ctx,
    state,
    { scale: options.scale, isPro: options.isPro, mockupImage, logoImage },
    options.slideIndex,
  );
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('PNG export failed'));
    }, 'image/png');
  });
}

export async function exportCarouselZip(
  state: StudioState,
  options: { scale: ExportScale; isPro: boolean },
): Promise<Blob> {
  const zip = new JSZip();
  for (let i = 0; i < state.carouselSlides.length; i += 1) {
    const blob = await exportCanvasPngBlob(state, {
      scale: options.scale,
      isPro: options.isPro,
      slideIndex: i,
    });
    const filename = `cardmint-slide-${String(i + 1).padStart(2, '0')}.png`;
    zip.file(filename, blob);
  }
  return zip.generateAsync({ type: 'blob' });
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
