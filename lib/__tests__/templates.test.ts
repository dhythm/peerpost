import { expect, it } from 'vitest';
import { writingTemplates } from '../templates';

it.each(['strength', 'growth'] as const)(
  '%s の型には事実・影響・期待の手順と雛形、2件以上の例文がある',
  (category) => {
    const { steps, examples, skeleton } = writingTemplates[category];
    expect(steps.map(({ label }) => label)).toEqual(['事実', '影響', '期待']);
    expect(examples.length).toBeGreaterThanOrEqual(2);
    for (const heading of ['【事実】', '【影響】', '【期待】']) {
      expect(skeleton).toContain(heading);
    }
  },
);
