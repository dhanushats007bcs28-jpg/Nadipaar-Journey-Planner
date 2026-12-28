// HH:MM values may extend beyond midnight (24:xx, 25:xx).
export function toMinutes(hhmm) {
  const match = /^(\d{2,}):(\d{2})$/.exec(String(hhmm));
  if (!match) return NaN;
  return Number(match[1]) * 60 + Number(match[2]);
}
export function fromMinutes(total) {
  const value = Math.max(0, Math.trunc(total));
  return `${String(Math.floor(value / 60)).padStart(2, '0')}:${String(value % 60).padStart(2, '0')}`;
}
export function displayTime(hhmm) {
  const mins = toMinutes(hhmm);
  if (!Number.isFinite(mins)) return hhmm;
  if (mins < 1440) return hhmm;
  return `${fromMinutes(mins - 1440)} (next day)`;
}
export function minutesBetween(a, b) { return toMinutes(b) - toMinutes(a); }
