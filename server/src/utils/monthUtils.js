const MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;

export function isValidMonthKey(month) {
  return typeof month === 'string' && MONTH_REGEX.test(month);
}

export function getCurrentMonthKey(date = new Date()) {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

/**
 * Returns inclusive UTC start and exclusive UTC end dates for a YYYY-MM key.
 */
export function getMonthDateRange(monthKey) {
  const [year, month] = monthKey.split('-').map(Number);
  const start = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0, 0));
  const end = new Date(Date.UTC(year, month, 1, 0, 0, 0, 0));
  return { start, end };
}

/**
 * Shifts a YYYY-MM key by a given number of months (e.g., -1 for previous month).
 */
export function shiftMonthKey(monthKey, delta) {
  const [year, month] = monthKey.split('-').map(Number);
  const shifted = new Date(Date.UTC(year, month - 1 + delta, 1));
  return getCurrentMonthKey(shifted);
}

export function formatMonthShort(monthKey) {
  const [year, month] = monthKey.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, 1));
  return date.toLocaleString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });
}

export function roundMoney(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}
