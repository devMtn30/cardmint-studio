import { describe, expect, it, vi } from 'vitest';
import { createInitialState, TEMPLATE_PRESETS } from '../data/presets';
import { canExportCurrentConfig, getCanvasDimensions, renderStudioCanvas } from '../engine/renderer';

function createSpyContext() {
  const fillText = vi.fn();
  const gradient = { addColorStop: vi.fn() };
  const ctx = {
    save: vi.fn(),
    restore: vi.fn(),
    scale: vi.fn(),
    translate: vi.fn(),
    rotate: vi.fn(),
    beginPath: vi.fn(),
    closePath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    arc: vi.fn(),
    arcTo: vi.fn(),
    rect: vi.fn(),
    clip: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    fillRect: vi.fn(),
    fillText,
    drawImage: vi.fn(),
    createLinearGradient: vi.fn(() => gradient),
    createRadialGradient: vi.fn(() => gradient),
    measureText: vi.fn((text: string) => ({ width: text.length * 10 })),
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineCap: 'butt',
    font: '',
    textAlign: 'left',
    textBaseline: 'top',
    shadowColor: '',
    shadowBlur: 0,
    shadowOffsetY: 0,
  } as unknown as CanvasRenderingContext2D;
  return { ctx, fillText };
}

describe('renderer & monetization gating', () => {
  it('computes exact dimensions across aspect ratios and scales', () => {
    expect(getCanvasDimensions('4:5', 1)).toMatchObject({ width: 1080, height: 1350 });
    expect(getCanvasDimensions('4:5', 2)).toMatchObject({ width: 2160, height: 2700 });
    expect(getCanvasDimensions('og', 1)).toMatchObject({ width: 1200, height: 630 });
  });

  it('renders all 4 modes cleanly and draws Free watermark', () => {
    for (const mode of ['carousel', 'quote', 'mockup', 'thumbnail'] as const) {
      const { ctx, fillText } = createSpyContext();
      const state = createInitialState('ko', mode);
      expect(() => renderStudioCanvas(ctx, state, { scale: 1, isPro: false })).not.toThrow();
      const drawn = fillText.mock.calls.map((c) => String(c[0]));
      expect(drawn).toContain('Made with CardMint');
    }
  });

  it('hides watermark when Pro user toggles watermark off', () => {
    const { ctx, fillText } = createSpyContext();
    const state = createInitialState('en', 'quote');
    state.showWatermark = false;
    renderStudioCanvas(ctx, state, { scale: 2, isPro: true });
    const drawn = fillText.mock.calls.map((c) => String(c[0]));
    expect(drawn).not.toContain('Made with CardMint');
  });

  it('enforces Free vs Pro gating accurately', () => {
    const state = createInitialState('ko', 'carousel');
    expect(canExportCurrentConfig(state, false)).toEqual({ allowed: true });

    state.showWatermark = false;
    expect(canExportCurrentConfig(state, false)).toEqual({ allowed: false, reason: 'watermark' });
    expect(canExportCurrentConfig(state, true)).toEqual({ allowed: true });

    state.showWatermark = true;
    state.exportScale = 4;
    expect(canExportCurrentConfig(state, false)).toEqual({ allowed: false, reason: 'scale' });

    const proTpl = TEMPLATE_PRESETS.find((t) => t.isPro)!;
    state.exportScale = 1;
    state.templateId = proTpl.id;
    expect(canExportCurrentConfig(state, false)).toEqual({ allowed: false, reason: 'template' });
    expect(canExportCurrentConfig(state, false, { bulkZip: true })).toEqual({
      allowed: false,
      reason: 'zip',
    });
  });

  it('renders portrait demo dashboard cleanly for iPhone mockup frame', () => {
    const { ctx, fillText } = createSpyContext();
    const state = createInitialState('en', 'mockup');
    state.aspectRatio = '4:5';
    state.mockup.frame = 'iphone';
    expect(() => renderStudioCanvas(ctx, state, { scale: 1, isPro: false })).not.toThrow();
    const drawn = fillText.mock.calls.map((c) => String(c[0]));
    expect(drawn).toContain('48.9K');
  });

  it('uses dark ink when a glass quote card is rendered over a light theme background', () => {
    const { ctx } = createSpyContext();
    const fillStylesUsed: string[] = [];
    const origFillText = ctx.fillText;
    ctx.fillText = vi.fn((text: string, x: number, y: number, maxWidth?: number) => {
      fillStylesUsed.push(String(ctx.fillStyle));
      return origFillText(text, x, y, maxWidth);
    }) as typeof ctx.fillText;

    const state = createInitialState('en', 'quote');
    state.backgroundId = 'mint-mist';
    state.quote.cardTone = 'glass-dark';
    renderStudioCanvas(ctx, state, { scale: 1, isPro: false });
    expect(fillStylesUsed).toContain('#0F172A');
  });
});
