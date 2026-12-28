import {
  MAX_BOXES, toDay, isWorkday, nextWorkday, dayOptions, dayLabel, dateLabel, formatEuro, parseEuro, formatBoxes,
  extractUrl, linkFor, linkAmounts, expiringLinks, groupOrders, toPrepare, nothingTomorrow, sortPeople, ranking, findByName, backupDue,
} from './logic.js';
import { load, save, toBackup, parseBackup } from './storage.js';
import { DEALER, HAND, PODIUM_EGGS, QR_EGG } from './eggs.js';
import { qrcode } from './vendor/qrcode.js';

const DAY_ERROR = 'Kies een dag van maandag tot en met vrijdag.';

const UNDO_MS = 5000;
const ASK_FROM_HOUR = 19;
const SWIPE_WIDTH = 104;

const app = document.querySelector('#app');
const toast = document.querySelector('#toast');
let state = load(localStorage);
let view = { name: 'home' };
let renderedDay;
const folds = new Map(); // welke groepen open of dicht zijn, tot de app opnieuw start

const today = () => toDay(new Date());
const esc = text => String(text).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const personName = id => state.people.find(p => p.id === id).name;
const visiblePeople = () => sortPeople(state.people.filter(p => !p.hidden));
const findOrder = id => state.orders.find(o => o.id === id);

function render() {
  const { scrollY } = window;
  renderedDay = today();
  app.innerHTML = { home, question, order: orderForm, qr, settings, people: peoplePage, links, ranking: rankingPage }[view.name]();
  window.scrollTo(0, scrollY);
}

function go(name, props = {}) {
  view = { name, ...props };
  toast.hidden = true;
  render();
  window.scrollTo(0, 0);
}

function commit() {
  save(localStorage, state);
  render();
}

// ---------- Bestellingen ----------

function home() {
  const { groups, done } = groupOrders(state.orders, today());
  const expiring = expiringLinks(state, today());
  const prepare = toPrepare(state, today());
  const nothing = nothingTomorrow(state, today());
  return `
    <header class="bar">
      <h1>Bestellingen</h1>
      <button class="link" data-action="ranking" aria-label="Eierkoningen">
        <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M7 4h10v6a5 5 0 0 1-10 0zM7 6H3.5v1.5A3.5 3.5 0 0 0 7 11M17 6h3.5v1.5A3.5 3.5 0 0 1 17 11M12 15v5M8 20h8"/>
        </svg>
      </button>
      <button class="link" data-action="settings" aria-label="Instellingen">
        <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" aria-hidden="true">
          <circle cx="12" cy="12" r="5.5" stroke-width="2.5"/><circle cx="12" cy="12" r="8.5" stroke-width="3" stroke-dasharray="3.34"/>
        </svg>
      </button>
    </header>
    <main class="with-footer">
      ${prepare.map(prepareCard).join('')}
      ${nothing ? `<div class="ready"><span>✓ Morgen niets klaar te zetten
        ${nothing.boxes ? `<small>Overmorgen: ${formatBoxes(nothing.boxes)}</small>` : ''}</span></div>` : ''}
      ${expiring.length ? `<button class="notice" data-action="links">
        Betaallink verloopt binnenkort of is verlopen: ${expiring.map(formatEuro).join(', ')}</button>` : ''}
      ${backupDue(state, today()) ? `<button class="notice" data-action="backup">
        Tijd voor een back-up. Tik om die nu te maken.</button>` : ''}
      ${groups.map(g => fold(g.title, true, g.orders.length, g.orders.map(orderRow).join(''), formatBoxes(g.boxes))).join('')}
      ${groups.length ? '' : '<p class="empty">Geen open bestellingen.<br>Tik op + Bestelling om te beginnen.</p>'}
      ${done.length ? fold('Afgerond', false, done.length, done.map(orderRow).join('')) : ''}
    </main>
    <footer><button class="primary" data-action="new">+ Bestelling</button></footer>`;
}

function fold(title, openByDefault, count, content, info = '') {
  return `
    <details class="fold" data-title="${title}" ${folds.get(title) ?? openByDefault ? 'open' : ''}>
      <summary><h2 class="${title === 'Te laat' ? 'late' : ''}">${title} (${count})<span>${info}</span></h2></summary>
      ${content}
    </details>`;
}

// ---------- Eieren klaarzetten ----------

