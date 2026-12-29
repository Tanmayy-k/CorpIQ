/**
 * Formats an INR integer into concise Indian currency units:
 * - >= 1,00,00,000 (1 Crore)  -> "₹1.42 Cr"
 * - >= 1,00,000 (1 Lakh)      -> "₹49.00 L" (or "₹6 L" when whole? Keep 2 decimals for Cr, clean decimals for L)
 * - < 1,00,000                -> Indian locale grouped rupees (e.g., "₹75,000")
 */
export function formatIndianCurrency(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || !Number.isFinite(amount)) {
    return 'Not available';
  }

  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';

  if (abs >= 10_000_000) {
    const crores = abs / 10_000_000;
    return `${sign}₹${trimTrailingZeros(crores.toFixed(2))} Cr`;
  }

  if (abs >= 100_000) {
    const lakhs = abs / 100_000;
    return `${sign}₹${trimTrailingZeros(lakhs.toFixed(2))} L`;
  }

  return `${sign}₹${Math.round(abs).toLocaleString('en-IN')}`;
}

/**
 * Formats full INR value with Indian digit grouping (e.g., "₹1,42,00,000")
 * for tooltips or detail views.
 */
export function formatIndianCurrencyFull(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || !Number.isFinite(amount)) {
    return 'Not available';
  }
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

function trimTrailingZeros(value: string): string {
  return value.replace(/\.00$/, '').replace(/(\.\d)0$/, '$1');
}

const DATE_FORMATTER = new Intl.DateTimeFormat('en-IN', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
});

/**
 * Formats an ISO date string (YYYY-MM-DD) into "22 Jul 2023".
 */
export function formatIncorporationDate(isoDate: string | null | undefined): string {
  if (!isoDate) return 'Not available';
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return isoDate;
  const [, y, m, d] = match;
  const date = new Date(Number(y), Number(m) - 1, Number(d));
  if (Number.isNaN(date.getTime())) return isoDate;
  return DATE_FORMATTER.format(date);
}
