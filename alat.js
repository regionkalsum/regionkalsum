/* alat.js — kamera, GPS, peta, dan gambar pemandangan. */

/* ---------- kamera langsung (tidak ada pilihan galeri) ---------- */
var Kamera = {
  aliran: null,
  mulai: function (video, depan) {
    var self = this; this.henti();
    if (SIMULASI) return SIMULASI.kamera(video, depan);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return Promise.reject(new GalatApi('KAMERA', 'Browser ini tidak mendukung kamera. Buka lewat Chrome atau Safari.'));
    return navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: depan ? 'user' : { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 960 } } }).then(function (a) { if (!video.isConnected) return a.getTracks().forEach(function (t) { t.stop(); }); self.aliran = a; video.srcObject = a; video.classList.toggle('cermin', !!depan); return video.play(); }, function (x) { throw new GalatApi('KAMERA', x.name === 'NotAllowedError' ? 'izin' : x.name === 'NotFoundError' ? 'Kamera tidak ditemukan di perangkat ini.' : 'Kamera sedang dipakai aplikasi lain. Tutup dulu, lalu coba lagi.'); });
  },
  henti: function () { if (this.aliran) this.aliran.getTracks().forEach(function (t) { t.stop(); }); this.aliran = null; },
  /** Ambil gambar, beri cap waktu, lalu kecilkan sampai sekitar 100 KB. */
  jepret: function (video, cap) { return SIMULASI ? SIMULASI.jepret(cap) : kompres(video, video.videoWidth, video.videoHeight, cap); }
};
function kompres(sumber, w, h, cap) {
  if (!w) return ''; var k = Math.min(1, 800 / Math.max(w, h)), c = document.createElement('canvas'), g = c.getContext('2d'); c.width = w * k; c.height = h * k; g.drawImage(sumber, 0, 0, c.width, c.height);
  if (cap) { g.fillStyle = '#0B1713b0'; g.fillRect(0, c.height - 44, c.width, 44); g.fillStyle = '#fff'; g.font = '600 15px Barlow,sans-serif'; g.fillText(cap[0], 12, c.height - 25, c.width - 24); g.font = '500 13px Barlow,sans-serif'; g.fillText(cap[1], 12, c.height - 8, c.width - 24); }
  var q = 0.75, s = c.toDataURL('image/jpeg', q); while (s.length > 140000 && q > 0.35) { q -= 0.1; s = c.toDataURL('image/jpeg', q); } return s;
}
/** Dialog foto untuk odometer, struk, dan bukti. galeri:true hanya untuk bukti koreksi. */
function fotoDialog(judul, galeri) {
  return new Promise(function (ok) {
    var hasil = ''; dialog({ judul: judul, isi: '<div class="kam"><video playsinline muted></video><div class="panduan" hidden></div></div><button type="button" class="besar">' + ikon('kamera', 'b') + 'Ambil foto</button>' + (galeri ? '<label class="btn">' + ikon('unggah', 'k') + 'Pilih dari galeri<input type="file" accept="image/*" hidden></label>' : ''),
      siap: function (d, tutup) {
        var v = $('video', d), b = $('.besar', d); b.disabled = true; Kamera.mulai(v, false).then(function () { b.disabled = false; }, function (x) { v.hidden = true; var p = $('.panduan', d); p.hidden = false; p.innerHTML = panduanIzin(x.message); });
        b.onclick = function () { hasil = Kamera.jepret(v, [App.saya.nama + ' · ' + judul, tglF(lokal(Jam.kini(), 'WIB')) + ' ' + jamF(Jam.kini(), 'WIB') + ' WIB']); if (hasil) tutup(); };
        if (galeri) $('input', d).onchange = function () { var f = this.files[0]; if (!f) return; var i = new Image(); i.onload = function () { hasil = kompres(i, i.naturalWidth, i.naturalHeight); URL.revokeObjectURL(i.src); tutup(); }; i.onerror = function () { toast('Gambar ini tidak bisa dibaca.', true); }; i.src = URL.createObjectURL(f); };
      }, selesai: function () { Kamera.henti(); ok(hasil); } });
  });
}
function panduanIzin(pesan, lokasi) {
  if (pesan !== 'izin') return '<h2>' + e(pesan) + '</h2>'; var ios = /iPhone|iPad/.test(navigator.userAgent), l = lokasi ? 'Lokasi' : 'Kamera';
  return '<h2>' + l + ' belum diizinkan</h2><ol>' + (ios ? ['Ketuk tombol <b>aA</b> atau ikon di sebelah alamat web.', 'Pilih <b>Setelan Situs Web</b>.', 'Ubah <b>' + l + '</b> menjadi <b>Izinkan</b>.', lokasi ? 'Pastikan Setelan iPhone, Privasi, Layanan Lokasi menyala untuk Safari.' : 'Muat ulang halaman ini.'] : ['Ketuk ikon di sebelah kiri alamat web.', 'Buka <b>Izin</b> atau <b>Setelan situs</b>.', 'Ubah <b>' + l + '</b> menjadi <b>Izinkan</b>.', lokasi ? 'Nyalakan GPS di HP, lalu coba lagi.' : 'Kembali ke sini dan coba lagi.']).map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ol>';
}

