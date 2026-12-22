import { useEffect, useRef, useState } from 'react';
import { Archive, Check, Copy, Download, Lock } from 'lucide-react';
import { UI_COPY } from '../data/i18n';
import {
  canExportCurrentConfig,
  getCanvasDimensions,
  loadImageElement,
  renderStudioCanvas,
} from '../engine/renderer';
import type { ExportScale, StudioState } from '../types/studio';

interface CanvasStageProps {
  state: StudioState;
  isPro: boolean;
  isExporting: boolean;
  onScaleChange: (scale: ExportScale) => void;
  onToggleWatermark: () => void;
  onSelectSlide: (index: number) => void;
  onExportPng: () => void;
  onCopyPng: () => void;
  onExportZip: () => void;
  onOpenUpgrade: () => void;
}

const SCALES: ExportScale[] = [1, 2, 4];

export function CanvasStage({
  state,
  isPro,
  isExporting,
  onScaleChange,
  onToggleWatermark,
  onSelectSlide,
  onExportPng,
  onCopyPng,
  onExportZip,
  onOpenUpgrade,
}: CanvasStageProps) {
  const t = UI_COPY[state.locale];
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [mockupImg, setMockupImg] = useState<HTMLImageElement | null>(null);
  const [logoImg, setLogoImg] = useState<HTMLImageElement | null>(null);
  const [fontsVersion, setFontsVersion] = useState(0);

  useEffect(() => {
    let active = true;
    loadImageElement(state.mockup.imageDataUrl).then((img) => {
      if (active) setMockupImg(img);
    });
    return () => {
      active = false;
    };
  }, [state.mockup.imageDataUrl]);

  useEffect(() => {
    let active = true;
    loadImageElement(state.brand.logoDataUrl).then((img) => {
      if (active) setLogoImg(img);
    });
    return () => {
      active = false;
    };
  }, [state.brand.logoDataUrl]);

  useEffect(() => {
    let active = true;
    if (document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (active) setFontsVersion((v) => v + 1);
      });
    }
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dims = getCanvasDimensions(state.aspectRatio, 1);
    canvas.width = dims.baseWidth;
    canvas.height = dims.baseHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    renderStudioCanvas(ctx, state, {
      scale: 1,
      isPro,
      previewProLock: true,
      mockupImage: mockupImg,
      logoImage: logoImg,
    });
  }, [state, isPro, mockupImg, logoImg, fontsVersion]);

  const exportCheck = canExportCurrentConfig(state, isPro);
  const exportDims = getCanvasDimensions(state.aspectRatio, state.exportScale);

  return (
    <section className="flex flex-col gap-3">
      {/* Stage Canvas Wrapper */}
      <div className="relative flex min-h-[380px] flex-col items-center justify-center overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0B0E15] p-4 shadow-2xl sm:min-h-[540px] sm:p-8">
        <div
          className="pointer-events-none absolute inset-0 opacity-35"
          style={{
            backgroundImage: 'radial-gradient(rgba(148,163,184,0.18) 1px, transparent 1px)',
            backgroundSize: '20px 20px',
          }}
        />
        <div className="relative z-10 flex w-full items-center justify-center">
          <canvas
            ref={canvasRef}
            aria-label="Live card preview"
            className="h-auto max-h-[60vh] w-auto max-w-full rounded-xl shadow-[0_24px_80px_rgba(0,0,0,0.65)] ring-1 ring-white/10"
          />
        </div>
        <div className="relative z-10 mt-3 font-mono text-[11px] text-slate-400">
          {exportDims.width} × {exportDims.height} px · PNG
        </div>
      </div>

      {/* Carousel Filmstrip */}
      {state.mode === 'carousel' && state.carouselSlides.length > 1 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {state.carouselSlides.map((slide, idx) => (
            <button
              key={slide.id}
              type="button"
              onClick={() => onSelectSlide(idx)}
              className={`min-w-[140px] max-w-[180px] shrink-0 rounded-xl border px-3 py-2 text-left transition ${
                idx === state.activeSlideIndex
                  ? 'border-emerald-400 bg-emerald-500/10'
                  : 'border-white/[0.08] bg-[#111520] hover:border-white/20'
              }`}
            >
              <span className="font-mono text-[10px] font-bold text-emerald-400">
                SLIDE {String(idx + 1).padStart(2, '0')}
              </span>
              <p className="mt-0.5 truncate text-xs font-semibold text-slate-100">
                {slide.title.replace(/\n/g, ' ')}
              </p>
            </button>
          ))}
        </div>
      )}

      {/* Export Action Bar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-white/[0.08] bg-[#111520] p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          {/* Scale Picker */}
          <div className="flex items-center gap-1 rounded-lg border border-white/[0.08] bg-[#0B0E16] p-1">
            {SCALES.map((s) => {
              const locked = s > 1 && !isPro;
              const active = state.exportScale === s;
              return (
                <button
                  key={s}
                  type="button"
                  onClick={() => (locked ? onOpenUpgrade() : onScaleChange(s))}
                  className={`flex items-center gap-1 rounded-md px-2.5 py-1 font-mono text-[11px] font-bold transition ${
                    active
                      ? 'bg-emerald-500 text-[#090B10]'
                      : 'text-slate-300 hover:bg-white/[0.06] hover:text-white'
                  }`}
                >
                  {locked && <Lock className="h-2.5 w-2.5 text-amber-400" />}
                  <span>{s}×</span>
                </button>
              );
            })}
          </div>

          {/* Watermark Toggle */}
          <button
            type="button"
            onClick={() => (isPro ? onToggleWatermark() : onOpenUpgrade())}
            className="flex items-center gap-2 rounded-lg border border-white/[0.08] bg-[#0B0E16] px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:border-white/25"
          >
            <span
              className={`flex h-4 w-4 items-center justify-center rounded border ${
                state.showWatermark || !isPro
                  ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300'
                  : 'border-slate-600'
              }`}
            >
              {(state.showWatermark || !isPro) && <Check className="h-3 w-3" />}
            </span>
            <span>{t.watermarkLabel}</span>
            {!isPro && <Lock className="h-3 w-3 text-amber-400" />}
          </button>
        </div>

        {/* Export Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isExporting}
            onClick={onCopyPng}
            className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#171C2B] px-3.5 text-xs font-bold text-slate-100 transition hover:border-white/30 hover:bg-[#1E2538] disabled:opacity-50 sm:flex-none"
          >
            <Copy className="h-3.5 w-3.5" />
            <span>{t.copyPng}</span>
          </button>

          {state.mode === 'carousel' && (
            <button
              type="button"
              disabled={isExporting}
              onClick={isPro ? onExportZip : onOpenUpgrade}
              className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 text-xs font-bold text-amber-200 transition hover:bg-amber-500/20 disabled:opacity-50 sm:flex-none"
            >
              {isPro ? <Archive className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
              <span>{t.exportZip}</span>
            </button>
          )}

          <button
            type="button"
            disabled={isExporting}
            onClick={exportCheck.allowed ? onExportPng : onOpenUpgrade}
            className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-400 px-4 text-xs font-extrabold text-[#090B10] shadow-lg shadow-emerald-500/25 transition hover:brightness-110 disabled:opacity-50 sm:flex-none"
          >
            {exportCheck.allowed ? <Download className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
            <span>{exportCheck.allowed ? t.exportPng : t.exportLockedPro}</span>
          </button>
        </div>
      </div>
    </section>
  );
}
