import { useCallback, useEffect, useState } from 'react';
import { AdSlot } from './components/AdSlot';
import { CanvasStage } from './components/CanvasStage';
import { ControlPanel } from './components/ControlPanel';
import { SeoLandingSection } from './components/SeoLandingSection';
import { TopBar } from './components/TopBar';
import { UpgradeModal } from './components/UpgradeModal';
import { FREE_LIMITS } from './config/monetization';
import { UI_COPY } from './data/i18n';
import { createInitialState, getDefaultFreeTemplateForMode, getTemplateById } from './data/presets';
import {
  canExportCurrentConfig,
  exportCanvasPngBlob,
  exportCarouselZip,
  triggerBlobDownload,
} from './engine/renderer';
import { splitTextToSlides } from './engine/textSplitter';
import {
  clearSavedLicense,
  loadSavedLicense,
  revalidateSavedLicense,
  saveLicense,
} from './lib/license';
import {
  decodeStudioState,
  encodeStudioState,
  loadPersistedState,
  normalizeStateForTier,
  savePersistedState,
} from './lib/stateCodec';
import type { ExportScale, LicenseRecord, StudioMode, StudioState, TemplatePreset } from './types/studio';

declare global {
  interface Window {
    __CARDMINT_INITIAL_MODE__?: StudioMode;
  }
}

const VALID_MODES = new Set<StudioMode>(['carousel', 'quote', 'mockup', 'thumbnail']);
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);

function detectInitialMode(): StudioMode {
  const fromQuery = new URLSearchParams(window.location.search).get('mode');
  if (fromQuery && VALID_MODES.has(fromQuery as StudioMode)) {
    return fromQuery as StudioMode;
  }
  const fromStatic = window.__CARDMINT_INITIAL_MODE__;
  if (fromStatic && VALID_MODES.has(fromStatic)) {
    return fromStatic;
  }
  return 'carousel';
}

function detectInitialLocale(): 'ko' | 'en' {
  const lang = navigator.language?.toLowerCase() ?? 'ko';
  return lang.startsWith('en') ? 'en' : 'ko';
}

function alignTemplateWithMode(state: StudioState): StudioState {
  const currentTpl = getTemplateById(state.templateId);
  if (currentTpl.mode === state.mode) return state;
  return {
    ...state,
    templateId: getDefaultFreeTemplateForMode(state.mode).id,
  };
}

function loadBootstrapState(hasCandidateLicense: boolean): {
  state: StudioState;
  noticeKey?: 'restored' | 'corrupt';
} {
  const initialMode = detectInitialMode();
  const base = createInitialState(detectInitialLocale(), initialMode);

  if (window.location.hash && window.location.hash.includes('state=')) {
    const decoded = decodeStudioState(window.location.hash, base);
    if (decoded.valid) {
      const aligned = alignTemplateWithMode(decoded.state);
      return {
        state: hasCandidateLicense ? aligned : normalizeStateForTier(aligned, false),
        noticeKey: 'restored',
      };
    }
    return { state: base, noticeKey: 'corrupt' };
  }

  const persisted = loadPersistedState(base);
  let resolved = persisted;
  // Respect route-specific landing page mode if explicitly navigated to /quote, /mockup, etc.
  if (window.__CARDMINT_INITIAL_MODE__ && VALID_MODES.has(window.__CARDMINT_INITIAL_MODE__)) {
    const targetMode = window.__CARDMINT_INITIAL_MODE__;
    if (resolved.mode !== targetMode) {
      resolved = { ...resolved, mode: targetMode };
    }
  }
  resolved = alignTemplateWithMode(resolved);
  return { state: hasCandidateLicense ? resolved : normalizeStateForTier(resolved, false) };
}