/* ---------- GPS: terus membaik selama layar terbuka ---------- */
var Gps = {
  id: null, pos: null, galat: '',
  mulai: function (cb) {
    var self = this; this.henti(); this.pos = null; this.galat = ''; if (SIMULASI) return SIMULASI.gps(this, cb);
    if (!navigator.geolocation) { this.galat = 'HP ini tidak punya GPS.'; return cb(); }
    this.id = navigator.geolocation.watchPosition(function (p) { var b = { lat: p.coords.latitude, lng: p.coords.longitude, akurasi: Math.round(p.coords.accuracy), t: Date.now() }; if (!self.pos || b.akurasi <= self.pos.akurasi || b.t - self.pos.t > 12000) self.pos = b; self.galat = ''; cb(); }, function (x) { if (self.pos && x.code !== 1) return; self.galat = x.code === 1 ? 'izin' : 'Lokasi belum terbaca. Nyalakan GPS dan pindah ke tempat terbuka.'; cb(); }, { enableHighAccuracy: true, timeout: 25000, maximumAge: 0 });
  },
  henti: function () { if (this.id !== null && navigator.geolocation) navigator.geolocation.clearWatch(this.id); this.id = null; }
};
/** Perkiraan status di HP. Keputusan resmi tetap dihitung server dengan aturan yang sama. */
function nilaiPosisi(p, titik) {
  var h = null; titik.forEach(function (t) { if (t.lat === null || t.lat === undefined) return; var j = jarak(p, t); if (!h || j - t.radius < h.jarak - h.titik.radius) h = { titik: t, jarak: j }; });
  if (!h) return { s: 'PERLU_REVIEW', ket: 'Lokasi tugas ini belum punya titik peta, jadi atasan akan mereview.' }; h.radius = h.titik.radius;
  if (h.jarak <= h.radius) { h.s = p.akurasi > 50 ? 'PERLU_REVIEW' : 'TERVERIFIKASI'; h.ket = p.akurasi > 50 ? 'GPS kurang akurat. Coba geser ke area terbuka, atau kirim saja dan atasan akan mereview.' : ''; }
  else if (h.jarak - p.akurasi <= h.radius) { h.s = 'PERLU_REVIEW'; h.ket = 'GPS kurang akurat di sini. Ini tidak dihitung sebagai pelanggaran radius.'; } else { h.s = 'LUAR_RADIUS'; h.ket = 'Kamu tetap bisa absen. Tulis alasannya, lalu atasan akan mereview.'; } return h;
}
/** Peta mini tanpa internet: lingkaran radius, posisi, dan ketidakpastian GPS. */
function radar(p, n, tinggi) {
  var W = 358, H = tinggi || 120, cx = W / 2, cy = H / 2, t = n && n.titik, x = cx, y = cy, sk = 1, r = 34, a = 12;
  if (t && p) { var j = n.jarak, dx = (p.lng - t.lng) * Math.cos(t.lat * Math.PI / 180), dy = t.lat - p.lat, d = Math.hypot(dx, dy) || 1; sk = Math.min((H / 2 - 14) / Math.max(n.radius, 1), 150 / Math.max(j * Math.abs(dx / d), 1), (H / 2 - 12) / Math.max(j * Math.abs(dy / d), 1)); r = Math.max(6, n.radius * sk); a = Math.min(90, Math.max(8, p.akurasi * sk)); x = cx + dx / d * j * sk; y = Math.max(14, Math.min(H - 14, cy + dy / d * j * sk)); }
  return '<svg class="radar" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Posisi terhadap radius lokasi"><g stroke="#fff" fill="none"><path stroke-width="13" d="M-10 ' + (H * .84) + 'L370 ' + (H * .26) + '"/><path stroke-width="8" d="M92 -10l36 ' + (H + 30) + 'M262 -10l24 ' + (H + 30) + '"/></g>' + (t ? '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="#00573F" fill-opacity=".16" stroke="#00573F" stroke-width="2" stroke-dasharray="5 4"/><path d="M' + cx + ' ' + (cy - 9) + 'l6 9-6 9-6-9z" fill="#00573F"/>' : '') + (p ? '<line x1="' + cx + '" y1="' + cy + '" x2="' + x + '" y2="' + y + '" stroke="#1F5FBF" stroke-width="2" stroke-dasharray="3 4"/><circle cx="' + x + '" cy="' + y + '" r="' + a + '" fill="#1F5FBF" fill-opacity=".18"/><circle cx="' + x + '" cy="' + y + '" r="7" fill="#1F5FBF" stroke="#fff" stroke-width="2.5"/>' : '') + '</svg>';
}

