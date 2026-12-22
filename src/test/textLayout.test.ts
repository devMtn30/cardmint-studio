import { describe, expect, it } from 'vitest';
import { wrapTextLines } from '../engine/textLayout';

const fixedMeasure = (s: string) => s.length * 10;

describe('wrapTextLines', () => {
  it('wraps English sentences at word boundaries without exceeding maxWidth', () => {
    const lines = wrapTextLines('Zero cost tools ship fast and convert users', 120, fixedMeasure);
    expect(lines.length).toBeGreaterThan(2);
    for (const line of lines) {
      expect(fixedMeasure(line)).toBeLessThanOrEqual(120);
    }
  });

  it('hard-breaks unspaced Korean/CJK text cleanly without overflow', () => {
    const korean = '가나다라마바사아자차카타파하가나다라마바사';
    const lines = wrapTextLines(korean, 80, fixedMeasure);
    expect(lines.length).toBeGreaterThan(2);
    for (const line of lines) {
      expect(fixedMeasure(line)).toBeLessThanOrEqual(80);
    }
    expect(lines.join('')).toBe(korean);
  });

  it('preserves explicit newlines and truncates with ellipsis only when overflowing maxLines', () => {
    const exact = wrapTextLines('Line 1\nLine 2\nLine 3', 200, fixedMeasure, 3);
    expect(exact).toEqual(['Line 1', 'Line 2', 'Line 3']);

    const overflow = wrapTextLines('Line 1\nLine 2\nLine 3\nLine 4', 200, fixedMeasure, 2);
    expect(overflow).toHaveLength(2);
    expect(overflow[1]?.endsWith('…')).toBe(true);
  });
});
