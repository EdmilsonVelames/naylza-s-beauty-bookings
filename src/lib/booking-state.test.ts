import { describe, expect, it } from 'vitest';
import { confirmationState } from './booking-state';
import { toIsoSlot, sameDayRange, overlaps, readDraft } from './salon';

describe('reservation rules', () => {
  it('confirms a pay-at-salon reservation with no money received', () => {
    expect(confirmationState({ status: 'confirmed', paid_cents: 0, payment_method: 'salao' })).toBe('confirmed');
  });
  it('confirms a package session without a deposit', () => {
    expect(confirmationState({ status: 'confirmed', paid_cents: 0, payment_method: 'pacote' })).toBe('confirmed');
  });
  it('does not confirm a cancelled paid reservation', () => {
    expect(confirmationState({ status: 'cancelled', paid_cents: 7500 })).toBe('cancelled');
  });
  it('keeps an unpaid pending reservation pending', () => {
    expect(confirmationState({ status: 'pending', paid_cents: 0 })).toBe('pending');
  });
  it('interprets 10:30 as salon time independently of device timezone', () => {
    expect(toIsoSlot(new Date(2026, 11, 6), '10:30')).toBe('2026-12-06T13:30:00.000Z');
  });
  it('uses salon midnight for daily boundaries', () => {
    expect(sameDayRange(new Date(2026, 11, 6)).start).toBe('2026-12-06T03:00:00.000Z');
  });
  it('rejects an interval starting inside an existing appointment', () => {
    expect(overlaps(30 * 60000, 60, [{ start: 0, end: 60 * 60000 }])).toBe(true);
    expect(overlaps(60 * 60000, 60, [{ start: 0, end: 60 * 60000 }])).toBe(false);
  });
  it('reading a draft on the server returns null', () => {
    expect(readDraft()).toBeNull();
  });
});