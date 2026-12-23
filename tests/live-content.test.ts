import { describe, expect, test } from 'vitest';
import { isLiveContent } from '../src/lib/live-content.ts';
import { sampleHours, sampleNotices } from './sample-content.ts';

const openingHours = sampleHours;
const valid = { openingHours, notices: sampleNotices };

describe('isLiveContent', () => {
  test('accepts what the API returns', () => {
    expect(isLiveContent(valid)).toBe(true);
    expect(
      isLiveContent({
        ...valid,
        notices: [{ kind: 'info', text: 'Hinweis', until: '2027-01-01' }],
      }),
    ).toBe(true);
  });

  test('accepts an answer without saved opening hours', () => {
    expect(isLiveContent({ openingHours: null, notices: [] })).toBe(true);
  });

  test.each([
    ['nothing', null],
    ['an error page', { error: 'Saving failed.' }],
    [
      'a missing weekday',
      {
        ...valid,
        openingHours: {
          days: { ...openingHours.days, sunday: undefined },
        },
      },
    ],
    [
      'a range without end',
      {
        ...valid,
        openingHours: {
          days: { ...openingHours.days, monday: [{ from: '08:00' }] },
        },
      },
    ],
    [
      'days by appointment that are not a list',
      { ...valid, openingHours: { ...openingHours, byAppointment: 'friday' } },
    ],
    ['missing opening hours', { notices: [] }],
    ['notices that are not a list', { ...valid, notices: {} }],
    [
      'a notice without text',
      { ...valid, notices: [{ kind: 'info', until: '2027-01-01' }] },
    ],
  ])('rejects %s', (_, value) => {
    expect(isLiveContent(value)).toBe(false);
  });
});
