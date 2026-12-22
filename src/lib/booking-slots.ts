import type { Busy } from './salon';

export type BookingInterval = Busy & { blocked: boolean };

export function bookingSlotState(start: number, durationMin: number, busy: BookingInterval[], isAdmin: boolean) {
  const finish = start + durationMin * 60000;
  const conflicts = busy.filter((b) => start < b.end && finish > b.start);
  return {
    taken: conflicts.some((b) => b.blocked || !isAdmin || b.start <= start),
    overlap: isAdmin && conflicts.some((b) => !b.blocked && b.start > start),
  };
}