function prepareCard({ day, boxes, count, confirmed, extra }) {
  const isToday = day === today();
  if (!extra) {
    return isToday ? '' : `
      <div class="ready"><span>✓ ${formatBoxes(boxes)} ${boxes === 1 ? 'staat' : 'staan'} klaar voor morgen</span>
        <button data-action="not-ready" data-day="${day}">Toch niet</button></div>`;
  }
  return `
    <section class="prepare">
      <h2>${isToday ? 'Vandaag meenemen' : 'Vandaag klaarzetten, voor morgen'}</h2>
      <strong>${formatBoxes(boxes)}</strong>
      <p>${boxes * 10} eieren · ${count} ${count === 1 ? 'bestelling' : 'bestellingen'}</p>
      ${confirmed ? `<p>Er ${extra === 1 ? 'is' : 'zijn'} ${formatBoxes(extra)} bijgekomen</p>` : ''}
      <button data-action="ready" data-day="${day}">De eieren staan klaar</button>
    </section>`;
}

const forTomorrow = () => toPrepare(state, today()).find(p => p.day !== today() && p.extra);

function question() {
  const { day, boxes } = forTomorrow();
  return `
    <main class="qr">
      ${DEALER}
      <div class="sign question">
        ${HAND}${HAND}
        <h1>Heb je de eieren al?</h1>
        <strong>${formatBoxes(boxes)}</strong>
        <p>voor morgen</p>
      </div>
      <button class="primary" data-action="ready" data-day="${day}">Ja, ze staan klaar</button>
      <button data-action="home">Nog niet</button>
    </main>`;
}

// Stelt de vraag bij het openen van de app, maar onderbreekt niet waar je mee bezig was.
function askIfNeeded() {
  if (view.name === 'home' && new Date().getHours() >= ASK_FROM_HOUR && forTomorrow()) go('question');
}

function setReady(day, total) {
  state.ready = Object.fromEntries(Object.entries(state.ready).filter(([d]) => d >= today() && d !== day));
  if (total) state.ready[day] = total;
  save(localStorage, state);
  go('home');
}

function orderRow(o) {
  const showDay = o.delivered || o.day < today();
  return `
    <div class="swipe">
    <button class="remove" data-action="remove" data-id="${esc(o.id)}">Verwijder</button>
    <article>
      <button class="order" data-action="edit" data-id="${esc(o.id)}">
        <span class="egg" role="img" aria-label="${formatBoxes(o.boxes)}">${o.boxes}</span>
        <span class="name">${esc(personName(o.personId))}${showDay ? `<small>${dayLabel(o.day, today(), true)}</small>` : ''}</span>
        <span class="amount">${formatEuro(o.amountCents)}</span>
      </button>
      <div class="actions">
        ${toggle('Betaald', o.paid, 'paid', o.id)}
        ${toggle('Geleverd', o.delivered, 'delivered', o.id)}
        ${o.paid ? '' : `<button data-action="qr" data-id="${esc(o.id)}">QR</button>`}
      </div>
    </article>
    </div>`;
}

const toggle = (label, on, action, id) =>
  `<button class="toggle" data-action="${action}" data-id="${esc(id)}" aria-pressed="${on}">${on ? '✓ ' : ''}${label}</button>`;

function removeOrder(id) {
  const order = findOrder(id);
  state.orders = state.orders.filter(o => o !== order);
  commit();
  toast.querySelector('span').textContent = `Bestelling van ${personName(order.personId)} verwijderd`;
  toast.querySelector('button').onclick = () => {
    toast.hidden = true;
    state.orders.push(order);
    commit();
  };
  toast.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { toast.hidden = true; }, UNDO_MS);
}

// ---------- Eierkoningen ----------

function rankingPage() {
  const list = ranking(state, today());
  return `
    <header class="bar">
      <h1>Eierkoningen</h1>
      <button class="link" data-action="home">Klaar</button>
    </header>
    <main>
      <p class="hint">Geleverde eieren in de laatste 12 maanden</p>
      ${list.length ? `
        <div class="podium">
          ${list.slice(0, 3).map((p, i) => `
            <div class="step step-${i + 1}">
              ${PODIUM_EGGS[i]}
              <div class="block"><strong>${p.place}</strong><span class="who">${esc(p.name)}</span><span>${p.eggs} eieren</span></div>
            </div>`).join('')}
        </div>` : '<p class="empty">Nog geen geleverde bestellingen.</p>'}
      ${list.length > 3 ? `
        <div class="ranks">
          ${list.slice(3).map(p => `<div><span class="place">${p.place}</span><span class="who">${esc(p.name)}</span><span>${p.eggs} eieren</span></div>`).join('')}
        </div>` : ''}
    </main>`;
}

