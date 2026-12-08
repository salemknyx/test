export function monthlyPayment(
  sellingPrice: number,
  downPayment: number,
  tradeValue: number,
  apr: number,
  termMonths: number
): number {
  const amountFinanced = Math.max(sellingPrice - (downPayment || 0) - (tradeValue || 0), 0);
  if (termMonths <= 0) return amountFinanced;
  const r = apr / 100 / 12;
  if (r <= 0) return Math.round(amountFinanced / termMonths);
  const p = (amountFinanced * r) / (1 - Math.pow(1 + r, -termMonths));
  return Math.round(p);
}

export function frontEndGross(
  sellingPrice: number | null,
  cost: number | null
): number | null {
  if (sellingPrice == null || cost == null) return null;
  return sellingPrice - cost;
}
