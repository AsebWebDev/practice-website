import { expect, test } from 'vitest';
import { sitePath } from '../src/lib/paths.ts';

test('links from the root of the host', () => {
  expect(sitePath('', '/')).toBe('/');
  expect(sitePath('logo-mark.svg', '/')).toBe('/logo-mark.svg');
});

test('links from a sub-folder, with or without a trailing slash', () => {
  expect(sitePath('', '/practice-website')).toBe('/practice-website/');
  expect(sitePath('logo-mark.svg', '/practice-website/')).toBe(
    '/practice-website/logo-mark.svg',
  );
});