// ---------- Bestelling toevoegen of wijzigen ----------

function newOrder() {
  go('order', {
    query: '', unit: state.priceCents,
    draft: { personId: null, boxes: 1, day: nextWorkday(today()), paid: false },
  });
}

function editOrder(id) {
  const { personId, boxes, day, paid, amountCents } = findOrder(id);
  go('order', { id, query: '', unit: amountCents / boxes, draft: { personId, boxes, day, paid } });
}

const choice = (label, selected, action, value) =>
  `<button data-action="${action}" data-value="${esc(value)}" aria-pressed="${selected}">${esc(label)}</button>`;

function names() {
  const { draft, query } = view;
  const people = visiblePeople();
  const text = query.trim().toLowerCase();
  const shown = people.filter(p => p.name.toLowerCase().includes(text));
  const selected = state.people.find(p => p.id === draft.personId);
  if (selected && !shown.includes(selected)) shown.unshift(selected);
  return shown.map(p => choice(p.name, p === selected, 'person', p.id)).join('')
    + (text && !people.some(p => p.name.toLowerCase() === text)
      ? `<button class="new-name" data-action="add-name">"${esc(query.trim())}" toevoegen</button>` : '');
}

function orderForm() {
  const { id, draft, query, unit } = view;
  const days = dayOptions(today());
  const other = draft.day && !days.includes(draft.day);
  const ready = draft.personId && draft.day;
  return `
    <header class="bar">
      <h1>${id ? 'Bestelling wijzigen' : 'Nieuwe bestelling'}</h1>
      <button class="link" data-action="home">Annuleren</button>
    </header>
    <main class="with-footer">
      <h2>Wie?</h2>
      <input type="text" id="query" value="${esc(query)}" placeholder="Zoek of voeg een naam toe" aria-label="Zoek of voeg een naam toe"
        autocomplete="off" autocorrect="off" autocapitalize="words" spellcheck="false" enterkeyhint="done">
      <div class="names" id="names">${names()}</div>

      <h2>Hoeveel dozen?<span>${formatEuro(unit * draft.boxes)}</span></h2>
      <div class="grid five">
        ${Array.from({ length: MAX_BOXES }, (_, i) => choice(i + 1, draft.boxes === i + 1, 'boxes', i + 1)).join('')}
      </div>

      <h2>Wanneer?</h2>
      <div class="grid three">
        ${days.map(d => choice(dayLabel(d, today(), true), d === draft.day, 'day', d)).join('')}
      </div>
      <label class="field">Andere datum
        <input type="date" id="other-day" value="${other ? draft.day : ''}">
      </label>
      <p class="error" id="day-error" role="alert">${draft.day ? '' : DAY_ERROR}</p>

      <h2>Betaald?</h2>
      <div class="grid two">
        ${choice('Nog niet', !draft.paid, 'set-paid', '')}
        ${choice('Betaald', draft.paid, 'set-paid', '1')}
      </div>
      ${id ? '<button class="danger" data-action="delete">Bestelling verwijderen</button>' : ''}
    </main>
    <footer>
      ${draft.paid ? '' : `<button data-action="save-qr" ${ready ? '' : 'disabled'}>Opslaan en QR tonen</button>`}
      <button class="primary" data-action="save" ${ready ? '' : 'disabled'}>Opslaan</button>
    </footer>`;
}

function setDraft(change) {
  Object.assign(view.draft, change);
  render();
}

// iOS geeft al een datum door zodra de datumkiezer opent. Het veld moet dan blijven staan,
// anders sluit de kiezer meteen. Daarom hier geen render().
function pickOtherDay(value) {
  const { draft } = view;
  draft.day = value && isWorkday(value) ? value : null;
  document.querySelector('#day-error').textContent = draft.day ? '' : DAY_ERROR;
  for (const button of document.querySelectorAll('[data-action=day]')) {
    button.setAttribute('aria-pressed', button.dataset.value === draft.day);
  }
  for (const button of document.querySelectorAll('footer button')) {
    button.disabled = !draft.personId || !draft.day;
  }
}

