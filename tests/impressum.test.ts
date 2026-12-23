import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { beforeAll, expect, test } from 'vitest';
import { practice } from '../src/content';
import Impressum from '../src/pages/impressum.astro';

let html: string;

beforeAll(async () => {
  const container = await AstroContainer.create();
  html = await container.renderToString(Impressum);
});

test('has one main heading', () => {
  expect(html.match(/<h1[\s>]/g)).toHaveLength(1);
  expect(html).toMatch(/<h1[^>]*>\s*Impressum\s*<\/h1>/);
});

test('names the practice with its address and two ways to reach it', () => {
  expect(html).toContain(practice.name);
  expect(html).toContain(practice.address.street);
  expect(html).toContain(`href="tel:${practice.phone.international}"`);
  expect(html).toContain(`href="mailto:${practice.email}"`);
});

test('gives what the law asks of a regulated profession', () => {
  expect(html).toContain(
    'Zahnärztin, verliehen in der Bundesrepublik Deutschland',
  );
  expect(html).toContain('Landeszahnärztekammer Brandenburg');
  expect(html).toContain('Kassenzahnärztliche Vereinigung Land Brandenburg');
  expect(html).toContain('Zahnheilkundegesetz');
});
