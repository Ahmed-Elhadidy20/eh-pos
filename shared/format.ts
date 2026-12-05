/** Small helpers shared by the three demo apps. */
const nf = new Intl.NumberFormat('ar-EG');
const nfMoney = new Intl.NumberFormat('ar-EG', { maximumFractionDigits: 2 });

export const num = (n: number) => nf.format(n);
export const egp = (n: number) => nfMoney.format(n) + ' ج.م';

export const dateAr = (iso: string | Date) =>
  new Intl.DateTimeFormat('ar-EG', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(iso));

export const dayKey = (d: Date) => d.toISOString().slice(0, 10);

/** Returns a date `offset` days from today (negative = past), at the given hour. */
export function daysFromNow(offset: number, hour = 9, minute = 0): Date {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  d.setHours(hour, minute, 0, 0);
  return d;
}

/** Deterministic pseudo random so sample data looks the same on every load. */
export function seeded(seed: number) {
  let s = seed;
  return () => ((s = (s * 9301 + 49297) % 233280) / 233280);
}

/** Tiny localStorage wrapper so demos keep user edits between reloads. */
export function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
export const save = (key: string, value: unknown) => {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage may be blocked */ }
};
