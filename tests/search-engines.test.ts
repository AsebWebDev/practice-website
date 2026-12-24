import { readFile } from 'node:fs/promises';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { expect, test } from 'vitest';
import NotFound from '../src/pages/404.astro';
import Impressum from '../src/pages/impressum.astro';
import Index from '../src/pages/index.astro';
import NoAccess from '../src/pages/kein-zugriff.astro';
import Editor from '../src/pages/pflege/index.astro';

const noindex = '<meta name="robots" content="noindex, nofollow">';

async function render(page: Parameters<AstroContainer['renderToString']>[0]) {
  const container = await AstroContainer.create();
  return container.renderToString(page);
}

test.each([
  ['the start page', Index],
  ['the imprint', Impressum],
])('search engines may list %s', async (_name, page) => {
  expect(await render(page)).not.toContain(noindex);
});

test.each([
  ['the editing page', Editor],
  ['the page for missing access', NoAccess],
  ['the not-found page', NotFound],
])('search engines stay away from %s', async (_name, page) => {
  expect(await render(page)).toContain(noindex);
});

test('robots.txt blocks no crawler from any path', async () => {
  const robots = await readFile(
    new URL('../public/robots.txt', import.meta.url),
    'utf8',
  );

  expect(robots).toMatch(/^User-agent: \*$/m);
  expect(robots).toMatch(/^Disallow:\s*$/m);
});
