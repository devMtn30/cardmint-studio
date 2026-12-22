export type StudioMode = 'carousel' | 'quote' | 'mockup' | 'thumbnail';

export type Locale = 'ko' | 'en';

export type AspectRatioKey = '4:5' | '1:1' | '16:9' | 'og';

export type ExportScale = 1 | 2 | 4;

export type MockupFrameStyle = 'macos' | 'browser' | 'iphone' | 'floating';

export type ThumbnailLayoutStyle = 'split' | 'bold-center' | 'editorial-left';

export type FontStyleKey = 'modern' | 'editorial' | 'mono';

export interface CarouselSlide {
  id: string;
  eyebrow: string;
  title: string;
  body: string;
  footnote: string;
}

export interface QuoteContent {
  text: string;
  author: string;
  handle: string;
  source: string;
  verified: boolean;
  cardTone: 'glass-dark' | 'editorial-light' | 'neon-border';
}

export interface MockupContent {
  frame: MockupFrameStyle;
  title: string;
  caption: string;
  urlLabel: string;
  badge: string;
  padding: number;
  cornerRadius: number;
  shadow: number;
  tiltDeg: number;
  imageDataUrl: string | null;
}

export interface ThumbnailContent {
  layout: ThumbnailLayoutStyle;
  kicker: string;
  headline: string;
  accentWord: string;
  subheadline: string;
  metricBadge: string;
}

export interface BrandKit {
  name: string;
  handle: string;
  accentColor: string;
  logoDataUrl: string | null;
}

export interface BackgroundPreset {
  id: string;
  labelKo: string;
  labelEn: string;
  type: 'dark' | 'light' | 'vibrant';
  stops: readonly [string, string, string?];
  angleDeg: number;
  glowColor: string;
  glowColor2?: string;
  textColor: string;
  mutedColor: string;
  cardSurface: string;
  cardBorder: string;
  dotColor: string;
}

export interface TemplatePreset {
  id: string;
  mode: StudioMode;
  nameKo: string;
  nameEn: string;
  descriptionKo: string;
  descriptionEn: string;
  isPro: boolean;
  backgroundId: string;
  aspectRatio: AspectRatioKey;
  fontStyle: FontStyleKey;
  accentColor: string;
  showGrid: boolean;
  carousel?: {
    ko: CarouselSlide[];
    en: CarouselSlide[];
  };
  quote?: {
    ko: QuoteContent;
    en: QuoteContent;
  };
  mockup?: {
    ko: Omit<MockupContent, 'imageDataUrl'>;
    en: Omit<MockupContent, 'imageDataUrl'>;
  };
  thumbnail?: {
    ko: ThumbnailContent;
    en: ThumbnailContent;
  };
}

export interface StudioState {
  version: 1;
  locale: Locale;
  mode: StudioMode;
  templateId: string;
  backgroundId: string;
  aspectRatio: AspectRatioKey;
  fontStyle: FontStyleKey;
  showGrid: boolean;
  showWatermark: boolean;
  exportScale: ExportScale;
  activeSlideIndex: number;
  carouselSlides: CarouselSlide[];
  quote: QuoteContent;
  mockup: MockupContent;
  thumbnail: ThumbnailContent;
  brand: BrandKit;
}

export interface LicenseRecord {
  key: string;
  plan: 'lifetime' | 'annual';
  emailHint?: string;
  issuedAt?: string;
  expiresAt?: string;
  verifiedVia: 'ecdsa-local' | 'remote-api';
}