/* ---------- peta sungguhan (Leaflet + OpenStreetMap), dimuat hanya bila dibuka ---------- */
function siapPeta() { if (!$('#css-peta')) { var l = document.createElement('link'); l.id = 'css-peta'; l.rel = 'stylesheet'; l.href = 'leaflet.css'; document.head.appendChild(l); } return muatSkrip('leaflet.js'); }
function buatPeta(el, tengah, zoom) { var m = L.map(el, { attributionControl: true }).setView(tengah, zoom); if (SIMULASI) el.style.background = '#DCE6E0'; L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(m); setTimeout(function () { m.invalidateSize(); }, 250); return m; }
/** Membaca koordinat dari teks biasa atau tautan panjang Google Maps. */
function bacaKoordinat(t) { var m = /!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/.exec(t) || /(-?\d{1,2}\.\d+)[,\s]+(-?\d{1,3}\.\d+)/.exec(t); return m && Math.abs(m[1]) <= 90 && Math.abs(m[2]) <= 180 ? { lat: +m[1], lng: +m[2] } : null; }
/**
 * Pencarian tempat lewat Nominatim (OpenStreetMap), gratis dan tanpa kunci.
 * Aturan pakainya: maksimal 1 permintaan per detik, hasil disimpan, dan TIDAK boleh mencari otomatis tiap huruf.
 * Karena itu pencarian hanya jalan saat tombol Cari atau Enter ditekan. Jangan diganti menjadi autocomplete.
 */
