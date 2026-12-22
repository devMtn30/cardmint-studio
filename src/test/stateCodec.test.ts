import { describe, expect, it } from 'vitest';
import { createInitialState } from '../data/presets';
import {
  decodeStudioState,
  encodeStudioState,
  normalizeStateForTier,
  sanitizeStudioState,
} from '../lib/stateCodec';

describe('stateCodec', () => {
  it('round-trips bilingual KO/EN studio state cleanly via base64url hash', () => {
    const initial = createInitialState('ko', 'quote');
    initial.quote.text = '한국어 + English 100% 로컬 처리 테스트 🚀';
    const { hash, omittedImages } = encodeStudioState(initial);
    expect(omittedImages).toBe(false);
    expect(hash.startsWith('#state=')).toBe(true);

    const decoded = decodeStudioState(hash, createInitialState('en', 'carousel'));
    expect(decoded.valid).toBe(true);
    expect(decoded.state.locale).toBe('ko');
    expect(decoded.state.mode).toBe('quote');
    expect(decoded.state.quote.text).toBe(initial.quote.text);
  });

  it('omits local base64 images when encoding share links and flags omittedImages', () => {
    const initial = createInitialState('en', 'mockup');
    initial.mockup.imageDataUrl = 'data:image/png;base64,iVBORw0KGgo=';
    initial.brand.logoDataUrl = 'data:image/png;base64,AAAA';

    const { hash, omittedImages } = encodeStudioState(initial);
    expect(omittedImages).toBe(true);
    const decoded = decodeStudioState(hash, createInitialState('en', 'mockup'));
    expect(decoded.valid).toBe(true);
    expect(decoded.state.mockup.imageDataUrl).toBeNull();
    expect(decoded.state.brand.logoDataUrl).toBeNull();
  });

  it('falls back safely on corrupt hashes and strips invalid enums/prototype keys', () => {
    const fallback = createInitialState('en', 'carousel');
    expect(decodeStudioState('#state=%%%INVALID%%%', fallback)).toEqual({
      state: fallback,
      valid: false,
    });

    const hostile = JSON.parse(
      '{"__proto__":{"polluted":true},"mode":"invalid","aspectRatio":"99:1","mockup":{"padding":9999}}',
    ) as unknown;
    const sanitized = sanitizeStudioState(hostile, fallback);
    expect(sanitized.mode).toBe('carousel');
    expect(sanitized.aspectRatio).toBe(fallback.aspectRatio);
    expect(sanitized.mockup.padding).toBe(140);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it('normalizes Pro-only fields when restoring state for Free tier users', () => {
    const proState = createInitialState('ko', 'carousel');
    proState.showWatermark = false;
    proState.exportScale = 4;
    proState.carouselSlides = [
      ...proState.carouselSlides,
      { id: 's4', eyebrow: 'P4', title: 'Fourth', body: 'Extra', footnote: '4' },
    ];
    proState.activeSlideIndex = 3;

    const normalized = normalizeStateForTier(proState, false);
    expect(normalized.showWatermark).toBe(true);
    expect(normalized.exportScale).toBe(1);
    expect(normalized.carouselSlides).toHaveLength(3);
    expect(normalized.activeSlideIndex).toBe(2);

    expect(normalizeStateForTier(proState, true)).toBe(proState);
  });
});
