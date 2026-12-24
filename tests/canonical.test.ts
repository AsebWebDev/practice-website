import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { expect, test } from 'vitest';
import Datenschutz from '../src/pages/datenschutz.astro';
import Index from '../src/pages/index.astro';

const site = 'https://www.example.de';

test.each([
  ['/', Index],
  ['/datenschutz/', Datenschutz],
])('%s names its address on the site as canonical', async (path, page) => {
  const container = await AstroContainer.create({ astroConfig: { site } });
  const html = await container.renderToString(page, {
    request: new Request(`https://other-host.example${path}`),
  });

  expect(html).toContain(`<link rel="canonical" href="${site}${path}">`);
});

test('a build without a site URL has no canonical link', async () => {
  const container = await AstroContainer.create();
  const html = await container.renderToString(Index);

  expect(html).not.toContain('rel="canonical"');
});