// Voegt een naam toe, of haalt een verborgen naam terug.
function addPerson(name) {
  let person = findByName(state.people, name);
  if (person) person.hidden = false;
  else state.people.push(person = { id: crypto.randomUUID(), name: name.trim(), hidden: false });
  save(localStorage, state);
  return person;
}

function selectPerson(personId) {
  view.query = '';
  setDraft({ personId });
}

function addName() {
  selectPerson(addPerson(view.query).id);
}

// Enter kiest de enige overgebleven naam, of voegt een onbekende naam toe.
function submitQuery() {
  const text = view.query.trim().toLowerCase();
  if (!text) return;
  const matches = visiblePeople().filter(p => p.name.toLowerCase().includes(text));
  const match = findByName(matches, text) ?? (matches.length === 1 ? matches[0] : null);
  if (match) selectPerson(match.id);
  else if (!matches.length) addName();
}

function saveOrder() {
  const fields = { ...view.draft, amountCents: view.unit * view.draft.boxes };
  let order = findOrder(view.id);
  if (order) Object.assign(order, fields);
  else {
    order = { id: crypto.randomUUID(), ...fields, delivered: false, createdAt: new Date().toISOString() };
    state.orders.push(order);
    folds.delete(dayLabel(order.day, today()));
  }
  save(localStorage, state);
  return order;
}

function deleteOrder() {
  if (!confirm('Deze bestelling verwijderen?')) return;
  state.orders = state.orders.filter(o => o.id !== view.id);
  save(localStorage, state);
  go('home');
}

// ---------- QR ----------

// Eivormige puntjes die elkaar net raken (met kleinere puntjes mislukt scannen soms), met een ei in het midden. Niveau H herstelt tot 30%, het ei bedekt ongeveer 5%.
function qrSvg(url) {
  const code = qrcode(0, 'H');
  code.addData(url);
  code.make();
  const size = code.getModuleCount();
  const middle = (size - 1) / 2;
  const radius = size * 0.13;
  let dots = '';
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      const inCorner = (row < 7 && (col < 7 || col >= size - 7)) || (row >= size - 7 && col < 7);
      const inMiddle = Math.hypot(row - middle, col - middle) < radius;
      if (code.isDark(row, col) && !inCorner && !inMiddle) {
        dots += `M${col + 0.5} ${row}c.45 0 .6.25.6.53a.6.55 0 0 1-1.2 0c0-.28.15-.53.6-.53z`;
      }
    }
  }
  const corner = (x, y) => `<g transform="translate(${x} ${y})">
    <rect x=".5" y=".5" width="6" height="6" rx="1.8" fill="none" stroke="#3e2f22"/>
    <rect x="2" y="2" width="3" height="3" rx="1.1" fill="#3e2f22"/></g>`;
  return `<svg viewBox="0 0 ${size} ${size}" role="img" aria-label="QR-code om te betalen">
    <path d="${dots}" fill="#3e2f22"/>
    ${corner(0, 0)}${corner(size - 7, 0)}${corner(0, size - 7)}
    <g transform="translate(${size / 2} ${size / 2}) scale(${radius * 1.7 / 60})">${QR_EGG}</g>
  </svg>`;
}

function qr() {
  const order = findOrder(view.id);
  const amount = order?.amountCents ?? view.amount;
  const link = linkFor(state.links, amount, today());
  const problem = {
    missing: `Nog geen betaallink voor ${formatEuro(amount)}`,
    expired: `De betaallink voor ${formatEuro(amount)} is verlopen`,
  }[link.status];
  return `
    <main class="qr">
      ${DEALER}
      <div class="sign">
      ${HAND}${HAND}
      <h1>${order ? esc(personName(order.personId)) : 'Test QR'}</h1>
      <p>${order ? `${formatBoxes(order.boxes)} · ` : ''}${formatEuro(amount)}</p>
      ${problem ? `
        <div class="problem">
          <p>${problem}</p>
          <button data-action="links" data-amount="${amount}">${link.status === 'missing' ? 'Link toevoegen' : 'Link bijwerken'}</button>
        </div>` : qrSvg(link.url)}
      </div>
      ${order && !problem && navigator.share ? '<button data-action="share">Deel betaallink</button>' : ''}
      <div class="grid ${order ? 'two' : ''}">
        <button data-action="${order ? 'home' : 'links'}" data-amount="${amount}">Sluiten</button>
        ${order ? '<button class="primary" data-action="qr-paid">Betaald</button>' : ''}
      </div>
    </main>`;
}

