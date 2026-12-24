/**
 * Which comes first in dates such as 03/04/2026, the day or the month?
 * One date can't say. A whole column often can: no month is higher than 12.
 */
export function order(column) {
  let day = false;
  let month = false;
  for (const date of column) {
    const [first, second] = date.split(/\D/).map(Number);
    if (first > 12) day = true;
    if (second > 12) month = true;
  }
  if (day && month) return 'mixed';
  return day ? 'day first' : month ? 'month first' : 'unknown';
}
