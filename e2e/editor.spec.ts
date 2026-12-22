import { expect, test, type Page } from '@playwright/test';
import {
  expectNoAxeViolations,
  expectNoHorizontalScroll,
  fakeApi,
  fixClock,
  signIn,
} from './fixtures.ts';

test.beforeEach(async ({ page }) => {
  await fixClock(page);
});

const day = (page: Page, name: string) =>
  page.getByRole('group', { name, exact: true });
const byAppointment = (page: Page, name: string) =>
  day(page, name).getByRole('checkbox', { name: 'nach Vereinbarung' });

async function openAsEditor(page: Page) {
  await signIn(page, ['editor']);
  const saved = await fakeApi(page);
  await page.goto('/pflege/');
  await expect(page.getByRole('button', { name: 'Speichern' })).toBeVisible();
  return saved;
}

test('asks visitors who are not signed in to sign in', async ({ page }) => {
  await signIn(page, null);
  await page.goto('/pflege/');

  await expect(page.getByRole('link', { name: 'Anmelden' })).toBeVisible();
  await expect(page.locator('form')).toBeHidden();
});

test('asks for the sign-in without the browser cache', async ({ page }) => {
  await signIn(page, ['editor']);
  await fakeApi(page);
  // The cache mode is not visible in the request Playwright sees, so the
  // page records it from its own calls to fetch.
  await page.addInitScript(() => {
    const record: (string | undefined)[] = [];
    Object.assign(window, { meCacheModes: record });
    const original = window.fetch.bind(window);
    window.fetch = (input, init) => {
      if (String(input).endsWith('/.auth/me')) record.push(init?.cache);
      return original(input, init);
    };
  });
  await page.goto('/pflege/');
  await expect(page.getByRole('button', { name: 'Speichern' })).toBeVisible();

  const modes = await page.evaluate(
    () => (window as unknown as { meCacheModes: unknown[] }).meCacheModes,
  );
  expect(modes.length).toBeGreaterThan(0);
  expect(new Set(modes)).toEqual(new Set(['no-store']));
});

test('tells signed-in users without the role that they have no access', async ({
  page,
}) => {
  await signIn(page, []);
  await page.goto('/pflege/');

  await expect(
    page.getByText('nicht für die Pflege freigeschaltet'),
  ).toBeVisible();
  await expect(page.locator('form')).toBeHidden();
});

test('loads the current content into the form', async ({ page }) => {
  await openAsEditor(page);

  const monday = day(page, 'Montag');
  await expect(monday.getByLabel('Montag, Zeitraum 1, von')).toHaveValue(
    '08:00',
  );
  await expect(monday.getByLabel('Montag, Zeitraum 2, bis')).toHaveValue(
    '18:00',
  );
  await expect(day(page, 'Samstag')).toContainText('geschlossen');
  await expect(byAppointment(page, 'Freitag')).toBeChecked();
  await expect(byAppointment(page, 'Montag')).not.toBeChecked();
  await expect(page.getByLabel('Text (höchstens 300 Zeichen)')).toHaveValue(
    /23\. Dezember/,
  );
  await expectNoHorizontalScroll(page);
  await expectNoAxeViolations(page);
});

test('lists every problem, next to the field and at the top', async ({
  page,
}) => {
  const saved = await openAsEditor(page);

  await day(page, 'Montag').getByLabel('Montag, Zeitraum 2, von').fill('11:00');
  await page.getByRole('button', { name: 'Hinweis hinzufügen' }).click();
  await page.getByRole('button', { name: 'Speichern' }).click();

  const summary = page.locator('[data-error-summary]');
  await expect(summary).toBeFocused();
  await expect(summary.getByRole('link')).toHaveText([
    /^Montag: Die Zeiträume müssen nacheinander liegen/,
    'Hinweis 2, Text: Bitte einen Text eingeben.',
    'Hinweis 2, Letzter Tag: Bitte ein Datum wählen.',
  ]);
  await expect(
    page.getByRole('textbox', { name: 'Text (höchstens 300 Zeichen)' }).last(),
  ).toHaveAttribute('aria-invalid', 'true');
  expect(saved).toHaveLength(0);
  await expectNoAxeViolations(page);

  // A link in the summary moves focus to the field.
  await summary.getByRole('link', { name: /Letzter Tag/ }).click();
  await expect(page.getByLabel('Letzter Tag').last()).toBeFocused();
});

test('takes back a message as soon as its field is fixed', async ({ page }) => {
  await openAsEditor(page);

  const mondayFrom = day(page, 'Montag').getByLabel('Montag, Zeitraum 2, von');
  await mondayFrom.fill('11:00');
  await page.getByRole('button', { name: 'Hinweis hinzufügen' }).click();
  await page.getByRole('button', { name: 'Speichern' }).click();

  const summary = page.locator('[data-error-summary]');
  await expect(summary.getByRole('link')).toHaveCount(3);

  // Fixing Monday removes its message, and the cursor stays in the field.
  await mondayFrom.fill('14:00');
  await expect(mondayFrom).toBeFocused();
  await expect(summary.getByRole('link')).toHaveText([
    'Hinweis 2, Text: Bitte einen Text eingeben.',
    'Hinweis 2, Letzter Tag: Bitte ein Datum wählen.',
  ]);
  await expect(
    day(page, 'Montag').locator('[data-error]:not([hidden])'),
  ).toHaveCount(0);

  // A new problem made while typing waits for the next save.
  await day(page, 'Dienstag').getByLabel('Dienstag, bis').fill('');
  await expect(summary.getByRole('link')).toHaveCount(2);

  const text = page
    .getByRole('textbox', { name: 'Text (höchstens 300 Zeichen)' })
    .last();
  await text.fill('Praxis geschlossen');
  await expect(text).not.toHaveAttribute('aria-invalid');
  await page.getByLabel('Letzter Tag').last().fill('2027-01-08');
  await expect(summary).toBeHidden();

  await page.getByRole('button', { name: 'Speichern' }).click();
  await expect(summary.getByRole('link')).toHaveText([
    'Dienstag, bis: Bitte eine Uhrzeit wie 08:30 eingeben.',
  ]);
});

