import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { beforeAll, expect, test } from 'vitest';
import { practice } from '../src/content';
import Index from '../src/pages/index.astro';

// Built from the repository alone, as before the practice saves any hours.
let html: string;

beforeAll(async () => {
  const container = await AstroContainer.create();
  html = await container.renderToString(Index);
});

test('shows no opening hours, rather than invented ones', () => {
  expect(html).toMatch(/<table[^>]*class="opening-hours[^"]*"[^>]*\shidden/);
  expect(html).not.toMatch(/\d:\d\d–\d+:\d\d Uhr/);
});

test('asks visitors to call instead, with the number as a link', () => {
  expect(html).toMatch(/<p data-hours-missing>/);
  expect(html).toContain(
    'Die Öffnungszeiten können gerade nicht angezeigt werden.',
  );
  expect(html).toContain(`href="tel:${practice.phone.international}"`);
});

test('ships the loading line hidden, for the page script to show', () => {
  expect(html).toMatch(/<p data-hours-loading hidden>/);
});
