// Checks what /api/content returned before the page uses it. The public
// page does without the schema library to stay small, so this is a plain
// structural check; the API has already validated the content in full.

import { weekdays, type Weekday } from './weekdays.ts';

export type LiveRange = { from: string; to: string };

export type LiveNotice = {
  kind: string;
  text: string;
  from?: string;
  until: string;
};

export type LiveHours = {
  days: Record<Weekday, LiveRange[]>;
  byAppointment?: string[];
  note?: string;
};

export type LiveContent = {
  /** Null while the practice has not saved any opening hours. */
  openingHours: LiveHours | null;
  notices: LiveNotice[];
};

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isString = (value: unknown): value is string => typeof value === 'string';

const isRange = (value: unknown): value is LiveRange =>
  isObject(value) && isString(value.from) && isString(value.to);

const isNotice = (value: unknown): value is LiveNotice =>
  isObject(value) &&
  isString(value.kind) &&
  isString(value.text) &&
  isString(value.until) &&
  (value.from === undefined || isString(value.from));

const isHours = (value: unknown): value is LiveHours => {
  if (!isObject(value)) return false;

  const { days, byAppointment, note } = value;

  return (
    isObject(days) &&
    weekdays.every(
      (day) => Array.isArray(days[day]) && days[day].every(isRange),
    ) &&
    (byAppointment === undefined ||
      (Array.isArray(byAppointment) && byAppointment.every(isString))) &&
    (note === undefined || isString(note))
  );
};

export function isLiveContent(value: unknown): value is LiveContent {
  return (
    isObject(value) &&
    (value.openingHours === null || isHours(value.openingHours)) &&
    Array.isArray(value.notices) &&
    value.notices.every(isNotice)
  );
}