async function shareLink() {
  const { personId, boxes, amountCents } = findOrder(view.id);
  const { url } = linkFor(state.links, amountCents, today());
  const text = `Hoi ${personName(personId)}, hier is de betaallink voor ${formatBoxes(boxes)} eieren (${formatEuro(amountCents)}): ${url}`;
  try {
    await navigator.share({ text });
  } catch (error) {
    if (error.name !== 'AbortError') alert('Delen is niet gelukt. Probeer het opnieuw.');
  }
}

// ---------- Instellingen ----------

function settings() {
  const ready = linkAmounts(state).slice(0, MAX_BOXES).filter(a => state.links[a]).length;
  return `
    <header class="bar">
      <h1>Instellingen</h1>
      <button class="link" data-action="home">Klaar</button>
    </header>
    <main>
      <h2>Bestellen</h2>
      <button class="nav" data-action="people">Namen<span>${visiblePeople().length} ›</span></button>

      <h2>Betalen</h2>
      <button class="nav" data-action="links">Betaallinks<span>${ready} van ${MAX_BOXES} ingesteld ›</span></button>
      <label class="field price">Prijs per doos
        <input type="text" id="price" inputmode="decimal" value="${(state.priceCents / 100).toFixed(2).replace('.', ',')}">
      </label>
      <p class="error" id="price-error" role="alert"></p>
      <p class="hint">Bij een nieuwe prijs heb je nieuwe betaallinks nodig. Bestaande bestellingen houden hun oude bedrag.</p>

      <h2>Back-up</h2>
      <p class="hint">${state.lastBackup ? `Laatste back-up: ${dayLabel(state.lastBackup, today()).toLowerCase()}.` : 'Nog geen back-up gemaakt.'}
        Kies na het tikken voor Bewaar in Bestanden. De back-up bevat namen en betaallinks.</p>
      <div class="grid two">
        <button class="primary" data-action="backup">Back-up maken</button>
        <button data-action="restore">Back-up terugzetten</button>
      </div>
      <input type="file" id="restore-file" accept=".json,application/json" hidden>
    </main>`;
}

// ---------- Namen ----------

function peoplePage() {
  const hidden = sortPeople(state.people.filter(p => p.hidden));
  return `
    <header class="bar">
      <h1>Namen</h1>
      <button class="link" data-action="settings">Klaar</button>
    </header>
    <main>
      <form class="row" id="add-person">
        <input type="text" id="new-person" placeholder="Nieuwe naam" aria-label="Nieuwe naam" autocomplete="off" autocorrect="off" autocapitalize="words">
        <button>Toevoegen</button>
      </form>
      ${visiblePeople().map(personRow).join('')}
      ${hidden.length ? `
        ${fold('Verborgen namen', false, hidden.length, hidden.map(personRow).join(''))}` : ''}
    </main>`;
}

const personRow = p => `
  <div class="row">
    <input type="text" data-rename="${esc(p.id)}" value="${esc(p.name)}" aria-label="Naam wijzigen" autocomplete="off" autocorrect="off">
    <button data-action="hide" data-id="${esc(p.id)}">${p.hidden ? 'Tonen' : 'Verbergen'}</button>
  </div>`;

// ---------- Betaallinks ----------

function links() {
  return `
    <header class="bar">
      <h1>Betaallinks</h1>
      <button class="link" data-action="settings">Klaar</button>
    </header>
    <main>
      <p class="hint">Tik op een bedrag en plak de link van je betaalverzoek. Een heel bericht plakken mag ook.</p>
      ${linkAmounts(state).map(linkRow).join('')}
    </main>`;
}

function linkStatus(amount) {
  const { status, validUntil } = linkFor(state.links, amount, today());
  if (status === 'missing') return 'Geen link';
  if (status === 'expired') return 'Verlopen';
  return validUntil ? `Tot ${dateLabel(validUntil)}` : 'Ingesteld';
}