export function App() {
  const [savedLicense] = useState<LicenseRecord | null>(() => loadSavedLicense());
  const [bootstrap] = useState(() => loadBootstrapState(Boolean(savedLicense)));
  const [state, setState] = useState<StudioState>(bootstrap.state);
  const [license, setLicense] = useState<LicenseRecord | null>(
    savedLicense?.verifiedVia === 'remote-api' ? savedLicense : null,
  );
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [mobileTab, setMobileTab] = useState<'preview' | 'edit'>('preview');
  const [toast, setToast] = useState<string>('');

  const isPro = Boolean(license);
  const t = UI_COPY[state.locale];

  const showToast = useCallback((message: string) => {
    setToast(message);
  }, []);

  // Re-verify persisted ECDSA P-256 local license on mount
  useEffect(() => {
    if (!savedLicense || savedLicense.verifiedVia !== 'ecdsa-local') return;
    let active = true;
    revalidateSavedLicense(savedLicense).then((res) => {
      if (!active) return;
      if (res.ok) {
        setLicense(res.license);
      } else {
        clearSavedLicense();
        setLicense(null);
        setState((prev) => normalizeStateForTier(prev, false));
      }
    });
    return () => {
      active = false;
    };
  }, [savedLicense]);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(''), 3200);
    return () => window.clearTimeout(id);
  }, [toast]);

  useEffect(() => {
    if (bootstrap.noticeKey === 'restored') {
      showToast(UI_COPY[bootstrap.state.locale].toastStateRestored);
    } else if (bootstrap.noticeKey === 'corrupt') {
      showToast(UI_COPY[bootstrap.state.locale].toastStateCorrupt);
    }
  }, [bootstrap, showToast]);

  useEffect(() => {
    savePersistedState(state);
  }, [state]);

  useEffect(() => {
    const modeSeo = t.modeSeo[state.mode];
    document.title = modeSeo.title;
    document.documentElement.lang = state.locale;
    const descMeta = document.querySelector('meta[name="description"]');
    if (descMeta) {
      descMeta.setAttribute('content', modeSeo.description);
    }
  }, [state.locale, state.mode, t.modeSeo]);

  const handleUploadImage = useCallback(
    (file: File, target: 'mockup' | 'logo') => {
      if (!ALLOWED_MIME.has(file.type) || file.size > MAX_UPLOAD_BYTES) {
        showToast(t.toastInvalidImage);
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result !== 'string') return;
        const dataUrl = reader.result;
        if (target === 'mockup') {
          setState((prev) =>
            alignTemplateWithMode({
              ...prev,
              mode: 'mockup',
              mockup: { ...prev.mockup, imageDataUrl: dataUrl },
            }),
          );
        } else {
          setState((prev) => ({
            ...prev,
            brand: { ...prev.brand, logoDataUrl: dataUrl },
          }));
        }
      };
      reader.readAsDataURL(file);
    },
    [showToast, t.toastInvalidImage],
  );

  // Clipboard image paste support for Mockup mode
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            handleUploadImage(file, 'mockup');
            break;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [handleUploadImage]);

  const handleSelectTemplate = (tpl: TemplatePreset) => {
    setState((prev) => {
      const next: StudioState = {
        ...prev,
        mode: tpl.mode,
        templateId: tpl.id,
        backgroundId: tpl.backgroundId,
        aspectRatio: tpl.aspectRatio,
        fontStyle: tpl.fontStyle,
        showGrid: tpl.showGrid,
        brand: { ...prev.brand, accentColor: tpl.accentColor },
      };
      if (tpl.carousel) {
        next.carouselSlides = tpl.carousel[prev.locale].map((s) => ({ ...s }));
        next.activeSlideIndex = 0;
      }
      if (tpl.quote) {
        next.quote = { ...tpl.quote[prev.locale] };
      }
      if (tpl.mockup) {
        next.mockup = { ...tpl.mockup[prev.locale], imageDataUrl: prev.mockup.imageDataUrl };
      }
      if (tpl.thumbnail) {
        next.thumbnail = { ...tpl.thumbnail[prev.locale] };
      }
      return next;
    });
  };

  const handleModeChange = (mode: StudioMode) => {
    setState((prev) => {
      const currentTpl = getTemplateById(prev.templateId);
      if (currentTpl.mode === mode) return { ...prev, mode };
      return {
        ...prev,
        mode,
        templateId: getDefaultFreeTemplateForMode(mode).id,
      };
    });
  };

  const handleLocaleToggle = () => {
    setState((prev) => {
      const nextLocale = prev.locale === 'ko' ? 'en' : 'ko';
      const tpl = getTemplateById(prev.templateId);
      const nextState: StudioState = { ...prev, locale: nextLocale };
      // Only refresh template sample copy when the user hasn't customized that section
      if (
        tpl.carousel &&
        JSON.stringify(prev.carouselSlides) === JSON.stringify(tpl.carousel[prev.locale])
      ) {
        nextState.carouselSlides = tpl.carousel[nextLocale].map((s) => ({ ...s }));
        nextState.activeSlideIndex = Math.min(prev.activeSlideIndex, nextState.carouselSlides.length - 1);
      }
      if (tpl.quote && JSON.stringify(prev.quote) === JSON.stringify(tpl.quote[prev.locale])) {
        nextState.quote = { ...tpl.quote[nextLocale] };
      }
      if (tpl.mockup) {
        const { imageDataUrl: _ignored, ...currentMockupFields } = prev.mockup;
        if (JSON.stringify(currentMockupFields) === JSON.stringify(tpl.mockup[prev.locale])) {
          nextState.mockup = { ...tpl.mockup[nextLocale], imageDataUrl: prev.mockup.imageDataUrl };
        }
      }
      if (
        tpl.thumbnail &&
        JSON.stringify(prev.thumbnail) === JSON.stringify(tpl.thumbnail[prev.locale])
      ) {
        nextState.thumbnail = { ...tpl.thumbnail[nextLocale] };
      }
      return nextState;
    });
  };

  const handleAddSlide = () => {
    if (!isPro && state.carouselSlides.length >= FREE_LIMITS.maxCarouselSlides) {
      setUpgradeOpen(true);
      showToast(t.toastProRequired);
      return;
    }
    setState((prev) => {
      const num = prev.carouselSlides.length + 1;
      const newSlide = {
        id: `slide-${Date.now().toString(36)}`,
        eyebrow: `POINT ${String(num).padStart(2, '0')}`,
        title: prev.locale === 'ko' ? '새로운 핵심 포인트 제목' : 'New Key Insight Headline',
        body:
          prev.locale === 'ko'
            ? '여기에 독자가 저장하고 싶은 구체적인 숫자나 실행 팁을 적어보세요.'
            : 'Add a concrete stat or actionable tip your audience will want to bookmark.',
        footnote: `${String(num).padStart(2, '0')} / ${String(num).padStart(2, '0')}`,
      };
      return {
        ...prev,
        carouselSlides: [...prev.carouselSlides, newSlide],
        activeSlideIndex: prev.carouselSlides.length,
      };
    });
  };

  const handleDuplicateSlide = (index: number) => {
    if (!isPro && state.carouselSlides.length >= FREE_LIMITS.maxCarouselSlides) {
      setUpgradeOpen(true);
      return;
    }
    setState((prev) => {
      const target = prev.carouselSlides[index];
      if (!target) return prev;
      const copy = { ...target, id: `slide-${Date.now().toString(36)}` };
      const slides = [...prev.carouselSlides];
      slides.splice(index + 1, 0, copy);
      return { ...prev, carouselSlides: slides, activeSlideIndex: index + 1 };
    });
  };

  const handleDeleteSlide = (index: number) => {
    setState((prev) => {
      if (prev.carouselSlides.length <= 1) return prev;
      const slides = prev.carouselSlides.filter((_, idx) => idx !== index);
      return {
        ...prev,
        carouselSlides: slides,
        activeSlideIndex: Math.min(prev.activeSlideIndex, slides.length - 1),
      };
    });
  };

  const handleMoveSlide = (index: number, delta: -1 | 1) => {
    setState((prev) => {
      const targetIdx = index + delta;
      if (targetIdx < 0 || targetIdx >= prev.carouselSlides.length) return prev;
      const slides = [...prev.carouselSlides];
      const current = slides[index]!;
      const swapped = slides[targetIdx]!;
      slides[index] = swapped;
      slides[targetIdx] = current;
      return { ...prev, carouselSlides: slides, activeSlideIndex: targetIdx };
    });
  };

  const handleAutoSplit = (rawText: string) => {
    const limit = isPro ? 12 : FREE_LIMITS.maxCarouselSlides;
    const { slides, truncatedCount } = splitTextToSlides(rawText, state.locale, limit);
    if (slides.length === 0) return;
    setState((prev) => ({
      ...prev,
      carouselSlides: slides,
      activeSlideIndex: 0,
    }));
    showToast(truncatedCount > 0 ? t.toastSplitTruncated : t.toastSplitDone);
  };

  const handleShare = async () => {
    const { hash, omittedImages } = encodeStudioState(state);
    const shareUrl = `${window.location.origin}${window.location.pathname}${hash}`;
    window.history.replaceState(null, '', hash);
    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast(omittedImages ? t.toastShareOmitted : t.toastShareCopied);
    } catch {
      showToast(omittedImages ? t.toastShareOmitted : t.toastShareCopied);
    }
  };

  const handleExportPng = async () => {
    const check = canExportCurrentConfig(state, isPro);
    if (!check.allowed) {
      setUpgradeOpen(true);
      showToast(t.toastProRequired);
      return;
    }
    setIsExporting(true);
    try {
      const blob = await exportCanvasPngBlob(state, {
        scale: isPro ? state.exportScale : 1,
        isPro,
      });
      const suffix = state.mode === 'carousel' ? `-slide-${state.activeSlideIndex + 1}` : '';
      triggerBlobDownload(blob, `cardmint-${state.mode}${suffix}.png`);
      showToast(t.toastPngSaved);
    } finally {
      setIsExporting(false);
    }
  };

  const handleCopyPng = async () => {
    const check = canExportCurrentConfig(state, isPro);
    if (!check.allowed) {
      setUpgradeOpen(true);
      showToast(t.toastProRequired);
      return;
    }
    setIsExporting(true);
    try {
      const blob = await exportCanvasPngBlob(state, {
        scale: isPro ? state.exportScale : 1,
        isPro,
      });
      if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        showToast(t.toastCopied);
      } else {
        showToast(t.toastCopyFallback);
      }
    } catch {
      showToast(t.toastCopyFallback);
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportZip = async () => {
    if (!isPro) {
      setUpgradeOpen(true);
      showToast(t.toastProRequired);
      return;
    }
    setIsExporting(true);
    try {
      const blob = await exportCarouselZip(state, {
        scale: state.exportScale,
        isPro,
      });
      triggerBlobDownload(blob, `cardmint-carousel-${state.carouselSlides.length}slides.zip`);
      showToast(t.toastZipSaved);
    } finally {
      setIsExporting(false);
    }
  };

  const handleScaleChange = (scale: ExportScale) => {
    if (scale > 1 && !isPro) {
      setUpgradeOpen(true);
      return;
    }
    setState((prev) => ({ ...prev, exportScale: scale }));
  };

  const handleLicenseActivated = (record: LicenseRecord) => {
    saveLicense(record);
    setLicense(record);
    setState((prev) => ({ ...prev, showWatermark: false, exportScale: 2 }));
    showToast(t.licenseActiveMsg);
  };

  const handleLicenseDeactivated = () => {
    clearSavedLicense();
    setLicense(null);
    setState((prev) => ({ ...prev, showWatermark: true, exportScale: 1 }));
  };

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#090B10] text-slate-100">
      <TopBar
        mode={state.mode}
        locale={state.locale}
        isPro={isPro}
        onModeChange={handleModeChange}
        onLocaleToggle={handleLocaleToggle}
        onShare={handleShare}
        onOpenUpgrade={() => setUpgradeOpen(true)}
      />

      <AdSlot locale={state.locale} isPro={isPro} onOpenUpgrade={() => setUpgradeOpen(true)} />

      {/* Mobile Edit/Preview Toggle */}
      <div className="mx-auto max-w-[1600px] px-3 pt-2 lg:hidden">
        <div className="grid grid-cols-2 gap-1 rounded-xl border border-white/[0.08] bg-[#111520] p-1">
          <button
            type="button"
            onClick={() => setMobileTab('preview')}
            className={`rounded-lg py-2 text-xs font-bold transition ${
              mobileTab === 'preview' ? 'bg-emerald-500 text-[#090B10]' : 'text-slate-300'
            }`}
          >
            {t.mobilePreviewTab}
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('edit')}
            className={`rounded-lg py-2 text-xs font-bold transition ${
              mobileTab === 'edit' ? 'bg-emerald-500 text-[#090B10]' : 'text-slate-300'
            }`}
          >
            {t.mobileEditTab}
          </button>
        </div>
      </div>

      {/* Main Studio Grid */}
      <main className="mx-auto grid max-w-[1600px] gap-4 px-3 py-4 sm:px-5 lg:grid-cols-[380px_minmax(0,1fr)]">
        <div className={mobileTab === 'edit' ? 'block' : 'hidden lg:block'}>
          <ControlPanel
            state={state}
            isPro={isPro}
            onSelectTemplate={handleSelectTemplate}
            onUpdateState={setState}
            onAddSlide={handleAddSlide}
            onDuplicateSlide={handleDuplicateSlide}
            onDeleteSlide={handleDeleteSlide}
            onMoveSlide={handleMoveSlide}
            onAutoSplit={handleAutoSplit}
            onUploadImage={handleUploadImage}
            onOpenUpgrade={() => setUpgradeOpen(true)}
          />
        </div>

        <div className={mobileTab === 'preview' ? 'block' : 'hidden lg:block'}>
          <CanvasStage
            state={state}
            isPro={isPro}
            isExporting={isExporting}
            onScaleChange={handleScaleChange}
            onToggleWatermark={() =>
              setState((prev) => ({ ...prev, showWatermark: !prev.showWatermark }))
            }
            onSelectSlide={(idx) => setState((prev) => ({ ...prev, activeSlideIndex: idx }))}
            onExportPng={handleExportPng}
            onCopyPng={handleCopyPng}
            onExportZip={handleExportZip}
            onOpenUpgrade={() => setUpgradeOpen(true)}
          />
        </div>
      </main>

      <SeoLandingSection locale={state.locale} onOpenUpgrade={() => setUpgradeOpen(true)} />

      <UpgradeModal
        open={upgradeOpen}
        locale={state.locale}
        license={license}
        onClose={() => setUpgradeOpen(false)}
        onLicenseActivated={handleLicenseActivated}
        onLicenseDeactivated={handleLicenseDeactivated}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-xl border border-emerald-400/30 bg-[#111520]/95 px-4 py-2.5 text-xs font-semibold text-white shadow-2xl backdrop-blur"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
