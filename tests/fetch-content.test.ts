import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, expect, test } from 'vitest';
import { validLiveParts } from '../scripts/live-content.ts';
import { sampleHours, sampleNotices } from './sample-content.ts';

describe('validLiveParts', () => {
  test('takes both parts of a valid answer and drops the version', () => {
    const parts = validLiveParts({
      openingHours: sampleHours,
      notices: sampleNotices,
      version: { openingHours: 'v1' },
    });

    expect(parts).toEqual({
      openingHours: sampleHours,
      notices: sampleNotices,
    });
  });

  test('takes an answer without saved opening hours', () => {
    expect(validLiveParts({ openingHours: null, notices: [] })).toEqual({
      openingHours: null,
      notices: [],
    });
  });

  test.each([
    ['nothing', null],
    ['an error answer', { error: 'Content is not available.' }],
    ['text', 'Service Unavailable'],
    ['broken hours', { openingHours: { days: 'broken' }, notices: [] }],
    ['broken notices', { openingHours: sampleHours, notices: {} }],
  ])('takes nothing from %s', (_, body) => {
    expect(validLiveParts(body)).toBeUndefined();
  });
});

describe('the fetch-content command', () => {
  test('fails when the API does not answer, so a deployment stops', () => {
    const script = fileURLToPath(
      new URL('../scripts/fetch-content.ts', import.meta.url),
    );
    // Nothing listens on port 9 on a developer machine or a CI runner.
    const result = spawnSync(process.execPath, [script], {
      env: { ...process.env, CONTENT_URL: 'http://127.0.0.1:9/api/content' },
      encoding: 'utf8',
      timeout: 30_000,
    });

    expect(result.status).toBe(1);
    expect(result.stderr).toMatch(/Could not load the content/);
  });
});