test('saves the changes with the version it started from', async ({ page }) => {
  const saved = await openAsEditor(page);

  const saturday = day(page, 'Samstag');
  await saturday.getByRole('button', { name: 'Zeitraum hinzufügen' }).click();
  await expect(saturday.getByLabel('Samstag, von')).toBeFocused();
  await saturday.getByLabel('Samstag, von').fill('09:00');
  await saturday.getByLabel('Samstag, bis').fill('12:00');
  await page.getByRole('button', { name: 'Speichern' }).click();

  await expect(page.getByRole('status')).toHaveText(
    /^Gespeichert um \d{1,2}:\d{2} Uhr\./,
  );
  expect(saved).toHaveLength(1);
  expect(saved[0]?.body).toMatchObject({
    openingHours: { days: { saturday: [{ from: '09:00', to: '12:00' }] } },
    version: {},
  });

  // The next save sends the version the first one returned.
  await page
    .getByLabel('Satz unter der Tabelle (freiwillig, höchstens 200 Zeichen)')
    .fill('Neu');
  await page.getByRole('button', { name: 'Speichern' }).click();
  await expect.poll(() => saved.length).toBe(2);
  expect(saved[1]?.body).toMatchObject({
    version: { openingHours: 'v2', notices: 'v2' },
  });
});

test('explains a conflict with someone who saved in between', async ({
  page,
}) => {
  await signIn(page, ['editor']);
  await fakeApi(page, undefined, () => ({
    status: 409,
    json: { error: 'Someone else saved in the meantime.' },
  }));
  await page.goto('/pflege/');

  await page
    .getByLabel('Satz unter der Tabelle (freiwillig, höchstens 200 Zeichen)')
    .fill('x');
  await page.getByRole('button', { name: 'Speichern' }).click();

  await expect(page.getByRole('status')).toHaveText(
    /^Jemand anderes hat in der Zwischenzeit gespeichert\./,
  );
});

test('moves focus back to the add button after removing a range', async ({
  page,
}) => {
  await openAsEditor(page);

  const wednesday = day(page, 'Mittwoch');
  await wednesday.getByRole('button', { name: 'Mittwoch entfernen' }).click();

  await expect(wednesday).toContainText('geschlossen');
  await expect(
    wednesday.getByRole('button', { name: 'Zeitraum hinzufügen' }),
  ).toBeFocused();
});

test('sets any day to "nach Vereinbarung" and back', async ({ page }) => {
  const saved = await openAsEditor(page);

  // Ticked, a day hides its hours and cannot get new ones.
  const tuesday = day(page, 'Dienstag');
  await byAppointment(page, 'Dienstag').check();
  await expect(tuesday.getByLabel('Dienstag, von')).toBeHidden();
  await expect(
    tuesday.getByRole('button', { name: 'Zeitraum hinzufügen' }),
  ).toBeHidden();
  await expect(tuesday.getByText('geschlossen')).toBeHidden();

  // Unticked, a day without hours is closed again.
  const friday = day(page, 'Freitag');
  await byAppointment(page, 'Freitag').uncheck();
  await expect(friday).toContainText('geschlossen');
  await expect(
    friday.getByRole('button', { name: 'Zeitraum hinzufügen' }),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Speichern' }).click();
  await expect.poll(() => saved.length).toBe(1);
  expect(saved[0]?.body).toMatchObject({
    openingHours: {
      days: { tuesday: [], friday: [] },
      byAppointment: ['tuesday'],
    },
  });

  // Unticking again brings the hours back that were only hidden.
  await byAppointment(page, 'Dienstag').uncheck();
  await expect(tuesday.getByLabel('Dienstag, von')).toHaveValue('08:00');
  await expectNoAxeViolations(page);
});

test('starts with an empty week when no hours were saved yet', async ({
  page,
}) => {
  await signIn(page, ['editor']);
  const saved = await fakeApi(page, {
    openingHours: null,
    notices: [],
    version: {},
  });
  await page.goto('/pflege/');

  const monday = day(page, 'Montag');
  await expect(monday).toContainText('geschlossen');
  await expect(byAppointment(page, 'Freitag')).not.toBeChecked();

  await monday.getByRole('button', { name: 'Zeitraum hinzufügen' }).click();
  await monday.getByLabel('Montag, von').fill('08:00');
  await monday.getByLabel('Montag, bis').fill('13:00');
  await page.getByRole('button', { name: 'Speichern' }).click();

  await expect.poll(() => saved.length).toBe(1);
  expect(saved[0]?.body).toMatchObject({
    openingHours: { days: { monday: [{ from: '08:00', to: '13:00' }] } },
  });
});
