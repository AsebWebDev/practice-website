import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { beforeAll, describe, expect, test, vi } from 'vitest';
import { practice, services } from '../src/content';
import Index from '../src/pages/index.astro';

// The repository holds no opening hours or notices; the page is rendered
// as a deployment would build it, with what the practice saved.
vi.mock('../src/content/index.ts', async (importOriginal) => {
  const { sampleHours, sampleNotices } = await import('./sample-content.ts');
  return {
    ...(await importOriginal<typeof import('../src/content/index.ts')>()),
    openingHours: sampleHours,
    notices: sampleNotices,
  };
});

let html: string;

beforeAll(async () => {
  const container = await AstroContainer.create();
  html = await container.renderToString(Index);
});

describe('the start page', () => {
  test('declares German as its language', () => {
    expect(html).toMatch(/<html lang="de"[ >]/);
  });

  test('has exactly one main heading, the practice name', () => {
    const mainHeadings = html.match(/<h1[\s>]/g) ?? [];

    expect(mainHeadings).toHaveLength(1);
    expect(html).toMatch(new RegExp(`<h1[^>]*>\\s*${practice.name}\\s*</h1>`));
  });

  test('offers a link from the header to the opening hours', () => {
    const header = html.match(/<header[\s\S]*?<\/header>/)?.[0] ?? '';

    expect(header).toMatch(
      /href="#oeffnungszeiten"[^>]*>\s*Öffnungszeiten\s*</,
    );
  });

  test.each([
    ['/impressum/', 'Impressum'],
    ['/datenschutz/', 'Datenschutz'],
  ])('links to %s from the footer', (href, text) => {
    const footer = html.match(/<footer[\s\S]*?<\/footer>/)?.[0] ?? '';

    expect(footer).toMatch(new RegExp(`href="${href}"[^>]*>\\s*${text}\\s*<`));
  });

  test('offers a phone link that dials the number', () => {
    expect(html).toContain(`href="tel:${practice.phone.international}"`);
    expect(html).toContain(practice.phone.display);
  });

  test('offers an email link', () => {
    expect(html).toContain(`href="mailto:${practice.email}"`);
  });

  test('lists opening hours for all seven weekdays', () => {
    const rows = html.match(/<tr[^>]*data-weekday="/g) ?? [];

    expect(rows).toHaveLength(7);
    expect(html).toContain('8:00–13:00 Uhr');
    expect(html).toContain('nach Vereinbarung');
    expect(html).toContain('geschlossen');
    expect(html).toMatch(/<p data-hours-missing hidden/);
  });

  test('shows the letter from the dentist with her portrait', () => {
    expect(html).toContain(practice.about.salutation);
    for (const paragraph of practice.about.paragraphs) {
      expect(html).toContain(paragraph);
    }
    expect(html).toMatch(
      /<picture>[\s\S]*?alt="Maria Schuch"[\s\S]*?<\/picture>/,
    );
    expect(html).not.toMatch(/Foto (der Praxis|des Teams) folgt/);
  });

  test('shows every service with all its paragraphs', () => {
    // The HTML writes an ampersand as &amp;.
    const escaped = (text: string) => text.replaceAll('&', '&amp;');

    for (const service of services) {
      expect(html).toContain(escaped(service.title));
      for (const paragraph of service.paragraphs) {
        expect(html).toContain(escaped(paragraph));
      }
    }
  });

  test('introduces the practice first and ends with the contact details', () => {
    const order = [...html.matchAll(/<section id="([^"]+)"/g)].map(
      (match) => match[1],
    );

    expect(order).toEqual([
      'praxis',
      'leistungen',
      'oeffnungszeiten',
      'kontakt',
    ]);
  });

  test.each(['praxis', 'leistungen', 'oeffnungszeiten', 'kontakt'])(
    'has a labelled section "%s"',
    (id) => {
      expect(html).toContain(`id="${id}"`);
      expect(html).toContain(`aria-labelledby="${id}-heading"`);
      expect(html).toContain(`id="${id}-heading"`);
    },
  );
});
