import type { Notice, OpeningHours } from '../src/content/schema.ts';

// The repository holds no opening hours, so the tests bring their own: a
// week with a lunch break, a short day, and a day by appointment.
export const sampleHours: OpeningHours = {
  days: {
    monday: [
      { from: '08:00', to: '13:00' },
      { from: '14:00', to: '18:00' },
    ],
    tuesday: [{ from: '08:00', to: '14:00' }],
    wednesday: [{ from: '08:00', to: '13:00' }],
    thursday: [
      { from: '08:00', to: '13:00' },
      { from: '14:00', to: '18:00' },
    ],
    friday: [],
    saturday: [],
    sunday: [],
  },
  byAppointment: ['friday'],
};

export const sampleNotices: Notice[] = [
  {
    kind: 'closed',
    text: 'Unsere Praxis ist vom 23. Dezember bis zum 2. Januar geschlossen.',
    from: '2026-12-23',
    until: '2027-01-02',
  },
];
