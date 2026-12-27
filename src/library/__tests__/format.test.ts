import { describe, expect, it } from '@jest/globals';

import { dateLabel, durationLabel } from '@/library/format';

describe('durationLabel', () => {
  it('pads seconds and drops fractions', () => {
    expect(durationLabel(5.9)).toBe('0:05');
    expect(durationLabel(125)).toBe('2:05');
  });

  it('is empty without a duration', () => {
    expect(durationLabel(null)).toBe('');
  });
});

describe('dateLabel', () => {
  it('formats a date and leaves a missing one blank', () => {
    expect(dateLabel(new Date(2026, 0, 2).getTime())).toBe('Jan 2, 2026');
    expect(dateLabel(null)).toBe('');
  });
});