function linkRow(amount, index) {
  const link = state.links[amount];
  return `
    <details class="payment" data-amount="${amount}" ${view.amount === amount ? 'open' : ''}>
      <summary>
        <span>${index < MAX_BOXES ? formatBoxes(index + 1) : 'Oude prijs'}</span>
        <strong>${formatEuro(amount)}</strong>
        <span class="status">${linkStatus(amount)}</span>
      </summary>
      <input type="text" inputmode="url" data-field="url" value="${esc(link?.url ?? '')}" placeholder="Plak hier de link"
        aria-label="Betaallink voor ${formatEuro(amount)}" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false">
      <div class="row">
        <label class="field">Geldig tot
          <input type="date" data-field="validUntil" value="${link?.validUntil ?? ''}" ${link ? '' : 'disabled'}>
        </label>
        <button data-action="test-qr" ${link ? '' : 'disabled'}>Test QR</button>
      </div>
      <p class="error" role="alert"></p>
    </details>`;
}

// Past alleen deze rij aan, zodat een tik op het volgende veld niet verloren gaat.
function setLink(row, text) {
  const { amount } = row.dataset;
  const input = row.querySelector('[data-field=url]');
  const url = extractUrl(text);
  const duplicate = url && Object.keys(state.links).find(a => a !== amount && state.links[a].url === url);
  let error = '';
  if (!text.trim()) delete state.links[amount];
  else if (!url) error = 'Geen geldige link gevonden. Een link begint met https://';
  else if (duplicate) error = `Deze link hoort al bij ${formatEuro(Number(duplicate))}.`;
  else state.links[amount] = { url, validUntil: state.links[amount]?.validUntil ?? null };
  save(localStorage, state);

  const link = state.links[amount];
  input.value = link?.url ?? '';
  row.querySelector('.error').textContent = error;
  const date = row.querySelector('[data-field=validUntil]');
  date.value = link?.validUntil ?? '';
  date.disabled = row.querySelector('button').disabled = !link;
  row.querySelector('.status').textContent = linkStatus(amount);
}

function renamePerson(input) {
  const person = state.people.find(p => p.id === input.dataset.rename);
  const name = input.value.trim();
  const existing = findByName(state.people, name);
  if (name && (!existing || existing === person)) person.name = name;
  else if (name) alert(`De naam "${name}" bestaat al.`);
  input.value = person.name;
  save(localStorage, state);
}

function setPrice(input) {
  const cents = parseEuro(input.value);
  if (cents) {
    state.priceCents = cents;
    commit();
  } else {
    document.querySelector('#price-error').textContent = 'Vul een bedrag in, bijvoorbeeld 2,30.';
  }
}

async function makeBackup() {
  const file = new File([toBackup(state)], `eierdealer-${today()}.json`, { type: 'application/json' });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
    } catch (error) {
      if (error.name !== 'AbortError') alert('De back-up is niet gelukt. Probeer het opnieuw.');
      return;
    }
  } else {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file);
    a.download = file.name;
    a.click();
  }
  state.lastBackup = today();
  commit();
}

async function restoreBackup(input) {
  const backup = parseBackup(await input.files[0].text());
  input.value = '';
  if (!backup) {
    alert('Dit is geen geldige back-up van Eierdealer. Er is niets veranderd.');
  } else if (confirm(`Deze back-up bevat ${backup.people.length} namen en ${backup.orders.length} bestellingen. Alles wat nu in de app staat wordt vervangen. Doorgaan?`)) {
    state = backup;
    commit();
  }
}

// ---------- Tikken en typen ----------

const actions = {
  home: () => go('home'),
  settings: () => go('settings'),
  people: () => go('people'),
  share: shareLink,
  links: ({ amount }) => go('links', { amount: Number(amount) }),
  ranking: () => go('ranking'),
  ready: ({ day }) => setReady(day, toPrepare(state, today()).find(p => p.day === day)?.total),
  'not-ready': ({ day }) => setReady(day, 0),
  new: newOrder,
  remove: ({ id }) => removeOrder(id),
  edit: ({ id }) => editOrder(id),
  paid: ({ id }) => { const o = findOrder(id); o.paid = !o.paid; commit(); },
  delivered: ({ id }) => { const o = findOrder(id); o.delivered = !o.delivered; commit(); },
  qr: ({ id }) => go('qr', { id }),
  'qr-paid': () => { findOrder(view.id).paid = true; save(localStorage, state); go('home'); },
  'test-qr': (_, button) => go('qr', { amount: Number(button.closest('.payment').dataset.amount) }),
  person: ({ value }) => selectPerson(value),
  'add-name': addName,
  boxes: ({ value }) => setDraft({ boxes: Number(value) }),
  day: ({ value }) => setDraft({ day: value }),
  'set-paid': ({ value }) => setDraft({ paid: Boolean(value) }),
  save: () => { saveOrder(); go('home'); },
  'save-qr': () => go('qr', { id: saveOrder().id }),
  delete: deleteOrder,
  hide: ({ id }) => { const p = state.people.find(x => x.id === id); p.hidden = !p.hidden; commit(); },
  backup: makeBackup,
  restore: () => document.querySelector('#restore-file').click(),
};

