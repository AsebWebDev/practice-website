import { expect, test, type Page } from '@playwright/test';
import {
  expectNoAxeViolations,
  expectNoHorizontalScroll,
  fakeApi,
  fixClock,
  savedContent,
} from './fixtures.ts';

// The pages under test are built from the repository, which holds no
// opening hours: everything shown about hours comes from the API.

test.beforeEach(async ({ page }) => {
  await fixClock(page);
});

const hoursCell = (day: string) => `[data-weekday="${day}"] td`;
const hoursTable = (page: Page) =>
  page.getByRole('table', { name: 'Öffnungszeiten nach Wochentag' });
const missingHours = (page: Page) =>
  page.getByText('Die Öffnungszeiten können gerade nicht angezeigt werden.');

test('shows the saved opening hours and notices', async ({ page }) => {
  await fakeApi(page);
  await page.goto('/');

  await expect(hoursTable(page)).toBeVisible();
  await expect(page.locator(hoursCell('monday'))).toHaveText(
    '8:00–13:00 Uhr14:00–18:00 Uhr',
  );
  await expect(page.locator(hoursCell('friday'))).toHaveText(
    'nach Vereinbarung',
  );
  await expect(page.locator(hoursCell('saturday'))).toHaveText('geschlossen');
  await expect(page.locator('tr[aria-current="date"] th')).toHaveText(
    'Dienstag (heute)',
  );
  await expect(missingHours(page)).toBeHidden();
  await expect(page.getByText('werden geladen')).toBeHidden();
  // No sentence under the table was saved, so none is shown.
  await expect(page.locator('[data-hours-note]')).toBeHidden();
  await expectNoHorizontalScroll(page);
  await expectNoAxeViolations(page);
});

test('says the hours are loading while the API is slow', async ({ page }) => {
  let answer: () => void = () => {};
  const answered = new Promise<void>((resolve) => (answer = resolve));
  await page.route('**/api/content', async (route) => {
    await answered;
    await route.fulfill({ json: savedContent });
  });
  await page.goto('/');

  await expect(
    page.getByText('Die Öffnungszeiten werden geladen'),
  ).toBeVisible();
  await expect(hoursTable(page)).toBeHidden();

  answer();
  await expect(hoursTable(page)).toBeVisible();
  await expect(page.getByText('werden geladen')).toBeHidden();
});

test.describe('shows no hours but asks to call', () => {
  test('when there is no API', async ({ page }) => {
    await page.route('**/api/content', (route) =>
      route.fulfill({ status: 503 }),
    );
    await page.goto('/');

    await expect(missingHours(page)).toBeVisible();
    await expect(
      page
        .locator('[data-hours-missing]')
        .getByRole('link', { name: '030 9447005' }),
    ).toHaveAttribute('href', 'tel:+49309447005');
    await expect(hoursTable(page)).toBeHidden();
    await expectNoAxeViolations(page);
  });

  test('when no hours have been saved yet', async ({ page }) => {
    await fakeApi(page, { openingHours: null, notices: [], version: {} });
    await page.goto('/');

    await expect(missingHours(page)).toBeVisible();
    await expect(hoursTable(page)).toBeHidden();
  });

  test('when the API answers with something else', async ({ page }) => {
    await page.route('**/api/content', (route) =>
      route.fulfill({ json: { error: 'Content is not available.' } }),
    );
    await page.goto('/');

    await expect(missingHours(page)).toBeVisible();
  });
});

test('shows a notice only from its first to its last day', async ({ page }) => {
  await fakeApi(page, {
    ...savedContent,
    notices: [
      {
        kind: 'info',
        text: 'Neue Telefonnummer ab Januar',
        until: '2027-01-31',
      },
      {
        kind: 'closed',
        text: 'Brückentag geschlossen',
        from: '2027-05-14',
        until: '2027-05-14',
      },
    ],
  });
  await page.goto('/');

  const bar = page.getByRole('complementary', { name: 'Aktuelle Hinweise' });
  await expect(bar.getByText('Neue Telefonnummer ab Januar')).toBeVisible();
  // Starts in May: in the page, but hidden until then.
  await expect(bar.getByText('Brückentag geschlossen')).toBeHidden();
});

