import { useState, type ChangeEvent, type DragEvent } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Image as ImageIcon,
  Lock,
  Plus,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { FREE_LIMITS } from '../config/monetization';
import { UI_COPY } from '../data/i18n';
import { BACKGROUND_PRESETS } from '../data/presets';
import type {
  AspectRatioKey,
  CarouselSlide,
  FontStyleKey,
  MockupFrameStyle,
  QuoteContent,
  StudioState,
  TemplatePreset,
  ThumbnailLayoutStyle,
} from '../types/studio';
import { TemplatePicker } from './TemplatePicker';

interface ControlPanelProps {
  state: StudioState;
  isPro: boolean;
  onSelectTemplate: (tpl: TemplatePreset) => void;
  onUpdateState: (updater: (prev: StudioState) => StudioState) => void;
  onAddSlide: () => void;
  onDuplicateSlide: (index: number) => void;
  onDeleteSlide: (index: number) => void;
  onMoveSlide: (index: number, delta: -1 | 1) => void;
  onAutoSplit: (rawText: string) => void;
  onUploadImage: (file: File, target: 'mockup' | 'logo') => void;
  onOpenUpgrade: () => void;
}

type PanelTab = 'content' | 'style' | 'brand';

const ACCENT_SWATCHES = ['#10B981', '#38BDF8', '#A78BFA', '#F59E0B', '#FB7185', '#F97316', '#22D3EE', '#E2E8F0'];
const ASPECT_OPTIONS: { key: AspectRatioKey; label: string }[] = [
  { key: '4:5', label: '4:5 SNS' },
  { key: '1:1', label: '1:1 Square' },
  { key: '16:9', label: '16:9 YT' },
  { key: 'og', label: 'OG 1200' },
];
const FRAME_OPTIONS: { key: MockupFrameStyle; label: string }[] = [
  { key: 'macos', label: 'macOS' },
  { key: 'browser', label: 'Browser' },
  { key: 'iphone', label: 'iPhone' },
  { key: 'floating', label: 'Floating' },
];

