export function parseAppointmentTotal(value: string, paidCents: number) {
  const text = value.trim().replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(text)) throw new Error('Informe um valor em reais, como 150,00.');
  const cents = Math.round(Number(text) * 100);
  if (!Number.isSafeInteger(cents) || cents > 2147483647) throw new Error('Valor inválido.');
  if (cents < paidCents) throw new Error('O total não pode ser menor que o valor já pago.');
  return cents;
}