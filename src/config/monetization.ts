import type { Locale } from '../types/studio';

export const FREE_LIMITS = {
  maxCarouselSlides: 3,
  maxExportScale: 1,
  watermarkLockedOn: true,
  zipExportAllowed: false,
  proTemplatesAllowed: false,
} as const;

export const PRICING = {
  krw: {
    price: 12900,
    anchor: 39000,
    formattedPrice: '₩12,900',
    formattedAnchor: '₩39,000',
  },
  usd: {
    price: 9,
    anchor: 29,
    formattedPrice: '$9',
    formattedAnchor: '$29',
  },
} as const;

export type AdProvider = 'none' | 'adsense' | 'toss';

export interface MonetizationConfig {
  siteUrl: string;
  checkoutUrlKr: string;
  checkoutUrlGlobal: string;
  licenseVerifyUrl: string;
  adProvider: AdProvider;
  adsenseClientId: string;
  adsenseSlotMain: string;
  licensePublicKeyJwkRaw: string;
}

function sanitizeHttpsUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

function parseAdProvider(raw: unknown): AdProvider {
  if (raw === 'adsense' || raw === 'toss') return raw;
  return 'none';
}

export function getMonetizationConfig(): MonetizationConfig {
  const env = import.meta.env;
  return {
    siteUrl: sanitizeHttpsUrl(env.VITE_SITE_URL) || 'https://devmtn30.github.io/cardmint-studio',
    checkoutUrlKr: sanitizeHttpsUrl(env.VITE_CHECKOUT_URL_KR),
    checkoutUrlGlobal: sanitizeHttpsUrl(env.VITE_CHECKOUT_URL_GLOBAL),
    licenseVerifyUrl: sanitizeHttpsUrl(env.VITE_LICENSE_VERIFY_URL),
    adProvider: parseAdProvider(env.VITE_AD_PROVIDER),
    adsenseClientId: typeof env.VITE_ADSENSE_CLIENT_ID === 'string' ? env.VITE_ADSENSE_CLIENT_ID.trim() : '',
    adsenseSlotMain: typeof env.VITE_ADSENSE_SLOT_MAIN === 'string' ? env.VITE_ADSENSE_SLOT_MAIN.trim() : '',
    licensePublicKeyJwkRaw:
      typeof env.VITE_LICENSE_PUBLIC_KEY_JWK === 'string' ? env.VITE_LICENSE_PUBLIC_KEY_JWK.trim() : '',
  };
}

export function getCheckoutUrlForLocale(locale: Locale, config = getMonetizationConfig()): string {
  if (locale === 'ko') {
    return config.checkoutUrlKr || config.checkoutUrlGlobal;
  }
  return config.checkoutUrlGlobal || config.checkoutUrlKr;
}
