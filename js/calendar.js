// Calendar calculations use UTC arithmetic on the date text, never local time.
export function weekdayIndex(dateStr) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr));
  if (!m) return NaN;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2])-1, Number(m[3])));
  return (d.getUTCDay() + 6) % 7;
}
export function activeServices(network, dateStr) {
  const i = weekdayIndex(dateStr);
  const active = new Set((network.services || []).filter(s => s.days?.[i] === 1).map(s => s.id));
  for (const ex of network.service_exceptions || []) if (ex.date === dateStr) {
    for (const id of ex.remove || []) active.delete(id);
    for (const id of ex.add || []) active.add(id);
  }
  return active;
}
export function isCancelled(alerts, tripId, dateStr) {
  return (alerts.alerts || []).some(a => a.type === 'cancellation' && (a.trip_ids || []).includes(tripId) && (a.dates || []).includes(dateStr));
}
export function isJettyClosed(alerts, jettyCode, dateStr) {
  return (alerts.alerts || []).some(a => a.type === 'jetty_closed' && a.jetty === jettyCode && dateStr >= a.from && dateStr <= a.to);
}
