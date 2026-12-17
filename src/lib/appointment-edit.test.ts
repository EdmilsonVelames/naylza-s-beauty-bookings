import { describe, it, expect } from 'vitest';
import { parseAppointmentTotal } from './appointment-edit';
import { overlaps } from './salon';

describe('appointment corrections', () => {
  it('accepts a custom price in reais', () => expect(parseAppointmentTotal('175,50', 5000)).toBe(17550));
  it('preserves received payments', () => expect(() => parseAppointmentTotal('49,99', 5000)).toThrow('valor já pago'));
  it('accepts a total equal to the amount already paid', () => expect(parseAppointmentTotal('50', 5000)).toBe(5000));
  it('rejects invalid and negative prices', () => {
    for (const value of ['-5', 'abc', '', '10,123']) expect(() => parseAppointmentTotal(value, 0)).toThrow();
  });
  it('does not block a preceding appointment that ends exactly at the next start', () => {
    const minute = 60000;
    expect(overlaps(9 * 60 * minute, 60, [{ start: 10 * 60 * minute, end: 12 * 60 * minute }])).toBe(false);
  });
  it('blocks a preceding appointment only when its duration crosses the next start', () => {
    const minute = 60000;
    expect(overlaps(9 * 60 * minute, 90, [{ start: 10 * 60 * minute, end: 12 * 60 * minute }])).toBe(true);
  });
});