var Tempat = {
  akhir: 0,
  cari: function (q, dekat) {
    var self = this, kunci = q.toLowerCase().replace(/\s+/g, ' ') + '|' + (dekat || ''), l = baca('tempat') || [], ada = l.filter(function (x) { return x.k === kunci && Date.now() - x.t < 30 * 86400000; })[0]; if (ada) return Promise.resolve(ada.h);
    if (SIMULASI) return SIMULASI.tempat(q);
    if (navigator.onLine === false) return Promise.reject(new GalatApi('JARINGAN', 'Tidak ada sinyal internet. Pencarian butuh internet.'));
    var tunggu = Math.max(0, this.akhir + 1100 - Date.now()); this.akhir = Date.now() + tunggu;
    return jeda(tunggu).then(function () {
      var c = new AbortController(), b = setTimeout(function () { c.abort(); }, 12000);
      return fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=id&limit=8&accept-language=id&q=' + encodeURIComponent(q) + (dekat ? '&viewbox=' + dekat : ''), { signal: c.signal }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).finally(function () { clearTimeout(b); });
    }).then(function (d) {
      var h = d.map(function (x) { var p = String(x.display_name || '').split(', '), n = x.name || p[0], bb = (x.boundingbox || []).map(Number); return { nama: n, ket: p.filter(function (y, i) { return !(i === 0 && y === n) && y !== 'Indonesia' && !/^\d{5}$/.test(y); }).join(', '), lat: +x.lat, lng: +x.lon, kotak: bb.length === 4 ? bb : null }; });
      if (h.length) tulis('tempat', [{ k: kunci, t: Date.now(), h: h }].concat((baca('tempat') || []).filter(function (x) { return x.k !== kunci; })).slice(0, 40)); return h;
    }, function () { throw new GalatApi('JARINGAN', 'Pencarian sedang tidak bisa dihubungi. Coba lagi sebentar, atau ketuk langsung di peta.'); });
  },
  /** Lokasi yang sudah ada di master data, dicari di HP sendiri tanpa internet. */
  terdaftar: function (q) { var k = q.toLowerCase().split(/\s+/), l = (App.awal.master || []); if (!l.length && App.mode === 'meja') l = (Data.intip('admin.data', argPt()) || {}).master || []; return l.filter(function (m) { var t = (m.nama + ' ' + (m.ket || '')).toLowerCase(); return m.jenis === 'LOKASI' && m.lat !== null && k.every(function (x) { return t.indexOf(x) >= 0; }); }).slice(0, 4).map(function (m) { return { nama: m.nama, ket: 'Lokasi terdaftar' + (m.ket ? ', ' + m.ket : ''), lat: m.lat, lng: m.lng, daftar: true }; }); }
};
function pilihDiPeta(awal, radius) {
  return new Promise(function (ok) {
    var nama = '', asalNama = null, pos = awal && awal.lat !== null && awal.lat !== undefined && awal.lat !== '' ? { lat: +awal.lat, lng: +awal.lng } : null, hasil = null;
    dialog({ judul: 'Tandai lokasi', lebar: true, isi: '<div class="caritempat"><div class="baris"><input name="tempat" type="text" enterkeyhint="search" autocomplete="off" aria-label="Cari nama tempat atau alamat" placeholder="Cari nama tempat atau alamat"><button type="button" class="btn utama" data-cari>' + ikon('cari', 'k') + 'Cari</button></div><div class="hasilcari" role="status" hidden></div></div><p class="redup">Pilih dari hasil pencarian, atau ketuk peta tepat di lokasinya.</p><div class="petabesar"></div><div class="baris"><input name="koor" aria-label="Koordinat" placeholder="Koordinat, contoh: -6.2088, 106.8456" value="' + (pos ? pos.lat + ', ' + pos.lng : '') + '"><button type="button" class="btn ikon" data-ini aria-label="Pakai posisi saya">' + ikon('sasaran') + '</button></div>', tombol: [{ teks: 'Batal' }, { teks: 'Pakai titik ini', kelas: 'utama', klik: function (f, tutup) { if (!pos) return toast('Tandai lokasinya dulu.', true); hasil = Object.assign({ nama: nama && jarak(pos, asalNama) < 500 ? nama : '' }, pos); tutup(); } }],
      siap: function (d) {
        var i = $('[name=koor]', d), peta, tanda, ling, set = function (p, pindah) { pos = { lat: +(+p.lat).toFixed(6), lng: +(+p.lng).toFixed(6) }; i.value = pos.lat + ', ' + pos.lng; if (!peta) return; if (tanda) { tanda.setLatLng(pos); ling.setLatLng(pos); } else { tanda = L.circleMarker(pos, { radius: 8, color: '#fff', weight: 3, fillColor: '#1F5FBF', fillOpacity: 1 }).addTo(peta); ling = L.circle(pos, { radius: radius || 50, color: '#00573F' }).addTo(peta); } if (pindah) peta.setView(pos, 17); };
        siapPeta().then(function () { peta = buatPeta($('.petabesar', d), pos || [-6.6, 108.5], pos ? 17 : 6); if (pos) set(pos); peta.on('click', function (ev) { set(ev.latlng); }); }).catch(function (x) { toast(x.message, true); });
        var kolom = $('[name=tempat]', d), kotak = $('.hasilcari', d), tombol = $('[data-cari]', d), urut = 0;
        var pilih = function (h) {
          kotak.hidden = true; kolom.value = h.nama; if (peta) peta.invalidateSize({ animate: false }); var b = h.kotak, luas = b && jarak({ lat: b[0], lng: b[2] }, { lat: b[1], lng: b[3] }) > 1500; nama = h.nama; asalNama = { lat: h.lat, lng: h.lng };
          if (luas && peta) { peta.fitBounds([[b[0], b[2]], [b[1], b[3]]], { maxZoom: 16 }); nama = ''; return toast('Areanya luas. Ketuk titik tepatnya di peta.'); }
          set(h, true); toast(h.daftar ? 'Titik ditandai.' : 'Titik ditandai. Kalau kurang pas, ketuk posisi yang benar di peta.');
        };
        var tampil = function (l, pesan) {
          var gm = '<a target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(kolom.value.trim()) + '">Cari di Google Maps</a>, lalu salin koordinatnya ke sini.';
          kotak.hidden = false; kotak.innerHTML = l.map(function (h, n) { return '<button type="button" data-n="' + n + '">' + ikon(h.daftar ? 'bendera' : 'lokasi') + '<span class="isi"><b>' + e(h.nama) + '</b><small>' + e(h.ket) + '</small></span></button>'; }).join('') + (pesan ? '<p>' + pesan + '</p>' : '<p class="kecil">Hasil dari © OpenStreetMap. Tidak ada yang cocok? ' + gm + '</p>').replace('{gm}', gm);
          if (peta) peta.invalidateSize({ animate: false }); $$('button', kotak).forEach(function (b) { b.onclick = function () { pilih(l[+b.dataset.n]); }; });
        };
        var cari = function () {
          var q = kolom.value.trim(), k = bacaKoordinat(q), no = ++urut; if (k) { kotak.hidden = true; return set(k, true); } if (q.length < 3) return toast('Tulis minimal 3 huruf.', true);
          var ku = Tempat.terdaftar(q), c = peta && peta.getZoom() >= 9 && peta.getCenter(), bl = function (x) { return Math.round(x * 2) / 2; }; tampil(ku, 'Mencari…'); tombol.disabled = true;
          Tempat.cari(q, c ? [bl(c.lng) - 1, bl(c.lat) + 1, bl(c.lng) + 1, bl(c.lat) - 1].join(',') : '').then(function (h) { if (no !== urut || !d.open) return; h = ku.concat(h.filter(function (x) { return !ku.some(function (y) { return y.nama === x.nama && jarak(x, y) < 300; }); })); tampil(h, h.length ? '' : '<b>Tempat tidak ditemukan.</b> Coba nama jalan, gedung terdekat, atau tambahkan nama kota. Bisa juga {gm}'); }, function (x) { if (no === urut && d.open) tampil(ku, e(x.message)); }).then(function () { if (no === urut) tombol.disabled = false; });
        };
        tombol.onclick = cari; kolom.onkeydown = function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); if (!tombol.disabled) cari(); } };
        kolom.oninput = function () { urut++; tombol.disabled = false; var q = kolom.value.trim(), ku = q.length > 1 ? Tempat.terdaftar(q) : []; if (ku.length) tampil(ku, 'Tekan Cari untuk mencari tempat lain.'); else kotak.hidden = true; };
        i.onchange = function () { var m = bacaKoordinat(i.value); if (m) set(m, true); else if (/[a-z]{3}/i.test(i.value)) { kolom.value = i.value; i.value = pos ? pos.lat + ', ' + pos.lng : ''; cari(); } else if (i.value.trim()) toast('Koordinat belum benar. Contoh: -6.2088, 106.8456', true); };
        i.onkeydown = function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); i.blur(); } };
        $('[data-ini]', d).onclick = function () { Gps.mulai(function () { if (Gps.pos) { set(Gps.pos, true); Gps.henti(); } else if (Gps.galat) toast(Gps.galat === 'izin' ? 'Izinkan akses lokasi dulu.' : Gps.galat, true); }); };
      }, selesai: function () { Gps.henti(); ok(hasil); } });
  });
}

