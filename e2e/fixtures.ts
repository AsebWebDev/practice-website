import { AxeBuilder } from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';
import type { Notice, OpeningHours } from '../src/content/schema.ts';
import { sampleHours, sampleNotices } from '../tests/sample-content.ts';

export type Content = {
  openingHours: OpeningHours | null;
  notices: Notice[];
  version: Record<string, string>;
};

/** What the API answers once the practice has saved hours and a notice. */
export const savedContent: Content = {
  openingHours: sampleHours,
  notices: sampleNotices,
  version: {},
};

/** A Tuesday in December, before the holiday notice in the content starts. */
export const now = new Date('2026-12-01T09:00:00+01:00');

export async function fixClock(page: Page, at = now) {
  await page.clock.setFixedTime(at);
}

/** Answers /.auth/me the way Static Web Apps does. */
export async function signIn(page: Page, roles: string[] | null) {
  await page.route('**/.auth/me', (route) =>
    route.fulfill({
      json: {
        clientPrincipal: roles && {
          identityProvider: 'aad',
          userId: 'test-user',
          userDetails: 'maria@example.com',
          userRoles: ['anonymous', 'authenticated', ...roles],
        },
      },
    }),
  );
}

export type Saved = { body: unknown };

/**
 * Stands in for GET and PUT /api/content. Saves are recorded, and the
 * answer to a save can be set per test.
 */
export async function fakeApi(
  page: Page,
  content: Content = savedContent,
  answerSave: (body: unknown) => { status: number; json: unknown } = (
    body,
  ) => ({
    status: 200,
    json: {
      ...(body as object),
      version: { openingHours: 'v2', notices: 'v2' },
    },
  }),
) {
  const saved: Saved[] = [];

  await page.route('**/api/content', async (route) => {
    const request = route.request();
    if (request.method() === 'GET') {
      return route.fulfill({ json: content });
    }
    const body: unknown = request.postDataJSON();
    saved.push({ body });
    const { status, json } = answerSave(body);
    return route.fulfill({ status, json });
  });

  return saved;
}

export async function expectNoAxeViolations(page: Page) {
  const result = await new AxeBuilder({ page })
    .withTags([
      'wcag2a',
      'wcag2aa',
      'wcag21a',
      'wcag21aa',
      'wcag22aa',
      'best-practice',
    ])
    .analyze();

  expect(
    result.violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`),
  ).toEqual([]);
}

export async function expectNoHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBe(0);
}
