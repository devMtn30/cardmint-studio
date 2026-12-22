import { FREE_LIMITS } from '../config/monetization';
import type {
  AspectRatioKey,
  CarouselSlide,
  ExportScale,
  FontStyleKey,
  Locale,
  MockupFrameStyle,
  StudioMode,
  StudioState,
  ThumbnailLayoutStyle,
} from '../types/studio';

export const STATE_STORAGE_KEY = 'cardmint.studio.state.v1';

const VALID_MODES = new Set<StudioMode>(['carousel', 'quote', 'mockup', 'thumbnail']);
const VALID_LOCALES = new Set<Locale>(['ko', 'en']);
const VALID_RATIOS = new Set<AspectRatioKey>(['4:5', '1:1', '16:9', 'og']);
const VALID_FONTS = new Set<FontStyleKey>(['modern', 'editorial', 'mono']);
const VALID_SCALES = new Set<ExportScale>([1, 2, 4]);
const VALID_FRAMES = new Set<MockupFrameStyle>(['macos', 'browser', 'iphone', 'floating']);
const VALID_THUMB_LAYOUTS = new Set<ThumbnailLayoutStyle>(['split', 'bold-center', 'editorial-left']);
const VALID_QUOTE_TONES = new Set(['glass-dark', 'editorial-light', 'neon-border'] as const);

function utf8ToBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i] ?? 0);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToUtf8(b64url: string): string {
  const base64 = b64url.replace(/-/g, '+').replace(/_/g, '/');
  const padding = base64.length % 4 === 0 ? '' : '='.repeat(4 - (base64.length % 4));
  const binary = atob(base64 + padding);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

function safeString(value: unknown, fallback: string, maxLen = 2000): string {
  if (typeof value !== 'string') return fallback;
  return value.slice(0, maxLen);
}

function safeNumber(value: unknown, fallback: number, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, value));
}

function safeColor(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  return /^#[0-9a-fA-F]{6}$/.test(value) ? value : fallback;
}

function safeDataImage(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(value) && value.length < 3_500_000) {
    return value;
  }
  return null;
}

function sanitizeSlide(raw: unknown, index: number): CarouselSlide | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  return {
    id: safeString(obj.id, `slide-${index}`, 64),
    eyebrow: safeString(obj.eyebrow, '', 80),
    title: safeString(obj.title, '', 200),
    body: safeString(obj.body, '', 1200),
    footnote: safeString(obj.footnote, '', 120),
  };
}

export function sanitizeStudioState(raw: unknown, fallback: StudioState): StudioState {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return fallback;
  }
  const obj = raw as Record<string, unknown>;
  const mode = VALID_MODES.has(obj.mode as StudioMode) ? (obj.mode as StudioMode) : fallback.mode;
  const locale = VALID_LOCALES.has(obj.locale as Locale) ? (obj.locale as Locale) : fallback.locale;
  const aspectRatio = VALID_RATIOS.has(obj.aspectRatio as AspectRatioKey)
    ? (obj.aspectRatio as AspectRatioKey)
    : fallback.aspectRatio;
  const fontStyle = VALID_FONTS.has(obj.fontStyle as FontStyleKey)
    ? (obj.fontStyle as FontStyleKey)
    : fallback.fontStyle;
  const exportScale = VALID_SCALES.has(obj.exportScale as ExportScale)
    ? (obj.exportScale as ExportScale)
    : fallback.exportScale;

  let slides = fallback.carouselSlides;
  if (Array.isArray(obj.carouselSlides)) {
    const parsedSlides = obj.carouselSlides
      .slice(0, 20)
      .map((s, idx) => sanitizeSlide(s, idx))
      .filter((s): s is CarouselSlide => s !== null);
    if (parsedSlides.length > 0) {
      slides = parsedSlides;
    }
  }

  const rawQuote = (obj.quote && typeof obj.quote === 'object' && !Array.isArray(obj.quote)
    ? obj.quote
    : {}) as Record<string, unknown>;
  const quoteTone = VALID_QUOTE_TONES.has(rawQuote.cardTone as StudioState['quote']['cardTone'])
    ? (rawQuote.cardTone as StudioState['quote']['cardTone'])
    : fallback.quote.cardTone;

  const rawMockup = (obj.mockup && typeof obj.mockup === 'object' && !Array.isArray(obj.mockup)
    ? obj.mockup
    : {}) as Record<string, unknown>;
  const mockupFrame = VALID_FRAMES.has(rawMockup.frame as MockupFrameStyle)
    ? (rawMockup.frame as MockupFrameStyle)
    : fallback.mockup.frame;

  const rawThumb = (obj.thumbnail && typeof obj.thumbnail === 'object' && !Array.isArray(obj.thumbnail)
    ? obj.thumbnail
    : {}) as Record<string, unknown>;
  const thumbLayout = VALID_THUMB_LAYOUTS.has(rawThumb.layout as ThumbnailLayoutStyle)
    ? (rawThumb.layout as ThumbnailLayoutStyle)
    : fallback.thumbnail.layout;

  const rawBrand = (obj.brand && typeof obj.brand === 'object' && !Array.isArray(obj.brand)
    ? obj.brand
    : {}) as Record<string, unknown>;

  const activeSlideIndex = Math.min(
    slides.length - 1,
    Math.max(0, Math.floor(safeNumber(obj.activeSlideIndex, fallback.activeSlideIndex, 0, 19))),
  );

  return {
    version: 1,
    locale,
    mode,
    templateId: safeString(obj.templateId, fallback.templateId, 64),
    backgroundId: safeString(obj.backgroundId, fallback.backgroundId, 64),
    aspectRatio,
    fontStyle,
    showGrid: typeof obj.showGrid === 'boolean' ? obj.showGrid : fallback.showGrid,
    showWatermark: typeof obj.showWatermark === 'boolean' ? obj.showWatermark : fallback.showWatermark,
    exportScale,
    activeSlideIndex,
    carouselSlides: slides,
    quote: {
      text: safeString(rawQuote.text, fallback.quote.text, 1000),
      author: safeString(rawQuote.author, fallback.quote.author, 80),
      handle: safeString(rawQuote.handle, fallback.quote.handle, 80),
      source: safeString(rawQuote.source, fallback.quote.source, 80),
      verified: typeof rawQuote.verified === 'boolean' ? rawQuote.verified : fallback.quote.verified,
      cardTone: quoteTone,
    },
    mockup: {
      frame: mockupFrame,
      title: safeString(rawMockup.title, fallback.mockup.title, 120),
      caption: safeString(rawMockup.caption, fallback.mockup.caption, 200),
      urlLabel: safeString(rawMockup.urlLabel, fallback.mockup.urlLabel, 120),
      badge: safeString(rawMockup.badge, fallback.mockup.badge, 60),
      padding: safeNumber(rawMockup.padding, fallback.mockup.padding, 24, 140),
      cornerRadius: safeNumber(rawMockup.cornerRadius, fallback.mockup.cornerRadius, 0, 40),
      shadow: safeNumber(rawMockup.shadow, fallback.mockup.shadow, 0, 100),
      tiltDeg: safeNumber(rawMockup.tiltDeg, fallback.mockup.tiltDeg, -12, 12),
      imageDataUrl: safeDataImage(rawMockup.imageDataUrl),
    },
    thumbnail: {
      layout: thumbLayout,
      kicker: safeString(rawThumb.kicker, fallback.thumbnail.kicker, 60),
      headline: safeString(rawThumb.headline, fallback.thumbnail.headline, 180),
      accentWord: safeString(rawThumb.accentWord, fallback.thumbnail.accentWord, 40),
      subheadline: safeString(rawThumb.subheadline, fallback.thumbnail.subheadline, 180),
      metricBadge: safeString(rawThumb.metricBadge, fallback.thumbnail.metricBadge, 60),
    },
    brand: {
      name: safeString(rawBrand.name, fallback.brand.name, 60),
      handle: safeString(rawBrand.handle, fallback.brand.handle, 60),
      accentColor: safeColor(rawBrand.accentColor, fallback.brand.accentColor),
      logoDataUrl: safeDataImage(rawBrand.logoDataUrl),
    },
  };
}

