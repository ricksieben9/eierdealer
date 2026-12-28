const KEY = 'eierdealer';

export const emptyState = () =>
  ({ version: 1, priceCents: 230, lastBackup: null, people: [], orders: [], links: {}, ready: {} });

export function load(storage) {
  const raw = storage.getItem(KEY);
  return { ...emptyState(), ...(raw && JSON.parse(raw)) };
}

export const save = (storage, state) => storage.setItem(KEY, JSON.stringify(state));

export const toBackup = state => JSON.stringify(state, null, 2);

const isText = v => typeof v === 'string' && v !== '';
const isDay = v => /^\d{4}-\d{2}-\d{2}$/.test(v);
const isCents = v => Number.isInteger(v) && v > 0;
const isBool = v => typeof v === 'boolean';

function isValid(s) {
  if (s?.version !== 1 || !isCents(s.priceCents)) return false;
  if (s.lastBackup !== null && !isDay(s.lastBackup)) return false;
  if (!Array.isArray(s.people) || !Array.isArray(s.orders)) return false;
  if (!s.links || typeof s.links !== 'object') return false;
  if (s.ready !== undefined && !Object.entries(s.ready ?? { x: 0 }).every(([day, n]) => isDay(day) && isCents(n))) return false;
  const ids = new Set(s.people.map(p => p?.id));
  return s.people.every(p => isText(p?.id) && isText(p.name) && isBool(p.hidden))
    && s.orders.every(o => isText(o?.id) && ids.has(o.personId) && isCents(o.boxes)
      && isCents(o.amountCents) && isDay(o.day) && isBool(o.paid) && isBool(o.delivered)
      && isText(o.createdAt))
    && Object.entries(s.links).every(([amount, l]) => isCents(Number(amount))
      && isText(l?.url) && l.url.startsWith('https://')
      && (l.validUntil === null || isDay(l.validUntil)));
}

// Geeft de inhoud terug, of null als het geen geldige back-up is.
export function parseBackup(text) {
  try {
    const state = JSON.parse(text);
    return isValid(state) ? { ...emptyState(), ...state } : null;
  } catch {
    return null;
  }
}
