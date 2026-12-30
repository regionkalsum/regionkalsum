/* inti.js — alat bantu tampilan, koneksi API, cache, dan antrean absen. Tidak ada kode khusus GAS selain bentuk API-nya. */
var CFG = window.APP_CONFIG || {}, SIMULASI = window.SIMULASI || null;
function $(s, el) { return (el || document).querySelector(s); }
function $$(s, el) { return [].slice.call((el || document).querySelectorAll(s)); }
function e(s) { return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function uid() { return (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2); }
function baca(k, sesi) { try { return JSON.parse((sesi ? sessionStorage : localStorage).getItem('absen_' + k)); } catch (x) { return null; } }
function tulis(k, v, sesi) { try { var s = sesi ? sessionStorage : localStorage; if (v === null) s.removeItem('absen_' + k); else s.setItem('absen_' + k, JSON.stringify(v)); } catch (x) { /* penyimpanan penuh atau diblokir */ } }

/* ---------- format ---------- */
var ZONA = { WIB: 7, WITA: 8, WIT: 9 }, BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'], HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
var Jam = { selisih: baca('selisih') || 0, kini: function () { return Date.now() + this.selisih; } };                // jam server, bukan jam HP
function lokal(w, z) { return new Date(new Date(w).getTime() + (ZONA[z] || 7) * 3600000).toISOString(); }
function jamF(w, z) { return w ? lokal(w, z).slice(11, 16).replace(':', '.') : '--.--'; }
function tglHariIni(z) { return lokal(Jam.kini(), z).slice(0, 10); }
function tglF(t, panjang) { if (!t) return ''; var d = new Date(t.slice(0, 10) + 'T00:00:00Z'); return (panjang ? HARI[d.getUTCDay()] + ', ' : '') + d.getUTCDate() + ' ' + BLN[d.getUTCMonth()] + (panjang || t.slice(0, 4) !== tglHariIni().slice(0, 4) ? ' ' + d.getUTCFullYear() : ''); }
function rentang(a, b) { return a === b ? tglF(a) : tglF(a) + ' sampai ' + tglF(b); }
function geserTgl(t, n) { return new Date(Date.parse(t + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10); }
function rp(n) { return 'Rp' + Math.round(n || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
function ang(n) { return (Math.round((n || 0) * 100) / 100).toString().replace('.', ','); }
function durasi(j) { var m = Math.round(j * 60), h = Math.floor(m / 60); return h ? h + ' jam' + (m % 60 ? ' ' + m % 60 + ' menit' : '') : m + ' menit'; }
function lalu(w) { var m = Math.max(0, Math.round((Jam.kini() - Date.parse(w)) / 60000)); return m < 1 ? 'baru saja' : m < 60 ? m + ' menit lalu' : m < 1440 ? Math.floor(m / 60) + ' jam lalu' : Math.floor(m / 1440) + ' hari lalu'; }
function jarak(a, b) { var r = Math.PI / 180, x = Math.sin((b.lat - a.lat) * r / 2), y = Math.sin((b.lng - a.lng) * r / 2); return Math.round(12742000 * Math.asin(Math.min(1, Math.sqrt(x * x + Math.cos(a.lat * r) * Math.cos(b.lat * r) * y * y)))); }

var ST = { // status: [tulisan, warna, ikon]
  TERVERIFIKASI: ['Terverifikasi', 'ok', 'cek'], DITERIMA: ['Diterima atasan', 'ok', 'cek'], LUAR_RADIUS: ['Di luar radius', 'out', 'lokasi'], PERLU_REVIEW: ['Perlu review', 'warn', 'awas'], OFFLINE: ['Offline, perlu review', 'off', 'mati'], DITOLAK: ['Ditolak', 'bad', 'silang'],
  ANTRE: ['Belum terkirim', 'off', 'antre'], GAGAL: ['Ditolak server', 'bad', 'silang'],
  DRAF: ['Draf', 'mute', 'edit'], MENUNGGU: ['Menunggu persetujuan', 'warn', 'jam'], LEWAT: ['Lewat batas approval', 'bad', 'awas'], REVISI: ['Perlu revisi', 'off', 'edit'], DISETUJUI: ['Disetujui', 'ok', 'cek'], BERJALAN: ['Berjalan', 'ok', 'jalan'], SELESAI: ['Selesai', 'mute', 'bendera'], BATAL: ['Dibatalkan', 'mute', 'silang'],
  FINAL: ['Final', 'ok', 'cek'], BELUM: ['Belum final', 'warn', 'jam'], TOLAK: ['Ditolak', 'bad', 'silang']
};
function chip(s, teks) { var x = ST[s] || [s, 'mute', 'info']; return '<span class="chip ' + x[1] + '">' + ikon(x[2]) + e(teks || x[0]) + '</span>'; }
var JENIS = { MASUK: 'Check-in', PULANG: 'Check-out', TIBA: 'Tiba', BERANGKAT: 'Berangkat', ISTIRAHAT_MULAI: 'Mulai istirahat', ISTIRAHAT_SELESAI: 'Selesai istirahat' };
var PERAN = { KARYAWAN: 'Karyawan', DRIVER: 'Driver', ATASAN: 'Atasan', FINANCE: 'Finance', ADMIN: 'Admin (HRD)', SUPER: 'Super Admin' };

/* ---------- toast, bilah muat, dialog ---------- */
function toast(t, salah) { var d = document.createElement('div'); d.textContent = t; if (salah) d.className = 'salah'; var k = $('#toast'); k.appendChild(d); if (k.showPopover) try { k.popover = 'manual'; if (k.matches(':popover-open')) k.hidePopover(); k.showPopover(); } catch (x) { /* browser lama: tampil biasa */ }   // supaya tetap di atas dialog
  setTimeout(function () { d.remove(); }, salah ? 5500 : 3200); }
var Muat = { n: 0, mulai: function () { this.n++; $('#muat').classList.add('jalan'); }, selesai: function () { this.n = Math.max(0, this.n - 1); if (!this.n) $('#muat').classList.remove('jalan'); } };
/** dialog({ judul, isi(html), tombol: [{ teks, kelas, klik(form, tutup) }], lebar, siap(el) }) */
function dialog(o) {
  var d = document.createElement('dialog'); if (o.lebar) d.className = 'lebar';
  d.innerHTML = '<div class="kepala"><h2>' + e(o.judul) + '</h2><button class="btn polos ikon" data-tutup aria-label="Tutup">' + ikon('silang') + '</button></div><form class="badan" novalidate>' + o.isi + '</form>' + (o.tombol ? '<div class="kaki"></div>' : '');
  document.body.appendChild(d); var f = $('form', d), tutup = function () { if (d.open) d.close(); }, utama;
  d.addEventListener('close', function () { d.remove(); if (o.selesai) o.selesai(); App.susulan(); }); $('[data-tutup]', d).onclick = tutup;
  (o.tombol || []).forEach(function (t) {
    var b = document.createElement('button'); b.type = 'button'; b.className = 'btn ' + (t.kelas || ''); b.textContent = t.teks; $('.kaki', d).appendChild(b);
    b.onclick = function () { if (!t.klik) return tutup(); var r = t.klik(ambilIsian(f), tutup, f); if (r && r.then) { b.disabled = true; r.then(tutup, function (x) { b.disabled = false; tandai(f, x); }); } }; if (/utama|bahaya/.test(t.kelas)) utama = b;
  });
  f.onsubmit = function (ev) { ev.preventDefault(); if (utama && !utama.disabled) utama.click(); }; d.showModal(); if (o.siap) o.siap(d, tutup); return { el: d, tutup: tutup };
}
function yakin(judul, isi, teks, klik, bahaya) { dialog({ judul: judul, isi: '<p>' + e(isi) + '</p>', tombol: [{ teks: 'Batal' }, { teks: teks, kelas: bahaya ? 'bahaya' : 'utama', klik: klik }] }); }
function ambilIsian(f) { var o = {}; $$('[name]', f).forEach(function (i) { if (i.type === 'radio') { if (i.checked) o[i.name] = i.value; } else o[i.name] = i.type === 'checkbox' ? i.checked : i.value.trim(); }); return o; }
/** Menandai isian yang salah sesuai jawaban server dan menampilkan pesannya. */
function tandai(f, x) { toast(x.message, true); if (!f) return; $$('[aria-invalid]', f).forEach(function (i) { i.removeAttribute('aria-invalid'); }); var i = x.kolom && $('[name="' + x.kolom + '"]', f); if (i) { i.setAttribute('aria-invalid', 'true'); i.focus(); } }
function isian(label, nama, nilai, o) { o = o || {}; var a = ' name="' + nama + '" id="i-' + nama + '"' + (o.atr ? ' ' + o.atr : ''), i = o.pilihan ? '<select' + a + '>' + opsi(o.pilihan, nilai) + '</select>' : o.panjang ? '<textarea' + a + ' placeholder="' + e(o.contoh || '') + '">' + e(nilai) + '</textarea>' : '<input' + a + ' type="' + (o.tipe || 'text') + '" value="' + e(nilai) + '" placeholder="' + e(o.contoh || '') + '">'; return '<label class="isian"><span>' + e(label) + '</span>' + i + (o.ket ? '<small>' + e(o.ket) + '</small>' : '') + '</label>'; }
function opsi(l, nilai) { return l.map(function (x) { x = Array.isArray(x) ? x : [x, x]; return '<option value="' + e(x[0]) + '"' + (String(x[0]) === String(nilai === undefined || nilai === null ? '' : nilai) ? ' selected' : '') + '>' + e(x[1]) + '</option>'; }).join(''); }
function pilihan(aksi, l, nilai) { return '<div class="pilih" role="group">' + l.map(function (x) { return '<button type="button" data-aksi="' + aksi + '" data-v="' + e(x[0]) + '" aria-pressed="' + (x[0] === nilai) + '">' + (x[2] ? ikon(x[2], 'k') : '') + e(x[1]) + '</button>'; }).join('') + '</div>'; }
function kosong(ik, t, k) { return '<div class="kosong">' + ikon(ik) + '<p class="tebal">' + e(t) + '</p>' + (k ? '<p>' + e(k) + '</p>' : '') + '</div>'; }
var KERANGKA = '<div class="kerangka"></div><div class="kerangka" style="height:180px"></div><div class="kerangka"></div>';

/* ---------- API ---------- */
function GalatApi(kode, pesan, kolom) { this.kode = kode; this.message = pesan || 'Terjadi kesalahan.'; this.kolom = kolom || ''; } GalatApi.prototype = Object.create(Error.prototype);
function jeda(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
var API = {
  token: baca('token') || '',
  /** o: { diam, ulang (baca), sesudah: [[aksi, payload], …] } */
  panggil: function (aksi, payload, o) {
    o = o || {}; var self = this, p = Object.assign({}, payload); if (o.sesudah) p._sesudah = o.sesudah; if (!o.diam) Muat.mulai(); var tok = this.token;
    return this._kirim({ action: aksi, token: this.token, payload: p }, o, 0).then(function (r) { if (!o.diam) Muat.selesai(); return r; }, function (x) { if (!o.diam) Muat.selesai(); throw x; }).then(function (r) {
      if (r.jam) { Jam.selisih = r.jam - Date.now(); if (Math.abs(Jam.selisih - (baca('selisih') || 0)) > 2000) tulis('selisih', Jam.selisih); }
      if (r.tokenBaru && self.token === tok) self.simpanToken(r.tokenBaru); if (r.nq) kuras();
      if (!r.ok) { var g = r.error || {}; if (g.kode === 'SESI' && self.token === tok && tok) App.sesiHabis(); throw new GalatApi(g.kode, g.pesan, g.kolom); }
      return o.lengkap ? r : r.data;
    });
  },
  _kirim: function (req, o, coba) {
    var self = this;
    return this._jalur(req, o).then(function (r) {
      if (!r.ok && r.error && r.error.kode === 'SIBUK' && coba < 3) return jeda(600 * (coba + 1) + Math.random() * 500).then(function () { return self._kirim(req, o, coba + 1); }); return r;
    }, function () {
      if (o.ulang && coba < 2 && navigator.onLine !== false) return jeda(700 * (coba + 1)).then(function () { return self._kirim(req, o, coba + 1); });
      throw new GalatApi('JARINGAN', navigator.onLine === false ? 'Tidak ada sinyal internet.' : 'Server tidak bisa dihubungi. Coba lagi.');
    });
  },
  /** Satu-satunya tempat yang tahu alamat server. Pindah ke Supabase cukup ganti fungsi ini atau alamatnya. */
  _jalur: function (req, o) {
    if (SIMULASI) return SIMULASI.kirim(req);
    if (!CFG.GAS_URL) return Promise.resolve({ ok: false, error: { kode: 'SETELAN', pesan: 'Alamat server belum diisi di config.js.' } });
    var c = new AbortController(), b = setTimeout(function () { c.abort(); }, (o && o.batas) || 45000);
    return fetch(CFG.GAS_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(req), redirect: 'follow', signal: c.signal }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).finally(function () { clearTimeout(b); });
  },
  simpanToken: function (t) { this.token = t; tulis('token', t || null); }
};
var _tk; function kuras() { clearTimeout(_tk); _tk = setTimeout(function () { API.panggil('notif.kuras', {}, { diam: true }).catch(function () {}); }, 800); }

/* ---------- cache tampil-dulu-segarkan-belakangan ---------- */
var Data = {
  c: {}, jalan: {}, epoch: 0, antre: null,
  kunci: function (a, p) { return a + '|' + JSON.stringify(p || {}); },
  /** Isi cache langsung dikembalikan. Kalau sudah lewat 1 menit atau ditandai basi oleh Denyut, diperbarui diam-diam lalu layar digambar ulang bila berubah. */
  ambil: function (a, p, baru) {
    var k = this.kunci(a, p), x = this.c[k]; if (x && !baru) { if (x.basi || Date.now() - x.t > 60000) this._ambil(a, p, k, true).catch(function () {}); return Promise.resolve(x.d); } return this._ambil(a, baru ? Object.assign({ _baru: Date.now() }, p) : p, k, false);
  },
  intip: function (a, p) { return (this.c[this.kunci(a, p)] || {}).d; },
  _ambil: function (a, p, k, latar) {
    var self = this, ep = this.epoch; if (this.jalan[k]) return this.jalan[k];
    return (this.jalan[k] = new Promise(function (ok, tidak) { if (!self.antre) { self.antre = []; setTimeout(function () { self._kuras(); }, 0); } self.antre.push({ a: a, p: p || {}, ok: ok, tidak: tidak, diam: latar }); })
      .then(function (d) { delete self.jalan[k]; if (ep === self.epoch || !latar) self.isi(k, d, latar); return d; }, function (x) { delete self.jalan[k]; throw x; }));
  },
  _kuras: function () {                                                     // baca yang diminta bersamaan digabung jadi satu panggilan
    var q = this.antre; this.antre = null; var diam = q.every(function (j) { return j.diam; });
    if (q.length === 1) return void API.panggil(q[0].a, q[0].p, { diam: diam, ulang: true }).then(q[0].ok, q[0].tidak);
    API.panggil('batch', { calls: q.map(function (j) { return { action: j.a, payload: j.p }; }) }, { diam: diam, ulang: true }).then(function (h) { q.forEach(function (j, i) { var r = h[i] || {}; if (r.tokenBaru) API.simpanToken(r.tokenBaru); if (r.ok) j.ok(r.data); else { var g = r.error || {}; if (g.kode === 'SESI') App.sesiHabis(); j.tidak(new GalatApi(g.kode, g.pesan)); } }); }, function (x) { q.forEach(function (j) { j.tidak(x); }); });
  },
  isi: function (k, d, gambar) { var l = this.c[k], s = JSON.stringify(d), beda = !l || l.s !== s; this.c[k] = { d: d, s: s, t: Date.now() }; if (/^(app\.awal|hp\.data)\|/.test(k)) tulis('d_' + k.split('|')[0], d); if (gambar && beda) App.segarkan(); },
  basi: function () { this.epoch++; for (var k in this.c) this.c[k].basi = true; },
  hapus: function () { this.c = {}; this.epoch++; tulis('d_app.awal', null); tulis('d_hp.data', null); }
};
function Q(a, p, baru) { return Data.ambil(a, p, baru); }
/** Tulis. sesudah = data yang ikut dibaca ulang dalam panggilan yang sama. */
function T(a, p, sesudah, o) { return API.panggil(a, p, Object.assign({ sesudah: sesudah, lengkap: true }, o)).then(function (r) { Data.basi(); (r.sesudah || []).forEach(function (x, i) { if (x.ok) Data.isi(Data.kunci(sesudah[i][0], sesudah[i][1]), x.data); }); Denyut.susul(); return r.data; }); }

/* ---------- denyut: data baru dari orang lain muncul sendiri ---------- */
/**
 * Tiap beberapa detik bertanya ke server "ada yang berubah?" sambil menyebut versi data yang sudah dipunya.
 * Tidak berubah = jawaban kosong. Berubah = data layar yang sedang dibuka ikut datang di jawaban yang sama.
 * Berhenti saat aplikasi tidak terlihat, melambat saat ditinggal diam atau saat server lambat, supaya kuota Google hemat.
 */
var Denyut = {
  v: '', sibuk: false, gagal: 0, lama: 0, segar: 0, aktif: Date.now(), tua: false, akhir: 0,
  jeda: function () { var meja = App.mode === 'meja', diam = Date.now() - this.aktif > 300000; return Math.min(120000, Math.max(diam ? (meja ? 30000 : 60000) : this.tua ? 30000 : meja ? 8000 : 15000, this.lama * 5) * Math.pow(2, Math.min(3, this.gagal))); },
  jadwal: function (ms) { var self = this; clearTimeout(this._t); this._t = setTimeout(function () { self.cek(); }, ms === undefined ? this.jeda() : ms); },
  segera: function () { if (!this.sibuk && Date.now() - this.akhir > 2000) this.jadwal(0); },
  /** Setelah menyimpan: data layar ini yang belum ikut dibaca ulang langsung diminta. */
  susul: function () { if (this.sibuk) return; this.jadwal(Math.min(1500, this.jeda())); },
  mulai: function () { this.v = ''; this.gagal = 0; this.segar = Date.now(); this.jadwal(3000); },
  cek: function () {
    var self = this, l = LAYAR[App.hal]; if (this.sibuk) return; if (!App.saya || !API.token || !l || l.diam || document.hidden || navigator.onLine === false) return this.jadwal();
    var hal = App.hal, tok = API.token, ep = Data.epoch, t0 = Date.now(), p = App.perluKini().filter(function (x) { return x[0] !== 'sistem.sehat'; }); if (l.meja && !p.some(function (x) { return x[0] === 'setuju.daftar'; })) p.push(['setuju.daftar', argPt()]);   // angka di menu ikut baru
    this.sibuk = true;
    API.panggil('denyut', { v: this.v, audit: hal === 'audit' }, { diam: true, sesudah: p, lengkap: true }).then(function (r) {
      self.gagal = 0; self.lama = Date.now() - t0; if (tok !== API.token) return; self.segar = Date.now(); if (r.data.sama) return;
      var h = r.sesudah || []; if (h.some(function (x) { return x.error && x.error.kode === 'SESI'; })) return App.sesiHabis();
      if (ep !== Data.epoch) return;                                        // baru saja menyimpan sesuatu: jawaban ini sudah lama, tanya lagi nanti
      Data.basi(); h.forEach(function (x, i) { if (x.ok) Data.isi(Data.kunci(p[i][0], p[i][1]), x.data, true); if (x.tokenBaru) API.simpanToken(x.tokenBaru); });
      if (!h.some(function (x) { return x.error && /SERVER|SIBUK/.test(x.error.kode); })) self.v = r.data.v; if (App.hal !== hal) App.tarik().catch(function () {});
    }).catch(function (x) { if (x.kode === 'VALIDASI') { self.tua = true; self.segar = Date.now(); Data.basi(); App.tarik().catch(function () {}); } else self.gagal++; }).then(function () { self.sibuk = false; self.akhir = Date.now(); self.tampil(); App.muatVersiBaru(); self.jadwal(); });
  },
  tulisan: function () { var putus = navigator.onLine === false || this.gagal > 1; return '<i' + (putus ? ' class="putus"' : '') + '></i>' + (putus ? 'Menyambung lagi…' : 'Diperbarui otomatis, ' + lokal(this.segar + Jam.selisih, 'WIB').slice(11, 19).replace(/:/g, '.') + ' WIB'); },
  tampil: function () { var x = $('#denyut'); if (x) x.innerHTML = this.tulisan(); }
};
['pointerdown', 'keydown'].forEach(function (n) { document.addEventListener(n, function () { var lama = Date.now() - Denyut.aktif; Denyut.aktif = Date.now(); if (lama > 60000) Denyut.segera(); }, true); });

/* ---------- antrean di HP (IndexedDB) ---------- */
var Antre = {
  l: [], sibuk: false, db: null,
  buka: function () { var self = this; return new Promise(function (ok) { try { var r = indexedDB.open('absensi-dinas', 1); r.onupgradeneeded = function () { r.result.createObjectStore('antre', { keyPath: 'idHp' }); }; r.onsuccess = function () { self.db = r.result; var q = self.db.transaction('antre').objectStore('antre').getAll(); q.onsuccess = function () { self.l = q.result.sort(function (a, b) { return a.urut - b.urut; }); ok(); }; q.onerror = function () { ok(); }; }; r.onerror = function () { ok(); }; } catch (x) { ok(); } }); },
  _db: function (fn) { var self = this; return new Promise(function (ok, tidak) { if (!self.db) return ok(false); try { var t = self.db.transaction('antre', 'readwrite'); fn(t.objectStore('antre')); t.oncomplete = function () { ok(true); }; t.onerror = t.onabort = function () { tidak(new GalatApi('SIMPAN', 'Penyimpanan HP penuh. Kosongkan ruang lalu coba lagi.')); }; } catch (x) { tidak(new GalatApi('SIMPAN', 'Data tidak bisa disimpan di HP.')); } }); },
  milikku: function () { var id = App.saya && App.saya.id; return this.l.filter(function (x) { return x.uid === id; }); },
  /** Simpan dulu di HP, baru dikirim. Jadi absen tidak hilang walau sinyal putus di tengah jalan. */
  tambah: function (aksi, p) { var self = this, x = { idHp: p.idHp, urut: Date.now(), uid: App.saya.id, aksi: aksi, p: p, coba: 0, galat: '' }; return this._db(function (s) { s.put(x); }).then(function () { self.l.push(x); self.kirim(); return x; }); },
  buang: function (idHp) { this.l = this.l.filter(function (x) { return x.idHp !== idHp; }); return this._db(function (s) { s.delete(idHp); }).catch(function () {}); },
  kirim: function (paksa) {
    var self = this, x = this.milikku().filter(function (a) { return paksa || !a.galat; })[0]; if (this.sibuk || !x || !API.token) return Promise.resolve(); this.sibuk = true; if (paksa) x.galat = '';
    var p = Object.assign({}, x.p, { selisihJam: x.p.selisihJam === undefined ? Jam.selisih : x.p.selisihJam }); if (x.coba) p.tertunda = true; x.coba++;
    return T(x.aksi, p, [['hp.data', {}]], { diam: true }).then(function (d) { self.sibuk = false; self.buang(x.idHp); x.hasil = d; x.selesai = true; App.antreBerubah(x); return self.kirim(); }, function (g) {
      self.sibuk = false; if (g.kode !== 'JARINGAN' && g.kode !== 'SIBUK' && g.kode !== 'SESI' && g.kode !== 'SERVER') { x.galat = g.message; x.kodeGalat = g.kode; } x.putus = g.kode === 'JARINGAN';
      self._db(function (s) { s.put(x); }).catch(function () {}); App.antreBerubah(x); if (x.galat) return self.kirim();
    });
  }
};
window.addEventListener('online', function () { Antre.kirim(); App.segarkan(); Denyut.segera(); }); window.addEventListener('offline', function () { App.segarkan(); Denyut.tampil(); });
setInterval(function () { if (!document.hidden) Antre.kirim(); }, 30000); document.addEventListener('visibilitychange', function () { if (!document.hidden && App.saya) { Antre.kirim(); Denyut.segera(); } }); window.addEventListener('focus', function () { Denyut.segera(); });
function muatSkrip(src) { return muatSkrip[src] = muatSkrip[src] || new Promise(function (ok, tidak) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = function () { delete muatSkrip[src]; tidak(new GalatApi('JARINGAN', 'Peta tidak bisa dimuat. Periksa internet.')); }; document.head.appendChild(s); }); }