export function encodeStudioState(state: StudioState): { hash: string; omittedImages: boolean } {
  const omittedImages = Boolean(state.mockup.imageDataUrl || state.brand.logoDataUrl);
  const shareable: StudioState = {
    ...state,
    mockup: {
      ...state.mockup,
      imageDataUrl: null,
    },
    brand: {
      ...state.brand,
      logoDataUrl: null,
    },
  };
  const json = JSON.stringify(shareable);
  return {
    hash: `#state=${utf8ToBase64Url(json)}`,
    omittedImages,
  };
}

export function decodeStudioState(
  hashOrPayload: string,
  fallback: StudioState,
): { state: StudioState; valid: boolean } {
  if (!hashOrPayload) {
    return { state: fallback, valid: false };
  }
  const match = hashOrPayload.match(/(?:^#|&|^)state=([A-Za-z0-9\-_]+)/);
  const payload = match ? match[1] : undefined;
  if (!payload || payload.length > 24_000) {
    return { state: fallback, valid: false };
  }
  try {
    const json = base64UrlToUtf8(payload);
    const parsed: unknown = JSON.parse(json);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { state: fallback, valid: false };
    }
    return {
      state: sanitizeStudioState(parsed, fallback),
      valid: true,
    };
  } catch {
    return { state: fallback, valid: false };
  }
}

export function normalizeStateForTier(state: StudioState, isPro: boolean): StudioState {
  if (isPro) return state;
  const clampedSlides =
    state.carouselSlides.length > FREE_LIMITS.maxCarouselSlides
      ? state.carouselSlides.slice(0, FREE_LIMITS.maxCarouselSlides)
      : state.carouselSlides;
  const activeSlideIndex = Math.min(state.activeSlideIndex, Math.max(0, clampedSlides.length - 1));
  if (
    state.showWatermark &&
    state.exportScale === 1 &&
    clampedSlides === state.carouselSlides &&
    activeSlideIndex === state.activeSlideIndex
  ) {
    return state;
  }
  return {
    ...state,
    showWatermark: true,
    exportScale: 1,
    carouselSlides: clampedSlides,
    activeSlideIndex,
  };
}

export function loadPersistedState(fallback: StudioState): StudioState {
  try {
    const raw = globalThis.localStorage?.getItem(STATE_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed: unknown = JSON.parse(raw);
    return sanitizeStudioState(parsed, fallback);
  } catch {
    return fallback;
  }
}

export function savePersistedState(state: StudioState): void {
  try {
    globalThis.localStorage?.setItem(STATE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota exceeded gracefully
  }
}