test('hides a notice after its last day', async ({ page }) => {
  await fixClock(page, new Date('2027-01-03T09:00:00+01:00'));
  await fakeApi(page);
  await page.goto('/');

  await expect(
    page.getByRole('complementary', { name: 'Aktuelle Hinweise' }),
  ).toBeHidden();
});

test('shows the logo, the name and the slogan at the top', async ({ page }) => {
  await fakeApi(page);
  await page.goto('/');

  const header = page.getByRole('banner');
  const logo = header.locator('img[src$="logo-mark.svg"]');

  await expect(logo).toBeVisible();
  // The name next to it is real text, so the image needs no text of its own.
  await expect(logo).toHaveAttribute('alt', '');
  expect(
    await logo.evaluate((img: HTMLImageElement) => img.naturalWidth),
  ).toBeGreaterThan(0);
  await expect(
    header.getByRole('heading', {
      level: 1,
      name: 'Zahnarztpraxis Maria Schuch',
    }),
  ).toBeVisible();
  await expect(
    header.getByText('Ihr Lächeln liegt uns am Herzen.'),
  ).toBeVisible();
  await expect(
    page.getByText('Entwurf – die Seite ist noch nicht fertig.'),
  ).toBeVisible();
  await expectNoHorizontalScroll(page);
  await expectNoAxeViolations(page);
});

test('shows the letter with a small, sharp portrait', async ({ page }) => {
  await fakeApi(page);
  await page.goto('/');

  const about = page.locator('#praxis');
  await expect(
    about.getByText('Liebe Patientinnen und Patienten,'),
  ).toBeVisible();
  const portrait = about.getByRole('img', { name: 'Maria Schuch' });
  await portrait.scrollIntoViewIfNeeded();
  await expect(portrait).toBeVisible();
  // The browser picks a small WebP, not the full-size original.
  expect(
    await portrait.evaluate((img: HTMLImageElement) => img.currentSrc),
  ).toMatch(/\.webp$/);
  expect(
    await portrait.evaluate((img: HTMLImageElement) => img.naturalWidth),
  ).toBeLessThanOrEqual(512);
  await expect(about.getByText('folgt')).toHaveCount(0);
  await expectNoHorizontalScroll(page);
  await expectNoAxeViolations(page);
});

test('opens a service description by click and by keyboard', async ({
  page,
}) => {
  await fakeApi(page);
  await page.goto('/');

  const services = page.locator('#leistungen');
  // The titles stay headings, so screen reader users can jump between them.
  await expect(services.getByRole('heading', { level: 3 })).toHaveCount(8);

  const bleaching = services.locator('summary', { hasText: 'Bleaching' });
  const text = services.getByText('Weiße Zähne wirken lebendig');
  await expect(text).toBeHidden();
  await bleaching.click();
  await expect(text).toBeVisible();

  const labor = services.locator('summary', { hasText: 'Praxiseigenes Labor' });
  await labor.focus();
  await page.keyboard.press('Enter');
  await expect(
    services.getByText('In unserem hauseigenen Dentallabor'),
  ).toBeVisible();

  await expectNoHorizontalScroll(page);
  await expectNoAxeViolations(page);
});

for (const [link, title] of [
  ['Impressum', 'Impressum'],
  ['Datenschutz', 'Datenschutzerklärung'],
]) {
  test(`reaches the page "${title}" from the footer`, async ({ page }) => {
    await fakeApi(page, savedContent);
    await page.goto('/');
    await page
      .getByRole('contentinfo')
      .getByRole('link', { name: link })
      .click();

    await expect(
      page.getByRole('heading', { level: 1, name: title }),
    ).toBeVisible();
    await expectNoAxeViolations(page);

    await page.setViewportSize({ width: 320, height: 800 });
    await expectNoHorizontalScroll(page);
  });
}
