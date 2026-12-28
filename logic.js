// Datums zijn lokale 'JJJJ-MM-DD'-teksten, bedragen hele centen.

const WARN_DAYS = 14;
const EGGS_PER_BOX = 10;
export const MAX_BOXES = 10;

const pad = n => String(n).padStart(2, '0');
const toDate = day => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d);
};

export const toDay = date =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

export function addDays(day, n) {
  const date = toDate(day);
  date.setDate(date.getDate() + n);
  return toDay(date);
}

export const isWorkday = day => ![0, 6].includes(toDate(day).getDay());

export function nextWorkday(day) {
  do day = addDays(day, 1); while (!isWorkday(day));
  return day;
}

export function dayOptions(today) {
  const days = isWorkday(today) ? [today] : [];
  let day = today;
  for (let i = 0; i < 5; i++) days.push(day = nextWorkday(day));
  return days;
}

export function dayLabel(day, today, short = false) {
  if (day === today) return 'Vandaag';
  if (day === addDays(today, 1)) return 'Morgen';
  const style = short ? 'short' : 'long';
  const text = toDate(day).toLocaleDateString('nl-NL', { weekday: style, day: 'numeric', month: style });
  return text[0].toUpperCase() + text.slice(1);
}

export const dateLabel = day =>
  toDate(day).toLocaleDateString('nl-NL', { day: 'numeric', month: 'short', year: 'numeric' });

export const formatEuro = cents =>
  (cents / 100).toLocaleString('nl-NL', { style: 'currency', currency: 'EUR' });

export function parseEuro(text) {
  const match = text.trim().match(/^€?\s*(\d{1,4})(?:[.,](\d{1,2}))?$/);
  if (!match) return null;
  return Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0')) || null;
}

export const formatBoxes = n => `${n} ${n === 1 ? 'doos' : 'dozen'}`;

export function extractUrl(text) {
  const match = text.match(/https:\/\/[^\s<>"']+/i);
  if (!match) return null;
  try {
    return new URL(match[0].replace(/[.,;:!?)]+$/, '')).href;
  } catch {
    return null;
  }
}

export function linkFor(links, amountCents, today) {
  const link = links[amountCents];
  if (!link) return { status: 'missing' };
  const expired = link.validUntil && link.validUntil < today;
  return { ...link, status: expired ? 'expired' : 'ok' };
}

// Bedragen waarvoor een link nodig is: de huidige prijs, daarna onbetaalde bestellingen met een oude prijs.
export function linkAmounts({ orders, priceCents }) {
  const current = Array.from({ length: MAX_BOXES }, (_, i) => (i + 1) * priceCents);
  const unpaid = orders.filter(o => !o.paid).map(o => o.amountCents).sort((a, b) => a - b);
  return [...new Set([...current, ...unpaid])];
}

export function expiringLinks(state, today) {
  const limit = addDays(today, WARN_DAYS);
  return linkAmounts(state).filter(a => {
    const until = state.links[a]?.validUntil;
    return until && until <= limit;
  });
}

export function groupOrders(orders, today) {
  const sorted = [...orders].sort((a, b) =>
    a.day.localeCompare(b.day) || a.createdAt.localeCompare(b.createdAt));
  const open = sorted.filter(o => !o.delivered);
  const group = (title, list) =>
    ({ title, orders: list, boxes: list.reduce((sum, o) => sum + o.boxes, 0) });

  const groups = [group('Te laat', open.filter(o => o.day < today))];
  for (const day of new Set(open.map(o => o.day).filter(d => d >= today))) {
    groups.push(group(dayLabel(day, today), open.filter(o => o.day === day)));
  }
  groups.push(group('Geleverd, nog niet betaald', sorted.filter(o => o.delivered && !o.paid)));

  return {
    groups: groups.filter(g => g.orders.length),
    done: sorted.filter(o => o.delivered && o.paid).reverse(),
  };
}

export const sortPeople = people => [...people].sort((a, b) => a.name.localeCompare(b.name, 'nl'));

// Wat er voor vandaag en morgen klaar moet staan. 'ready' bewaart per dag hoeveel dozen je hebt bevestigd;
// komen er daarna dozen bij, dan is 'extra' weer groter dan nul.
export function toPrepare({ orders, ready }, today) {
  return [today, addDays(today, 1)].map(day => {
    const all = orders.filter(o => o.day === day);
    const open = all.filter(o => !o.delivered);
    const sum = list => list.reduce((total, o) => total + o.boxes, 0);
    const confirmed = ready[day] ?? 0;
    return { day, total: sum(all), boxes: sum(open), count: open.length, confirmed, extra: Math.max(0, sum(all) - confirmed) };
  }).filter(p => p.count);
}

// Voor de groene balk: null als er voor morgen iets klaar moet staan of vandaag nog iets mee moet,
// anders het aantal dozen voor overmorgen.
export function nothingTomorrow(state, today) {
  if (toPrepare(state, today).some(p => p.day !== today || p.extra)) return null;
  const dayAfter = addDays(today, 2);
  const boxes = state.orders.filter(o => o.day === dayAfter && !o.delivered).reduce((sum, o) => sum + o.boxes, 0);
  return { boxes };
}

// Wie de laatste 12 maanden de meeste geleverde eieren had. Een gelijk aantal geeft dezelfde plaats.
export function ranking({ people, orders }, today) {
  const yearAgo = `${today.slice(0, 4) - 1}${today.slice(4)}`;
  const totals = new Map();
  for (const o of orders) {
    if (!o.delivered || o.day <= yearAgo) continue;
    const total = totals.get(o.personId) ?? { eggs: 0, latest: '' };
    total.eggs += o.boxes * EGGS_PER_BOX;
    if (o.createdAt > total.latest) total.latest = o.createdAt;
    totals.set(o.personId, total);
  }
  const list = people.filter(p => totals.has(p.id)).map(p => ({ name: p.name, ...totals.get(p.id) }))
    .sort((a, b) => b.eggs - a.eggs || b.latest.localeCompare(a.latest));
  return list.map(({ name, eggs }) => ({ name, eggs, place: 1 + list.filter(x => x.eggs > eggs).length }));
}

export const findByName = (people, name) =>
  people.find(p => p.name.toLowerCase() === name.trim().toLowerCase());

export const backupDue = ({ orders, lastBackup }, today) =>
  orders.length > 0 && (!lastBackup || addDays(lastBackup, WARN_DAYS) < today);
