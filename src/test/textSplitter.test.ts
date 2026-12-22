import { describe, expect, it } from 'vitest';
import { splitTextToSlides } from '../engine/textSplitter';

describe('splitTextToSlides', () => {
  it('splits multi-paragraph input into cover, body, and takeaway slides', () => {
    const input = [
      '1인 메이커 수익화 가이드',
      '첫째, 서버비 0원 스택으로 시작하세요.\nVercel과 Cloudflare Pages 무료 플랜이면 충분합니다.',
      '둘째, 결과물 하단에 작은 브랜드 링크를 남기세요.',
      '셋째, 워터마크 제거와 4K 내보내기를 평생권으로 판매하세요.',
    ].join('\n\n');

    const result = splitTextToSlides(input, 'ko', 10);
    expect(result.slides).toHaveLength(4);
    expect(result.truncatedCount).toBe(0);
    expect(result.slides[0]?.eyebrow).toBe('요약 가이드');
    expect(result.slides[3]?.eyebrow).toContain('마무리');
  });

  it('clamps output to maxSlides and reports truncatedCount', () => {
    const input = 'A\n\nB\n\nC\n\nD\n\nE';
    const result = splitTextToSlides(input, 'en', 3);
    expect(result.slides).toHaveLength(3);
    expect(result.truncatedCount).toBe(2);
  });

  it('returns empty slides array for blank input', () => {
    expect(splitTextToSlides('   \n\n  ', 'en', 5)).toEqual({ slides: [], truncatedCount: 0 });
  });
});
