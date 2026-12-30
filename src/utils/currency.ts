export function formatCurrency(
  amount: number | string,
  currencyCode = 'INR',
  currencySymbol = '₹',
): string {
  const num = typeof amount === 'string' ? Number.parseFloat(amount) : amount;
  if (!Number.isFinite(num)) {
    return `${currencySymbol}0.00`;
  }
  const locale = currencyCode === 'INR' ? 'en-IN' : 'en-US';
  const formatted = new Intl.NumberFormat(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(num));

  return num < 0 ? `-${currencySymbol}${formatted}` : `${currencySymbol}${formatted}`;
}

export function convertCurrency(amount: number, rate: number): number {
  return Math.round(amount * rate * 100) / 100;
}
