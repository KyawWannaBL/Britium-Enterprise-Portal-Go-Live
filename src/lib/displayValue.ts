// @ts-nocheck
export function displayValue(val: any, fallback = '—'): string {
  if (val === null || val === undefined || val === '') return fallback;
  if (typeof val === 'number') return val.toLocaleString();
  return String(val);
}
export function displayCurrency(val: any, currency = 'MMK', fallback = '—'): string {
  if (val === null || val === undefined || val === '') return fallback;
  return `${Number(val).toLocaleString()} ${currency}`;
}
export function displayDate(val: any, fallback = '—'): string {
  if (!val) return fallback;
  try { return new Date(val).toLocaleDateString(); } catch { return fallback; }
}
export function displayStatus(val: any, fallback = '—'): string {
  if (!val) return fallback;
  return String(val).replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
}

// safeText: alias used by pages that import it from displayValue
export function safeText(val: any, fallback = '—'): string {
  const s = String(val ?? '').trim();
  return s && s !== 'null' && s !== 'undefined' ? s : fallback;
}
