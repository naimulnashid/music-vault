/** "2h 5m" style compact duration: hours and minutes, never days (Onyx text rule). */
export function formatHours(seconds: number): string {
  if (seconds < 60) return `${Math.round(seconds)}s`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

function parts(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return { y: y!, m: m!, d: d!, weekday: new Date(Date.UTC(y!, m! - 1, d!)).getUTCDay() };
}

/** Tooltips: "Thursday, 12 November 2026". */
export function formatDayLong(iso: string): string {
  const { y, m, d, weekday } = parts(iso);
  return `${WEEKDAYS[weekday]}, ${d} ${MONTHS[m - 1]} ${y}`;
}

/** Chart axes: "12 Nov". */
export function formatDayShort(iso: string): string {
  const { m, d } = parts(iso);
  return `${d} ${MONTHS[m - 1]!.slice(0, 3)}`;
}

/** A month key "2026-11": "November 2026" for tooltips, "Nov" for the axis. */
export function formatMonthLong(key: string): string {
  const [y, m] = key.split("-").map(Number);
  return `${MONTHS[m! - 1]} ${y}`;
}
export function formatMonthShort(key: string): string {
  const [, m] = key.split("-").map(Number);
  return MONTHS[m! - 1]!.slice(0, 3);
}

/**
 * Charts get listening time in minutes or hours, never seconds, so Recharts'
 * values stay in one unit (Onyx: values reach charts in one unit).
 * Hours once the largest value passes three hours.
 */
export function timeUnit(maxSeconds: number): { per: number; format: (v: number) => string; tick: (v: number) => string } {
  const per = maxSeconds >= 3 * 3600 ? 3600 : 60;
  const format = (v: number) => formatHours(v * per);
  // Axis ticks stay short ("81m", "1.8h"): Recharts steps are not always round times, and "1h 21m" labels collide.
  const tick = (v: number) => (v === 0 ? "0" : per === 60 ? `${Math.round(v)}m` : `${Number(v.toFixed(1))}h`);
  return { per, format, tick };
}

/** "1 day", "12 days". */
export function days(n: number): string {
  return `${n} ${n === 1 ? "day" : "days"}`;
}
