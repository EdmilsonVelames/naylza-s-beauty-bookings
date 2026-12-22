import { describe, expect, it } from 'vitest';
import { bookingSlotState } from './booking-slots';

const minute = 60000;
const busy = [{ start: 9 * 60 * minute, end: 11 * 60 * minute, blocked: false }];
describe('earlier admin bookings', () => {
  it.each([7 * 60, 7 * 60 + 30, 8 * 60, 8 * 60 + 30])('allows admin two-hour booking at minute %i before 09:00', (start) => {
    expect(bookingSlotState(start * minute, 120, busy, true).taken).toBe(false);
  });
  it('does not warn when the earlier service ends exactly at 09:00', () => {
    expect(bookingSlotState(7 * 60 * minute, 120, busy, true).overlap).toBe(false);
  });
  it('warns that the 08:00 admin booking overlaps', () => {
    expect(bookingSlotState(8 * 60 * minute, 120, busy, true).overlap).toBe(true);
  });
  it.each([9 * 60, 9 * 60 + 30, 10 * 60, 10 * 60 + 30])('keeps occupied minute %i blocked for admin', (start) => {
    expect(bookingSlotState(start * minute, 120, busy, true).taken).toBe(true);
  });
  it('allows the next service starting exactly at 11:00', () => {
    expect(bookingSlotState(11 * 60 * minute, 120, busy, true).taken).toBe(false);
  });
  it('does not allow clients or non-admin staff to overlap', () => {
    expect(bookingSlotState(8 * 60 * minute, 120, busy, false).taken).toBe(true);
    expect(bookingSlotState(7 * 60 * minute, 120, busy, false).taken).toBe(false);
  });
  it('never overrides manual blocks', () => {
    expect(bookingSlotState(8 * 60 * minute, 120, [{ ...busy[0]!, blocked: true }], true).taken).toBe(true);
  });
});