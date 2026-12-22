import { readFile } from 'node:fs/promises';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { expect, test } from 'vitest';
import PracticePage from '../src/components/PracticePage.astro';

test('the page says it is a draft and asks search engines to stay away', async () => {
  const container = await AstroContainer.create();
  const html = await container.renderToString(PracticePage);

  expect(html).toContain('Entwurf – die Seite ist noch nicht fertig.');
  expect(html).toContain('<meta name="robots" content="noindex, nofollow">');
  expect(html).toMatch(/<title>Entwurf: /);
});

test('robots.txt blocks every crawler from every path', async () => {
  const robots = await readFile(
    new URL('../public/robots.txt', import.meta.url),
    'utf8',
  );

  expect(robots).toMatch(/^User-agent: \*$/m);
  expect(robots).toMatch(/^Disallow: \/$/m);
});
