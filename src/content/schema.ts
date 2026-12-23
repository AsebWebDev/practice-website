import { z } from 'zod';
import { weekdays } from '../lib/weekdays.ts';

// Messages are German because the practice staff see them in the editing
// form. They also appear in build errors.
const text = z.string().trim().min(1, 'Bitte einen Text eingeben.');

const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;

const time = z
  .string()
  .regex(timePattern, 'Bitte eine Uhrzeit wie 08:30 eingeben.');

const timeRange = z
  .object({ from: time, to: time })
  // Compared only when both times are valid: a missing time already has
  // its own message, and a second one about the order would mislead.
  .refine(
    (range) =>
      !timePattern.test(range.from) ||
      !timePattern.test(range.to) ||
      range.from < range.to,
    {
      message: 'Das Ende muss nach dem Beginn liegen.',
      path: ['to'],
    },
  );

// An empty list means the practice is closed that day, unless the day is
// one by appointment. Two ranges describe a day with a lunch break.
const dayHours = z
  .array(timeRange)
  .max(3, 'Höchstens drei Zeiträume pro Tag.')
  .refine(
    (ranges) =>
      ranges.every((range, index) => {
        const previous = ranges[index - 1];
        return !previous || previous.to <= range.from;
      }),
    {
      message:
        'Die Zeiträume müssen nacheinander liegen und dürfen sich nicht überschneiden.',
    },
  );

export const openingHoursSchema = z
  .object({
    days: z.object({
      monday: dayHours,
      tuesday: dayHours,
      wednesday: dayHours,
      thursday: dayHours,
      friday: dayHours,
      saturday: dayHours,
      sunday: dayHours,
    }),
    // Days on which patients come only by appointment. Such a day has no
    // fixed hours, so it is neither open at set times nor closed.
    byAppointment: z.array(z.enum(weekdays)).optional(),
    note: text.max(200, 'Bitte höchstens 200 Zeichen.').optional(),
  })
  .refine(
    (hours) =>
      (hours.byAppointment ?? []).every((day) => hours.days[day].length === 0),
    {
      message: 'Ein Tag nach Vereinbarung hat keine festen Zeiten.',
      path: ['byAppointment'],
    },
  );

/**
 * The opening hours as the site is built with them. They exist only in
 * the content store, which the deployment reads before the build; null
 * means nothing has been saved there yet. The repository holds no hours,
 * so the site never shows hours that the practice did not enter.
 */
export const builtOpeningHoursSchema = openingHoursSchema.nullable();

const date = z.iso.date('Bitte ein Datum wählen.');

export const noticeSchema = z
  .object({
    kind: z.enum(['info', 'closed'], 'Bitte eine Art wählen.'),
    // Keeps the notice bar readable on a phone.
    text: text.max(300, 'Bitte höchstens 300 Zeichen.'),
    // Without "from" the notice shows as soon as it is published.
    from: date.optional(),
    // The last day on which the notice is shown.
    until: date,
  })
  .refine((notice) => !notice.from || notice.from <= notice.until, {
    message: 'Der erste Tag darf nicht nach dem letzten liegen.',
    path: ['from'],
  });

export const noticesSchema = z.array(noticeSchema);

/** What the editing form saves and the API accepts. */
export const editableContentSchema = z.object({
  openingHours: openingHoursSchema,
  notices: noticesSchema,
});

export const servicesSchema = z
  .array(
    z.object({
      title: text,
      // One entry per paragraph of the description.
      paragraphs: z.array(text).min(1),
    }),
  )
  .min(1);

export const practiceSchema = z.object({
  name: text,
  // The line under the name in the logo.
  slogan: text,
  // A letter from the dentist: salutation, paragraphs, and her name.
  about: z.object({
    salutation: text,
    paragraphs: z.array(text).min(1),
    signature: text,
  }),
  address: z.object({
    street: text,
    postalCode: z.string().regex(/^\d{5}$/, 'must be five digits'),
    city: text,
  }),
  phone: z.object({
    display: text,
    // Used for the tel: link, which needs the number without spaces.
    international: z
      .string()
      .regex(/^\+[1-9]\d{6,14}$/, 'must look like +4930123456'),
  }),
  email: z.email(),
  // The practice on a map, for the route planner. It marks the house by
  // its coordinates: OpenStreetMap does not know the street in Panketal,
  // and a search by address finds the street of the same name in Berlin.
  mapUrl: z.url({ protocol: /^https$/ }),
});

export type OpeningHours = z.infer<typeof openingHoursSchema>;
export type TimeRange = z.infer<typeof timeRange>;
export type Notice = z.infer<typeof noticeSchema>;
export type Service = z.infer<typeof servicesSchema>[number];
export type Practice = z.infer<typeof practiceSchema>;

/**
 * Checks the content of one file and names that file in the error, so
 * whoever edited it can tell from the failed build where to look.
 */
export function parseContent<Schema extends z.ZodType>(
  schema: Schema,
  data: unknown,
  file: string,
): z.infer<Schema> {
  const result = schema.safeParse(data);

  if (!result.success) {
    throw new Error(
      `Invalid content in src/content/${file}:\n${z.prettifyError(result.error)}`,
    );
  }

  return result.data;
}