/* ---------- pemandangan jalan: langit mengikuti jam, kendaraan mengikuti kemajuan tugas ---------- */
function pemandangan(maju, moda) {
  var j = +lokal(Jam.kini(), (App.pt || {}).zona).slice(11, 13), w = j < 5 || j >= 19 ? 0 : j < 10 ? 1 : j < 16 ? 2 : 3, t = [['#0B1B33', '#1E4468', '#0C2F2A', '#0A231F', '#F4EFCF'], ['#7CC4E0', '#FFE2B0', '#3F9B78', '#1D7357', '#FFD35C'], ['#4AA8D8', '#C9ECF5', '#2F9068', '#14694D', '#FFE07A'], ['#5B3F7A', '#FF9A5A', '#3A6B5B', '#1F4D42', '#FFCF6B']][w];
  var x = 34 + Math.max(0, Math.min(1, maju || 0)) * 270, terbang = moda === 'UDARA', mat = [300, 84, 250, 312][w], my = [58, 74, 52, 112][w], bintang = ''; if (!w) for (var i = 0; i < 22; i++) bintang += '<circle cx="' + (i * 97 % 390) + '" cy="' + (i * 53 % 110) + '" r="' + (i % 3 ? .8 : 1.4) + '" fill="#fff" opacity=".8"/>';
  var mobil = '<g class="laju"><path d="M2 20c0-6 3-7 8-8l7-9c1-2 3-3 5-3h15c3 0 5 1 7 3l7 9c6 1 9 3 9 8v6H2z" fill="#FFC72C"/><path d="M20 5h9v8H14zM32 5h5c2 0 3 1 4 2l4 6H32z" fill="#17324A"/><circle cx="16" cy="27" r="6" fill="#17201C"/><circle cx="46" cy="27" r="6" fill="#17201C"/><circle cx="16" cy="27" r="2.4" fill="#fff"/><circle cx="46" cy="27" r="2.4" fill="#fff"/></g>', pesawat = '<g class="laju"><path d="M0 14l9 6h18L16 38h8l18-18h16c5 0 8-3 8-5s-3-5-8-5H42L26-6h-8l8 16H11L5 3H0z" fill="#fff"/><path d="M42 12h12" stroke="#1F5FBF" stroke-width="3"/></g>';
  return '<svg viewBox="0 0 390 264" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs><linearGradient id="lgt" x2="0" y2="1"><stop stop-color="' + t[0] + '"/><stop offset="1" stop-color="' + t[1] + '"/></linearGradient></defs><rect width="390" height="264" fill="url(#lgt)"/>' + bintang + '<circle cx="' + mat + '" cy="' + my + '" r="' + (w ? 23 : 17) + '" fill="' + t[4] + '"/><path d="M0 126l52-34 44 26 60-50 58 46 50-28 66 40 60-34v110H0z" fill="' + t[2] + '" opacity=".55"/><path d="M0 146c60-26 110-18 170-6s130 14 220-14v138H0z" fill="' + t[2] + '"/><path d="M0 170c90-20 190-10 390-14v108H0z" fill="' + t[3] + '"/>' + [22, 120, 226, 352].map(function (a, i) { return '<path d="M' + a + ' ' + (158 - i % 2 * 5) + 'l9 0-4.500-26z" fill="' + t[3] + '"/>'; }).join('') + '<path d="M0 158h390v26H0z" fill="#39443F"/><path class="marka" d="M0 171h390" stroke="#FFC72C" stroke-width="2.500" stroke-dasharray="26 18"/>' + (terbang ? '<g transform="translate(' + x + ' 82) rotate(-7) scale(.8)">' + pesawat + '</g>' : '<g transform="translate(' + (x - 28) + ' 140)">' + mobil + '</g>') + '</svg>';
}
