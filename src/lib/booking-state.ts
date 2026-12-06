export type ReservationState = { status: string; paid_cents: number; payment_method?: string | null };

export function confirmationState(reservation: ReservationState | undefined) {
  if (!reservation) return 'loading';
  if (reservation.status === 'cancelled') return 'cancelled';
  if (reservation.status === 'confirmed' || reservation.status === 'paid') return 'confirmed';
  return 'pending';
}