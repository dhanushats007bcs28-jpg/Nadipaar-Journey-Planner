export function readQuery(search) {
  const params = new URLSearchParams(String(search || '').replace(/^\?/, ''));
  const keys = ['from', 'to', 'date', 'time'];
  if (!keys.some(k => params.has(k))) return null;
  return Object.fromEntries(keys.map(k => [k, params.get(k) || '']));
}
export function toSearch(query) {
  return '?' + ['from', 'to', 'date', 'time']
    .map(key => `${key}=${encodeURIComponent(query?.[key] || '').replace(/%3A/gi, ':')}`)
    .join('&');
}
