import {
  builtOpeningHoursSchema,
  noticesSchema,
  type Notice,
  type OpeningHours,
} from '../src/content/schema.ts';

export type LiveParts = {
  openingHours: OpeningHours | null;
  notices: Notice[];
};

/**
 * Reads an /api/content answer with the same checks as the content files.
 * Returns undefined when any part fails them: the build must not mix what
 * the practice saved with anything else.
 */
export function validLiveParts(body: unknown): LiveParts | undefined {
  if (typeof body !== 'object' || body === null) return undefined;

  const record = body as Record<string, unknown>;
  const hours = builtOpeningHoursSchema.safeParse(record.openingHours);
  const notices = noticesSchema.safeParse(record.notices);

  if (!hours.success || !notices.success) return undefined;

  return { openingHours: hours.data, notices: notices.data };
}