export function ControlPanel({
  state,
  isPro,
  onSelectTemplate,
  onUpdateState,
  onAddSlide,
  onDuplicateSlide,
  onDeleteSlide,
  onMoveSlide,
  onAutoSplit,
  onUploadImage,
  onOpenUpgrade,
}: ControlPanelProps) {
  const t = UI_COPY[state.locale];
  const [tab, setTab] = useState<PanelTab>('content');
  const [splitText, setSplitText] = useState('');
  const [isDragging, setIsDragging] = useState(false);

  const activeSlide: CarouselSlide = state.carouselSlides[state.activeSlideIndex] ?? state.carouselSlides[0]!;
  const isAtFreeSlideCap = !isPro && state.carouselSlides.length >= FREE_LIMITS.maxCarouselSlides;

  const updateSlide = (patch: Partial<CarouselSlide>) => {
    onUpdateState((prev) => ({
      ...prev,
      carouselSlides: prev.carouselSlides.map((slide, idx) =>
        idx === prev.activeSlideIndex ? { ...slide, ...patch } : slide,
      ),
    }));
  };

  const handleFileInput = (e: ChangeEvent<HTMLInputElement>, target: 'mockup' | 'logo') => {
    const file = e.target.files?.[0];
    if (file) onUploadImage(file, target);
    e.target.value = '';
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) onUploadImage(file, 'mockup');
  };

  return (
    <aside className="flex flex-col gap-4 rounded-2xl border border-white/[0.08] bg-[#111520] p-4 shadow-xl">
      <TemplatePicker
        mode={state.mode}
        locale={state.locale}
        activeTemplateId={state.templateId}
        isPro={isPro}
        onSelectTemplate={onSelectTemplate}
      />

      {/* Sub Tabs */}
      <div className="grid grid-cols-3 gap-1 rounded-xl border border-white/[0.08] bg-[#0B0E16] p-1">
        {(['content', 'style', 'brand'] as const).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`rounded-lg py-1.5 text-xs font-bold transition ${
              tab === key ? 'bg-white/10 text-white' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {key === 'content' ? t.contentTab : key === 'style' ? t.styleTab : t.brandTab}
          </button>
        ))}
      </div>

      {/* Content Tab */}
      {tab === 'content' && state.mode === 'carousel' && (
        <div className="space-y-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                {t.slidesLabel} ({state.carouselSlides.length}
                {!isPro ? `/${FREE_LIMITS.maxCarouselSlides}` : ''})
              </span>
              <button
                type="button"
                onClick={isAtFreeSlideCap ? onOpenUpgrade : onAddSlide}
                className="flex items-center gap-1 rounded-lg bg-emerald-500/15 px-2.5 py-1 text-[11px] font-bold text-emerald-300 transition hover:bg-emerald-500/25"
              >
                {isAtFreeSlideCap ? <Lock className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
                <span>{t.addSlide}</span>
              </button>
            </div>

            {isAtFreeSlideCap && (
              <p className="rounded-lg border border-amber-500/25 bg-amber-500/10 px-2.5 py-1.5 text-[11px] leading-snug text-amber-200">
                {t.freeSlideCapNotice}
              </p>
            )}

            <div className="flex flex-wrap gap-1.5">
              {state.carouselSlides.map((slide, idx) => (
                <button
                  key={slide.id}
                  type="button"
                  onClick={() => onUpdateState((prev) => ({ ...prev, activeSlideIndex: idx }))}
                  className={`rounded-lg border px-2.5 py-1 font-mono text-xs font-bold transition ${
                    idx === state.activeSlideIndex
                      ? 'border-emerald-400 bg-emerald-500 text-[#090B10]'
                      : 'border-white/10 bg-[#0B0E16] text-slate-300 hover:border-white/25'
                  }`}
                >
                  {String(idx + 1).padStart(2, '0')}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={state.activeSlideIndex === 0}
                onClick={() => onMoveSlide(state.activeSlideIndex, -1)}
                aria-label="Move slide up"
                className="flex flex-1 items-center justify-center rounded-lg border border-white/[0.08] bg-[#0B0E16] py-1.5 text-slate-300 transition hover:border-white/25 disabled:opacity-35"
              >
                <ArrowUp className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={state.activeSlideIndex >= state.carouselSlides.length - 1}
                onClick={() => onMoveSlide(state.activeSlideIndex, 1)}
                aria-label="Move slide down"
                className="flex flex-1 items-center justify-center rounded-lg border border-white/[0.08] bg-[#0B0E16] py-1.5 text-slate-300 transition hover:border-white/25 disabled:opacity-35"
              >
                <ArrowDown className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => (isAtFreeSlideCap ? onOpenUpgrade() : onDuplicateSlide(state.activeSlideIndex))}
                aria-label="Duplicate slide"
                className="flex flex-1 items-center justify-center rounded-lg border border-white/[0.08] bg-[#0B0E16] py-1.5 text-slate-300 transition hover:border-white/25"
              >
                <Copy className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={state.carouselSlides.length <= 1}
                onClick={() => onDeleteSlide(state.activeSlideIndex)}
                aria-label="Delete slide"
                className="flex flex-1 items-center justify-center rounded-lg border border-white/[0.08] bg-[#0B0E16] py-1.5 text-rose-300 transition hover:border-rose-500/40 disabled:opacity-35"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="space-y-2.5">
            <label className="block space-y-1">
              <span className="text-[11px] font-semibold text-slate-400">{t.eyebrowLabel}</span>
              <input
                type="text"
                value={activeSlide.eyebrow}
                onChange={(e) => updateSlide({ eyebrow: e.target.value })}
                className="studio-input"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] font-semibold text-slate-400">{t.slideTitleLabel}</span>
              <textarea
                rows={2}
                value={activeSlide.title}
                onChange={(e) => updateSlide({ title: e.target.value })}
                className="studio-input resize-none"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] font-semibold text-slate-400">{t.slideBodyLabel}</span>
              <textarea
                rows={3}
                value={activeSlide.body}
                onChange={(e) => updateSlide({ body: e.target.value })}
                className="studio-input resize-none"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] font-semibold text-slate-400">{t.slideFootnoteLabel}</span>
              <input
                type="text"
                value={activeSlide.footnote}
                onChange={(e) => updateSlide({ footnote: e.target.value })}
                className="studio-input"
              />
            </label>
          </div>

          {/* Smart Auto-Split */}
          <div className="space-y-2 rounded-xl border border-emerald-500/20 bg-emerald-500/[0.04] p-3">
            <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-300">
              <Sparkles className="h-3.5 w-3.5" />
              <span>{t.autoSplitTitle}</span>
            </div>
            <textarea
              rows={3}
              value={splitText}
              onChange={(e) => setSplitText(e.target.value)}
              placeholder={t.autoSplitPlaceholder}
              className="studio-input resize-none text-xs"
            />
            <button
              type="button"
              onClick={() => {
                if (!splitText.trim()) return;
                onAutoSplit(splitText);
                setSplitText('');
              }}
              className="w-full rounded-lg bg-emerald-500/20 py-2 text-xs font-bold text-emerald-200 transition hover:bg-emerald-500/30"
            >
              {t.autoSplitAction}
            </button>
          </div>
        </div>
      )}

      {tab === 'content' && state.mode === 'quote' && (
        <div className="space-y-3">
          <label className="block space-y-1">
            <span className="text-[11px] font-semibold text-slate-400">{t.quoteTextLabel}</span>
            <textarea
              rows={4}
              value={state.quote.text}
              onChange={(e) =>
                onUpdateState((prev) => ({ ...prev, quote: { ...prev.quote, text: e.target.value } }))
              }
              className="studio-input resize-none"
            />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="block space-y-1">
              <span className="text-[11px] font-semibold text-slate-400">{t.quoteAuthorLabel}</span>
              <input
                type="text"
                value={state.quote.author}
                onChange={(e) =>
                  onUpdateState((prev) => ({ ...prev, quote: { ...prev.quote, author: e.target.value } }))
                }
                className="studio-input"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] font-semibold text-slate-400">{t.quoteHandleLabel}</span>
              <input
                type="text"
                value={state.quote.handle}
                onChange={(e) =>
                  onUpdateState((prev) => ({ ...prev, quote: { ...prev.quote, handle: e.target.value } }))
                }
                className="studio-input"
              />
            </label>
          </div>
          <label className="block space-y-1">
            <span className="text-[11px] font-semibold text-slate-400">{t.quoteSourceLabel}</span>
            <input
              type="text"
              value={state.quote.source}
              onChange={(e) =>
                onUpdateState((prev) => ({ ...prev, quote: { ...prev.quote, source: e.target.value } }))
              }
              className="studio-input"
            />
          </label>
          <div className="space-y-1.5">
            <span className="text-[11px] font-semibold text-slate-400">{t.quoteToneLabel}</span>
            <div className="grid grid-cols-3 gap-1.5">
              {(['glass-dark', 'editorial-light', 'neon-border'] as QuoteContent['cardTone'][]).map((tone) => (
                <button
                  key={tone}
                  type="button"
                  onClick={() =>
                    onUpdateState((prev) => ({ ...prev, quote: { ...prev.quote, cardTone: tone } }))
                  }
                  className={`rounded-lg border py-1.5 text-[11px] font-semibold transition ${
                    state.quote.cardTone === tone
                      ? 'border-emerald-400 bg-emerald-500/15 text-emerald-200'
                      : 'border-white/10 bg-[#0B0E16] text-slate-300 hover:border-white/25'
                  }`}
                >
                  {tone === 'glass-dark' ? 'Glass' : tone === 'editorial-light' ? 'Paper' : 'Neon'}
                </button>
              ))}
            </div>
          </div>
          <label className="flex items-center justify-between rounded-lg border border-white/[0.08] bg-[#0B0E16] px-3 py-2 text-xs text-slate-200">
            <span>{t.quoteVerifiedLabel}</span>
            <input
              type="checkbox"
              checked={state.quote.verified}
              onChange={(e) =>
                onUpdateState((prev) => ({ ...prev, quote: { ...prev.quote, verified: e.target.checked } }))
              }
              className="h-4 w-4 accent-emerald-500"
            />
          </label>
        </div>
      )}

      {tab === 'content' && state.mode === 'mockup' && (
        <div className="space-y-3">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`rounded-xl border border-dashed p-3 text-center transition ${
              isDragging
                ? 'border-emerald-400 bg-emerald-500/10'
                : 'border-white/20 bg-[#0B0E16] hover:border-white/35'
            }`}
          >
            <Upload className="mx-auto mb-1.5 h-5 w-5 text-emerald-400" />
            <p className="text-xs font-semibold text-slate-100">{t.mockupUploadLabel}</p>
            <p className="mt-0.5 text-[10px] text-slate-400">{t.mockupUploadHint}</p>
            <label className="mt-2.5 inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 text-[11px] font-bold text-white transition hover:bg-white/20">
              <ImageIcon className="h-3.5 w-3.5" />
              <span>Select PNG / JPG / WebP</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={(e) => handleFileInput(e, 'mockup')}
                className="hidden"
              />
            </label>
            {state.mockup.imageDataUrl && (
              <button
                type="button"
                onClick={() =>
                  onUpdateState((prev) => ({ ...prev, mockup: { ...prev.mockup, imageDataUrl: null } }))
                }
                className="mt-2 block w-full text-[11px] text-rose-300 hover:text-rose-200"
              >
                {t.mockupRemoveImg}
              </button>
            )}
          </div>

          <div className="space-y-1.5">
            <span className="text-[11px] font-semibold text-slate-400">{t.mockupFrameLabel}</span>
            <div className="grid grid-cols-4 gap-1.5">
              {FRAME_OPTIONS.map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() =>
                    onUpdateState((prev) => ({ ...prev, mockup: { ...prev.mockup, frame: opt.key } }))
                  }
                  className={`rounded-lg border py-1.5 text-[11px] font-semibold transition ${
                    state.mockup.frame === opt.key
                      ? 'border-emerald-400 bg-emerald-500/15 text-emerald-200'
                      : 'border-white/10 bg-[#0B0E16] text-slate-300 hover:border-white/25'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <label className="block space-y-1">
              <span className="text-[11px] font-semibold text-slate-400">{t.mockupBadgeLabel}</span>
              <input
                type="text"
                value={state.mockup.badge}
                onChange={(e) =>
                  onUpdateState((prev) => ({ ...prev, mockup: { ...prev.mockup, badge: e.target.value } }))
                }
                className="studio-input"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] font-semibold text-slate-400">{t.mockupUrlLabel}</span>
              <input
                type="text"
                value={state.mockup.urlLabel}
                onChange={(e) =>
                  onUpdateState((prev) => ({ ...prev, mockup: { ...prev.mockup, urlLabel: e.target.value } }))
                }
                className="studio-input"
              />
            </label>
          </div>
          <label className="block space-y-1">
            <span className="text-[11px] font-semibold text-slate-400">{t.mockupTitleLabel}</span>
            <input
              type="text"
              value={state.mockup.title}
              onChange={(e) =>
                onUpdateState((prev) => ({ ...prev, mockup: { ...prev.mockup, title: e.target.value } }))
              }
              className="studio-input"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[11px] font-semibold text-slate-400">{t.mockupCaptionLabel}</span>
            <input
              type="text"
              value={state.mockup.caption}
              onChange={(e) =>
                onUpdateState((prev) => ({ ...prev, mockup: { ...prev.mockup, caption: e.target.value } }))
              }
              className="studio-input"
            />
          </label>

          <div className="grid grid-cols-2 gap-3 pt-1">
            <label className="space-y-1">
              <div className="flex justify-between text-[11px] text-slate-400">
                <span>{t.mockupPaddingLabel}</span>
                <span className="font-mono">{state.mockup.padding}px</span>
              </div>
              <input
                type="range"
                min={28}
                max={120}
                value={state.mockup.padding}
                onChange={(e) =>
                  onUpdateState((prev) => ({
                    ...prev,
                    mockup: { ...prev.mockup, padding: Number(e.target.value) },
                  }))
                }
                className="w-full accent-emerald-500"
              />
            </label>
            <label className="space-y-1">
              <div className="flex justify-between text-[11px] text-slate-400">
                <span>{t.mockupRadiusLabel}</span>
                <span className="font-mono">{state.mockup.cornerRadius}px</span>
              </div>
              <input
                type="range"
                min={0}
                max={36}
                value={state.mockup.cornerRadius}
                onChange={(e) =>
                  onUpdateState((prev) => ({
                    ...prev,
                    mockup: { ...prev.mockup, cornerRadius: Number(e.target.value) },
                  }))
                }
                className="w-full accent-emerald-500"
              />
            </label>
            <label className="space-y-1">
              <div className="flex justify-between text-[11px] text-slate-400">
                <span>{t.mockupShadowLabel}</span>
                <span className="font-mono">{state.mockup.shadow}</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={state.mockup.shadow}
                onChange={(e) =>
                  onUpdateState((prev) => ({
                    ...prev,
                    mockup: { ...prev.mockup, shadow: Number(e.target.value) },
                  }))
                }
                className="w-full accent-emerald-500"
              />
            </label>
            <label className="space-y-1">
              <div className="flex justify-between text-[11px] text-slate-400">
                <span>{t.mockupTiltLabel}</span>
                <span className="font-mono">{state.mockup.tiltDeg}°</span>
              </div>
              <input
                type="range"
                min={-10}
                max={10}
                value={state.mockup.tiltDeg}
                onChange={(e) =>
                  onUpdateState((prev) => ({
                    ...prev,
                    mockup: { ...prev.mockup, tiltDeg: Number(e.target.value) },
                  }))
                }
                className="w-full accent-emerald-500"
              />
            </label>
          </div>
        </div>
      )}

      {tab === 'content' && state.mode === 'thumbnail' && (
        <div className="space-y-3">
          <div className="space-y-1.5">
            <span className="text-[11px] font-semibold text-slate-400">{t.thumbLayoutLabel}</span>
            <div className="grid grid-cols-3 gap-1.5">
              {(['editorial-left', 'bold-center', 'split'] as ThumbnailLayoutStyle[]).map((layout) => (
                <button
                  key={layout}
                  type="button"
                  onClick={() =>
                    onUpdateState((prev) => ({ ...prev, thumbnail: { ...prev.thumbnail, layout } }))
                  }
                  className={`rounded-lg border py-1.5 text-[11px] font-semibold transition ${
                    state.thumbnail.layout === layout
                      ? 'border-emerald-400 bg-emerald-500/15 text-emerald-200'
                      : 'border-white/10 bg-[#0B0E16] text-slate-300 hover:border-white/25'
                  }`}
                >
                  {layout === 'editorial-left' ? 'Left' : layout === 'bold-center' ? 'Center' : 'Split'}
                </button>
              ))}
            </div>
          </div>

          <label className="block space-y-1">
            <span className="text-[11px] font-semibold text-slate-400">{t.thumbKickerLabel}</span>
            <input
              type="text"
              value={state.thumbnail.kicker}
              onChange={(e) =>
                onUpdateState((prev) => ({ ...prev, thumbnail: { ...prev.thumbnail, kicker: e.target.value } }))
              }
              className="studio-input"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[11px] font-semibold text-slate-400">{t.thumbHeadlineLabel}</span>
            <textarea
              rows={3}
              value={state.thumbnail.headline}
              onChange={(e) =>
                onUpdateState((prev) => ({ ...prev, thumbnail: { ...prev.thumbnail, headline: e.target.value } }))
              }
              className="studio-input resize-none"
            />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="block space-y-1">
              <span className="text-[11px] font-semibold text-slate-400">{t.thumbAccentWordLabel}</span>
              <input
                type="text"
                value={state.thumbnail.accentWord}
                onChange={(e) =>
                  onUpdateState((prev) => ({
                    ...prev,
                    thumbnail: { ...prev.thumbnail, accentWord: e.target.value },
                  }))
                }
                className="studio-input"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] font-semibold text-slate-400">{t.thumbMetricLabel}</span>
              <input
                type="text"
                value={state.thumbnail.metricBadge}
                onChange={(e) =>
                  onUpdateState((prev) => ({
                    ...prev,
                    thumbnail: { ...prev.thumbnail, metricBadge: e.target.value },
                  }))
                }
                className="studio-input"
              />
            </label>
          </div>
          <label className="block space-y-1">
            <span className="text-[11px] font-semibold text-slate-400">{t.thumbSubLabel}</span>
            <input
              type="text"
              value={state.thumbnail.subheadline}
              onChange={(e) =>
                onUpdateState((prev) => ({
                  ...prev,
                  thumbnail: { ...prev.thumbnail, subheadline: e.target.value },
                }))
              }
              className="studio-input"
            />
          </label>
        </div>
      )}

      {/* Style Tab */}
      {tab === 'style' && (
        <div className="space-y-4">
          <div className="space-y-2">
            <span className="text-[11px] font-semibold text-slate-400">{t.aspectRatioLabel}</span>
            <div className="grid grid-cols-2 gap-1.5">
              {ASPECT_OPTIONS.map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => onUpdateState((prev) => ({ ...prev, aspectRatio: opt.key }))}
                  className={`rounded-lg border py-2 font-mono text-xs font-bold transition ${
                    state.aspectRatio === opt.key
                      ? 'border-emerald-400 bg-emerald-500/15 text-emerald-200'
                      : 'border-white/10 bg-[#0B0E16] text-slate-300 hover:border-white/25'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <span className="text-[11px] font-semibold text-slate-400">{t.backgroundLabel}</span>
            <div className="grid grid-cols-4 gap-2">
              {BACKGROUND_PRESETS.map((bg) => (
                <button
                  key={bg.id}
                  type="button"
                  onClick={() => onUpdateState((prev) => ({ ...prev, backgroundId: bg.id }))}
                  title={state.locale === 'ko' ? bg.labelKo : bg.labelEn}
                  aria-label={state.locale === 'ko' ? bg.labelKo : bg.labelEn}
                  className={`h-10 rounded-xl border-2 transition ${
                    state.backgroundId === bg.id
                      ? 'scale-105 border-emerald-400 shadow-lg shadow-emerald-500/20'
                      : 'border-white/10 hover:border-white/40'
                  }`}
                  style={{
                    background: `linear-gradient(${bg.angleDeg}deg, ${bg.stops[0]}, ${bg.stops[1]})`,
                  }}
                />
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <span className="text-[11px] font-semibold text-slate-400">{t.fontStyleLabel}</span>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { key: 'modern', label: t.fontModern },
                  { key: 'editorial', label: t.fontEditorial },
                  { key: 'mono', label: t.fontMono },
                ] as { key: FontStyleKey; label: string }[]
              ).map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => onUpdateState((prev) => ({ ...prev, fontStyle: f.key }))}
                  className={`rounded-lg border py-2 text-[11px] font-semibold transition ${
                    state.fontStyle === f.key
                      ? 'border-emerald-400 bg-emerald-500/15 text-emerald-200'
                      : 'border-white/10 bg-[#0B0E16] text-slate-300 hover:border-white/25'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <span className="text-[11px] font-semibold text-slate-400">{t.accentColorLabel}</span>
            <div className="flex flex-wrap gap-2">
              {ACCENT_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  aria-label={hex}
                  onClick={() =>
                    onUpdateState((prev) => ({ ...prev, brand: { ...prev.brand, accentColor: hex } }))
                  }
                  className={`h-7 w-7 rounded-full border-2 transition ${
                    state.brand.accentColor.toLowerCase() === hex.toLowerCase()
                      ? 'scale-110 border-white'
                      : 'border-transparent hover:scale-105'
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          </div>

          <label className="flex items-center justify-between rounded-lg border border-white/[0.08] bg-[#0B0E16] px-3 py-2 text-xs text-slate-200">
            <span>{t.showGridLabel}</span>
            <input
              type="checkbox"
              checked={state.showGrid}
              onChange={(e) => onUpdateState((prev) => ({ ...prev, showGrid: e.target.checked }))}
              className="h-4 w-4 accent-emerald-500"
            />
          </label>
        </div>
      )}

      {/* Brand Tab */}
      {tab === 'brand' && (
        <div className="space-y-3">
          <label className="block space-y-1">
            <span className="text-[11px] font-semibold text-slate-400">{t.brandNameLabel}</span>
            <input
              type="text"
              value={state.brand.name}
              onChange={(e) =>
                onUpdateState((prev) => ({ ...prev, brand: { ...prev.brand, name: e.target.value } }))
              }
              className="studio-input"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[11px] font-semibold text-slate-400">{t.brandHandleLabel}</span>
            <input
              type="text"
              value={state.brand.handle}
              onChange={(e) =>
                onUpdateState((prev) => ({ ...prev, brand: { ...prev.brand, handle: e.target.value } }))
              }
              className="studio-input"
            />
          </label>
          <div className="space-y-2">
            <span className="text-[11px] font-semibold text-slate-400">{t.brandLogoLabel}</span>
            <div className="flex items-center gap-2">
              <label className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-[#0B0E16] py-2 text-xs font-semibold text-slate-200 transition hover:border-white/30">
                <Upload className="h-3.5 w-3.5" />
                <span>{t.uploadLogo}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={(e) => handleFileInput(e, 'logo')}
                  className="hidden"
                />
              </label>
              {state.brand.logoDataUrl && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateState((prev) => ({ ...prev, brand: { ...prev.brand, logoDataUrl: null } }))
                  }
                  className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-300"
                >
                  {t.removeLogo}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}
