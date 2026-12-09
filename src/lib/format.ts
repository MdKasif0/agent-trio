const moneyFormatters = new Map<string, Intl.NumberFormat>();
const integerFormatter = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

/** Format an integer or decimal amount using Indian digit grouping and currency symbol, with safe fallback. */
export function formatMoney(amount: number, currency = "INR"): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  let formatter = moneyFormatters.get(currency);
  if (!formatter) {
    try {
      formatter = new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency,
        maximumFractionDigits: 0,
      });
      moneyFormatters.set(currency, formatter);
    } catch {
      return `${currency} ${integerFormatter.format(Math.round(safe))}`;
    }
  }
  return formatter.format(safe);
}

/** Format a whole count using Indian digit grouping (e.g. 1,25,000). */
export function formatCount(value: number): string {
  return integerFormatter.format(Number.isFinite(value) ? value : 0);
}

/** Format a percentage to at most one decimal place without trailing `.0`. */
export function formatPercent(percent: number): string {
  if (!Number.isFinite(percent)) return "0%";
  const rounded = Math.round(percent * 10) / 10;
  return Number.isInteger(rounded) ? `${rounded}%` : `${rounded.toFixed(1)}%`;
}

/** Zero-pad a non-negative integer to 2 digits. */
export function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

/** Format a Date in local time as YYYY-MM-DD. */
export function formatLocalDate(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

/** Return a local YYYY-MM-DD date offset by `days` from today. */
export function localDateOffset(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return formatLocalDate(date);
}
