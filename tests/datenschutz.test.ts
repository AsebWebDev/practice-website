import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { beforeAll, expect, test } from 'vitest';
import { practice } from '../src/content';
import Datenschutz from '../src/pages/datenschutz.astro';

let html: string;

beforeAll(async () => {
  const container = await AstroContainer.create();
  html = await container.renderToString(Datenschutz);
});

test('names the practice as the one responsible, with its contact details', () => {
  expect(html).toContain(practice.name);
  expect(html).toContain(practice.address.street);
  expect(html).toContain(`href="tel:${practice.phone.international}"`);
  expect(html).toContain(`href="mailto:${practice.email}"`);
});

test('has one main heading', () => {
  expect(html.match(/<h1[\s>]/g)).toHaveLength(1);
  expect(html).toMatch(/<h1[^>]*>\s*Datenschutzerklärung\s*<\/h1>/);
});

test('names the supervisory authority for Brandenburg', () => {
  expect(html).toContain('Recht auf Akteneinsicht Brandenburg');
});
