import { readFile } from 'node:fs/promises';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { expect, test } from 'vitest';
import PracticePage from '../src/components/PracticePage.astro';

// The site is public at its Azure address before it moves to the
// practice's domain; search engines must not list that address.
test('the page asks search engines to stay away', async () => {
  const container = await AstroContainer.create();
  const html = await container.renderToString(PracticePage);

  expect(html).toContain('<meta name="robots" content="noindex, nofollow">');
  expect(html).not.toContain('Entwurf');
});

test('robots.txt blocks every crawler from every path', async () => {
  const robots = await readFile(
    new URL('../public/robots.txt', import.meta.url),
    'utf8',
  );

  expect(robots).toMatch(/^User-agent: \*$/m);
  expect(robots).toMatch(/^Disallow: \/$/m);
});
