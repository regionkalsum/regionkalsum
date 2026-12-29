/* sw.js — menyimpan berkas tampilan supaya aplikasi tetap terbuka tanpa sinyal. Data dari server tidak pernah disimpan di sini.
   Setiap mengubah berkas tampilan, naikkan VERSI supaya HP karyawan mengambil yang baru. */
var VERSI = 'absensi-1.0.0';
var BERKAS = ['./', 'index.html', 'manifest.json', 'huruf.css', 'app.css', 'config.js', 'ikon.js', 'inti.js', 'alat.js', 'hp.js', 'meja.js', 'kelola.js', 'excel.js', 'app.js', 'ikon-192.png'];
self.addEventListener('install', function (e) { e.waitUntil(caches.open(VERSI).then(function (c) { return c.addAll(BERKAS.map(function (b) { return new Request(b, { cache: 'reload' }); })); }).then(function () { return self.skipWaiting(); })); });
self.addEventListener('activate', function (e) { e.waitUntil(caches.keys().then(function (k) { return Promise.all(k.filter(function (n) { return n !== VERSI && n.indexOf('absensi-') === 0; }).map(function (n) { return caches.delete(n); })); }).then(function () { return self.clients.claim(); })); });
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  // tampilkan dari simpanan dulu (cepat), lalu perbarui diam-diam
  e.respondWith(caches.open(VERSI).then(function (c) { return c.match(e.request, { ignoreSearch: true }).then(function (ada) { var baru = fetch(e.request).then(function (r) { if (r.ok) c.put(e.request, r.clone()); return r; }); if (ada) { baru.catch(function () {}); return ada; } return baru; }); }));
});
