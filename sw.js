// Verhoog het nummer bij elke wijziging, anders krijgt de iPhone de nieuwe versie niet.
const CACHE = 'eierdealer-7';

const FILES = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './logic.js',
  './storage.js',
  './eggs.js',
  './vendor/qrcode.js',
  './manifest.webmanifest',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache =>
    cache.addAll(FILES.map(file => new Request(file, { cache: 'reload' })))));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(key => key.startsWith('eierdealer-') && key !== CACHE).map(key => caches.delete(key)))));
});

self.addEventListener('fetch', event => {
  event.respondWith(caches.open(CACHE)
    .then(cache => cache.match(event.request, { ignoreSearch: true }))
    .then(cached => cached ?? fetch(event.request)));
});
