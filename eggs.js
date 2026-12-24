// Tekeningen van de eieren: het podium en de dealer op het QR-scherm.

const egg = fill => `<path d="M0-30C14-30 23-6 23 8C23 22 12 30 0 30C-12 30-23 22-23 8C-23-6-14-30 0-30Z" fill="${fill}"/>`;
const EGG = egg('#fffaf2');
const CLOTHES = 'M-22 13C-19 24-10 30 0 30C10 30 19 24 22 13C10 19-10 19-22 13Z';
const SUNGLASSES = '<path d="M-21-7H21V-4H-21ZM-17-5H-3A7 9 0 0 1-17-5ZM3-5H17A7 9 0 0 1 3-5Z" fill="#3e2f22"/>';

const svg = (label, content) =>
  `<svg viewBox="-38 -52 76 83" role="img" aria-label="${label}">${content}</svg>`;

const king = svg('Koning', `${EGG}
  <path d="${CLOTHES}" fill="#a3291c"/>
  <path d="M-22 12C-10 18 10 18 22 12" fill="none" stroke="#fff" stroke-width="5"/>
  <g fill="#3e2f22"><circle cx="-12" cy="15" r="1"/><circle cy="17" r="1"/><circle cx="12" cy="15" r="1"/></g>
  ${SUNGLASSES}
  <path d="M-5 8Q1 11 6 7" fill="none" stroke="#3e2f22" stroke-width="1.5" stroke-linecap="round"/>
  <path d="M-17-18L-21-40L-9-30L0-46L9-30L21-40L17-18Q0-13-17-18Z" fill="#e0a92e"/>
  <g fill="#a3291c"><circle cy="-23" r="2.5"/><circle cx="-10" cy="-22" r="1.7"/><circle cx="10" cy="-22" r="1.7"/></g>
  <g fill="#e0a92e"><circle cx="-21" cy="-41" r="2.5"/><circle cy="-47" r="2.5"/><circle cx="21" cy="-41" r="2.5"/></g>`);

const princess = svg('Prinses', `
  <path d="M0-34C20-34 27-14 27 4C27 16 31 20 27 27C20 30 14 24 14 16V-10H-14V16C-14 24-20 30-27 27C-31 20-27 16-27 4C-27-14-20-34 0-34Z" fill="#b9793f"/>
  ${EGG}
  <path d="M-20-10C-14-14-4-20 0-30C4-20 14-14 20-10C16-25 9-32 0-32C-9-32-16-25-20-10Z" fill="#b9793f"/>
  <path d="${CLOTHES}" fill="#d98f97"/>
  <g fill="#eeb6b3"><circle cx="-14" cy="8" r="3"/><circle cx="14" cy="8" r="3"/></g>
  ${SUNGLASSES}
  <path d="M-4 9Q0 13 4 9" fill="none" stroke="#3e2f22" stroke-width="1.4" stroke-linecap="round"/>
  <path d="M-14-25L-11-34L-5-31L0-41L5-31L11-34L14-25Q0-31-14-25Z" fill="#e0a92e"/>
  <circle cy="-33" r="2.4" fill="#d9607a"/>`);

const knight = svg('Ridder', `
  <path d="M1-33C-2-46-16-48-24-38C-18-39-15-36-13-30Z" fill="#a3291c"/>
  ${EGG}
  <path d="M-24 9C-25-10-15-34 0-34C15-34 25-10 24 9L14 13V-1H-14V13Z" fill="#9aa3a8"/>
  <path d="M-18-13H18L15 0H-15Z" fill="#3e2f22"/>
  <g fill="#fff"><circle cx="-7" cy="-6" r="2.4"/><circle cx="7" cy="-6" r="2.4"/></g>
  <path d="M0-34V-13" stroke="#7b858b" stroke-width="2.5"/>
  <path d="M-4 8H4" stroke="#3e2f22" stroke-width="1.6" stroke-linecap="round"/>
  <path d="M27-22L30-17V16H24V-17Z" fill="#c3cacd"/>
  <path d="M19 16H35V19H19ZM25 19H29V28H25Z" fill="#8a5a34"/>
  <path d="M-29 7H-7V17C-7 25-13 29-18 31C-23 29-29 25-29 17Z" fill="#8a5a34"/>
  <path d="M-18 10V27M-26 16H-10" stroke="#f0cf9f" stroke-width="3"/>`);

export const DEALER = `<svg class="dealer" viewBox="-32 -42 64 63" aria-hidden="true">
  ${EGG}
  ${SUNGLASSES}
  <path d="M-4 5Q2 7 6 3" fill="none" stroke="#3e2f22" stroke-width="1.6" stroke-linecap="round"/>
  <path d="M-31 40C-31 20-27 12-20 7L0 21L20 7C27 12 31 20 31 40Z" fill="#c39a63"/>
  <path d="M-20 7L-26 0L-27 13L-13 32L0 21ZM20 7L26 0L27 13L13 32L0 21Z" fill="#9c7646"/>
  <path d="M-17-14C-18-34-11-40 0-35C11-40 18-34 17-14Z" fill="#5a4030"/>
  <path d="M-17.3-21Q0-15 17.3-21V-13H-17.3Z" fill="#a3291c"/>
  <ellipse cy="-13" rx="29" ry="5" fill="#5a4030"/>
</svg>`;

export const HAND = `<svg class="hand" viewBox="0 0 51 30" aria-hidden="true">
  <g fill="#fffaf2" stroke="#d9c3a5" stroke-width="1.5"><rect x="1" y="1" width="15" height="28" rx="7.5"/><rect x="18" y="1" width="15" height="28" rx="7.5"/><rect x="35" y="1" width="15" height="28" rx="7.5"/></g>
</svg>`;

// Klein ei voor het midden van de QR-code, rond het punt 0,0 en 60 hoog.
export const QR_EGG = egg('#e5c9a5') + SUNGLASSES;

// Op volgorde van plaats.
export const PODIUM_EGGS = [king, princess, knight];