// ---------- Vegen om te verwijderen ----------

let drag = null; // de veeg die nu bezig is
let swiped = false; // na een veeg volgt soms nog een tik op de knop onder de vinger

const openRow = () => document.querySelector('.swipe.open');

function setOpen(row, open) {
  row.classList.toggle('open', open);
  row.querySelector('article').style.transform = open ? `translateX(${-SWIPE_WIDTH}px)` : '';
}

app.addEventListener('pointerdown', event => {
  swiped = false;
  const row = event.target.closest('.swipe');
  const open = openRow();
  if (open && open !== row) setOpen(open, false);
  if (!row || !event.isPrimary || event.target.closest('.remove')) return;
  drag = { row, x: event.clientX, y: event.clientY, start: row === open ? -SWIPE_WIDTH : 0, active: false };
});

app.addEventListener('pointermove', event => {
  if (!drag || !event.isPrimary) return;
  const dx = event.clientX - drag.x;
  if (!drag.active) {
    if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(event.clientY - drag.y)) return;
    drag.active = swiped = true;
    drag.row.classList.add('dragging');
    drag.row.setPointerCapture(event.pointerId);
  }
  drag.offset = Math.max(-SWIPE_WIDTH, Math.min(0, drag.start + dx));
  drag.row.querySelector('article').style.transform = `translateX(${drag.offset}px)`;
});

function endDrag() {
  if (drag?.active) {
    drag.row.classList.remove('dragging');
    setOpen(drag.row, drag.offset < -SWIPE_WIDTH / 2);
  }
  drag = null;
}
app.addEventListener('pointerup', endDrag);
app.addEventListener('pointercancel', endDrag);

app.addEventListener('click', event => {
  const open = openRow();
  const closing = open && open.contains(event.target) && !event.target.closest('.remove');
  if (closing && !swiped) setOpen(open, false);
  if (closing || swiped) event.stopImmediatePropagation();
  swiped = false;
});

app.addEventListener('click', event => {
  const button = event.target.closest('[data-action]');
  if (button) actions[button.dataset.action](button.dataset, button);
});

app.addEventListener('input', event => {
  if (event.target.id !== 'query') return;
  view.query = event.target.value;
  document.querySelector('#names').innerHTML = names();
});

app.addEventListener('keydown', event => {
  if (event.target.id === 'query' && event.key === 'Enter') submitQuery();
});

app.addEventListener('change', ({ target }) => {
  if (target.id === 'other-day') pickOtherDay(target.value);
  if (target.id === 'price') setPrice(target);
  if (target.id === 'restore-file' && target.files.length) restoreBackup(target);
  if (target.dataset.rename) renamePerson(target);
  if (target.dataset.field === 'url') setLink(target.closest('.payment'), target.value);
  if (target.dataset.field === 'validUntil') {
    const row = target.closest('.payment');
    state.links[row.dataset.amount].validUntil = target.value || null;
    save(localStorage, state);
    row.querySelector('.status').textContent = linkStatus(row.dataset.amount);
  }
});

// Een tekstveld plakt regels aan elkaar, dus lees het geplakte bericht zelf uit.
app.addEventListener('paste', event => {
  if (event.target.dataset.field !== 'url') return;
  event.preventDefault();
  setLink(event.target.closest('.payment'), event.clipboardData.getData('text'));
});

app.addEventListener('submit', event => {
  event.preventDefault();
  const name = document.querySelector('#new-person').value;
  if (!name.trim()) return;
  addPerson(name);
  render();
});

app.addEventListener('toggle', event => {
  if (event.target.className === 'fold') folds.set(event.target.dataset.title, event.target.open);
}, true);

document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  if (renderedDay !== today()) view.name === 'question' ? go('home') : render();
  askIfNeeded();
});

render();
askIfNeeded();
navigator.storage?.persist?.();
navigator.serviceWorker?.register('./sw.js');
