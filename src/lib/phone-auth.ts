/** Brazilian login numbers share one identity regardless of punctuation/country code. */
export function normalizeLoginPhone(value: string): string | null {
  if (/[A-Za-z]/.test(value)) return null;
  let digits = value.replace(/\D/g, "");
  if ((digits.length === 12 || digits.length === 13) && digits.startsWith("55")) digits = digits.slice(2);
  return /^[1-9][0-9][2-9][0-9]{7,8}$/.test(digits) ? digits : null;
}

export function phoneLoginEmail(phone: string): string {
  const normalized = normalizeLoginPhone(phone);
  if (!normalized) throw new Error("Informe um telefone válido com DDD.");
  return `${normalized}@telefone.naylzareis.app`;
}