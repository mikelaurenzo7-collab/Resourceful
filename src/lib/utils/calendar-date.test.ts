import { describe, expect, it } from 'vitest';
import { formatCalendarDate, parseCalendarDate, toCalendarDateString } from './calendar-date';

describe('formatCalendarDate', () => {
  it('keeps a date-only deadline on the same calendar day', () => {
    expect(formatCalendarDate('2027-05-15')).toBe('May 15, 2027');
    expect(formatCalendarDate('2027-05-15', { month: 'short', day: 'numeric' })).toBe('May 15');
  });
});

describe('parseCalendarDate', () => {
  it('parses YYYY-MM-DD as a local calendar date', () => {
    const date = parseCalendarDate('2027-05-15');
    expect(date.getFullYear()).toBe(2027);
    expect(date.getMonth()).toBe(4);
    expect(date.getDate()).toBe(15);
  });
});

describe('toCalendarDateString', () => {
  it('serializes a local calendar date without a UTC day shift', () => {
    expect(toCalendarDateString(new Date(2027, 4, 15))).toBe('2027-05-15');
  });
});
