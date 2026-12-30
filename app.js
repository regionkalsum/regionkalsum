/* app.js — menyalakan aplikasi: login, sesi, perpindahan layar, dan pembaruan data. */
var App = {
  saya: null, awal: null, pt: { zona: 'WIB', radius: 50 }, hal: '', arg: {}, mode: 'hp', pemantau: false,
  mulai: function () {
    var self = this; this.saya = baca('saya'); var m = /^#reset-([A-Za-z0-9_-]+)$/.exec(location.hash); if (m) { history.replaceState(null, '', '#masuk'); return layarReset(m[1]); }
    ['app.awal', 'hp.data'].forEach(function (a) { var d = baca('d_' + a); if (d && API.token) Data.c[Data.kunci(a, {})] = { d: d, s: JSON.stringify(d), t: 0 }; });
    Antre.buka().then(function () { if (!API.token || !self.saya) return layarMasuk(); if (self.saya.wajibGanti) return layarWajib(); self.masuk(self.saya, true); });
  },
  masuk: function (saya, lanjut) {
    this.saya = saya; tulis('saya', saya); this.pemantau = ['ATASAN', 'FINANCE', 'ADMIN', 'SUPER'].indexOf(saya.peran) >= 0; if (saya.wajibGanti) return layarWajib();
    this.mode = saya.peran === 'SUPER' ? 'meja' : !this.pemantau ? 'hp' : baca('mode') || (innerWidth > 1000 || saya.peran === 'ADMIN' ? 'meja' : 'hp'); var h = lanjut && location.hash.slice(1); this.pakaiAwal(); Antre.kirim(); Denyut.mulai();
    this.buka(LAYAR[h] && !LAYAR[h].butuh ? h : this.beranda(), {}, true);
  },
  beranda: function () { return this.mode === 'meja' ? 'ringkasan' : this.saya.peran === 'ADMIN' ? 'riwayat' : 'tugas'; },
  pakaiAwal: function () { var d = Data.intip('app.awal', {}); if (!d) return; this.awal = d; this.pt = d.pt || { zona: 'WIB', radius: 50 }; this.saya = d.saya; tulis('saya', d.saya); },
  /** Pindah layar di dalam HP, tanpa memuat ulang halaman. */
  buka: function (hal, arg, ganti) {
    if (!LAYAR[hal]) hal = this.beranda(); var l = LAYAR[hal]; if (l.meja && !this.pemantau) return this.buka(this.beranda(), {}, ganti); if (hal !== 'notif') { this.mode = l.meja ? 'meja' : 'hp'; } if (l.meja) tulis('mode', 'meja'); else if (hal === 'tugas' && this.pemantau) tulis('mode', 'hp');
    this.tutupLayar(); if (hal !== this.hal) { this.pilih = ''; this.nTampil = 0; } this.hal = hal; this.arg = arg || {}; var st = { hal: hal, arg: this.arg }; try { if (ganti) history.replaceState(st, '', '#' + hal); else history.pushState(st, '', '#' + hal); } catch (x) { /* sebagian bingkai melarang */ }
    this.tumpuk = ganti ? this.tumpuk || 0 : (this.tumpuk || 0) + 1; this.gambar(false, true);
  },
  perluKini: function () { var l = LAYAR[this.hal]; return !l ? [] : typeof l.perlu === 'function' ? l.perlu() : l.perlu || []; },
  tutupLayar: function () { var l = LAYAR[this.hal]; if (l && l.tutup) l.tutup(); $$('dialog').forEach(function (d) { d.close(); }); },
  gambar: function (tetap, baru) {
    var self = this, hal = this.hal, l = LAYAR[hal], el = $('#app'), perlu = typeof l.perlu === 'function' ? l.perlu() : l.perlu || [], kurang = perlu.filter(function (p) { return !Data.intip(p[0], p[1]); }), y = scrollY;
    this.tunda = false; if (!kurang.length) { this.pakaiAwal(); el.innerHTML = l.isi(this.arg); if (l.siap) l.siap(this.arg); if (baru) { scrollTo(0, 0); perlu.forEach(function (p) { Q(p[0], p[1]).catch(function () {}); }); } else scrollTo(0, y); if (tetap || !baru) { var m = $('main.masuk'); if (m) m.classList.remove('masuk'); } return; }
    if (l.meja && this.awal) el.innerHTML = meja(hal, (MENU[0][1].concat(MENU[1][1]).filter(function (m) { return m[0] === hal; })[0] || [0, ''])[1], '', KERANGKA); else el.innerHTML = '<div class="hp"><section class="hero pandang">' + pemandangan(0) + '</section><main>' + KERANGKA + '</main></div>';
    Promise.all(perlu.map(function (p) { return Q(p[0], p[1]); })).then(function () { if (self.hal === hal) self.gambar(false, true); }, function (x) { if (self.hal !== hal || x.kode === 'SESI') return; if (x.kode === 'GANTI_SANDI') return layarWajib(); var w = $('main', el); if (w) w.innerHTML = '<section class="kartu">' + kosong('awas', 'Data belum bisa dimuat', x.message) + '<div style="text-align:center"><button class="btn utama" data-aksi="ulangi">Coba lagi</button></div></section>'; });
  },
  /** Data baru datang dari latar belakang. Layar yang sedang diisi atau memakai kamera tidak diganggu, dan disusulkan begitu selesai. */
  segarkan: function () { var self = this; if (!this.saya || !this.hal) return; this.pakaiAwal(); clearTimeout(this._s); this._s = setTimeout(function () {
    var l = LAYAR[self.hal], f = document.activeElement, isi = f && /INPUT|SELECT|TEXTAREA/.test(f.tagName) && $('#app').contains(f), cari = isi && f.type === 'search' && f.dataset.ubah === 'saring'; if (!l || l.diam) return;
    if ($('dialog[open]') || (isi && !cari) || self.menekan || $$('#app form input').some(function (i) { return !/checkbox|radio/.test(i.type) && i.value !== i.defaultValue; })) { self.tunda = true; return; }
    var nm = cari && f.name, a = cari && f.selectionStart, b = cari && f.selectionEnd, gs = $$('#app .gulir').map(function (g) { return g.scrollLeft; }), sisi = $('#sisi') ? $('#sisi').scrollTop : 0, buka = $('#sisi.buka'), rinci = $$('#app details').map(function (d) { return d.open; });
    if (cari) saring(self.hal)[nm] = f.value; self.gambar(true);
    $$('#app .gulir').forEach(function (g, i) { g.scrollLeft = gs[i] || 0; }); $$('#app details').forEach(function (d, i) { d.open = !!rinci[i]; }); if ($('#sisi')) { $('#sisi').scrollTop = sisi; if (buka) $('#sisi').classList.add('buka'); }
    if (cari) { var x = $('[data-ubah=saring][name="' + nm + '"]'); if (x) { x.focus({ preventScroll: true }); try { x.setSelectionRange(a, b); } catch (g) { /* tidak wajib */ } } }
  }, 30); },
  susulan: function () { var self = this; if (this.tunda) setTimeout(function () { if (self.tunda) self.segarkan(); }, 250); },
  /** Berkas tampilan versi baru sudah terpasang: muat ulang saat layar tidak sedang dipakai mengisi. */
  muatVersiBaru: function () { var l = LAYAR[this.hal]; if (this.versiBaru && !(l && l.diam) && !$('dialog[open]') && !Antre.sibuk && !/INPUT|SELECT|TEXTAREA/.test((document.activeElement || {}).tagName)) { this.versiBaru = false; location.reload(); } },
  /** Mengambil ulang data layar ini. */
  tarik: function (paksa) { var self = this; if (!LAYAR[this.hal] || !this.saya) return Promise.resolve(); var p = this.perluKini(); if (paksa) p = p.concat(this.saya.ptId && self.mode === 'hp' ? [['hp.data', {}]] : []); return Promise.all(p.map(function (x) { return Q(x[0], x[1], !!paksa); })).then(function () { if (paksa) self.gambar(true); }); },
  antreBerubah: function (x) { if (x.selesai) SELESAI[x.idHp] = x; if (this.hal === 'hasil' && this.arg.id === x.idHp) this.gambar(true); else { if (x.selesai && x.putus !== undefined && x.coba > 1) toast('Data dari antrean HP sudah terkirim.'); this.segarkan(); } },
  sesiHabis: function () { if (!API.token) return; API.simpanToken(''); this.tutupLayar(); this.hal = ''; var n = Antre.milikku().length; layarMasuk((n ? n + ' data belum terkirim masih aman di HP ini. ' : '') + 'Sesi berakhir. Masuk lagi untuk melanjutkan.'); },
  keluar: function () { this.tutupLayar(); API.simpanToken(''); tulis('saya', null); Data.hapus(); this.saya = null; this.awal = null; this.hal = ''; this.form = null; this.ptId = ''; Saring = {}; Foto = {}; for (var k in Data.jalan) delete Data.jalan[k]; layarMasuk(); }
};
TEKAN.buka = function (b) { App.buka(b.dataset.v, b.dataset.id ? { id: b.dataset.id } : {}, b.dataset.v === 'tugas' && App.hal === 'hasil'); };
TEKAN.kembali = function () { if (App.tumpuk > 0) { App.tumpuk--; history.back(); } else App.buka(App.beranda(), {}, true); };
TEKAN.ulangi = function () { App.gambar(false, true); };
TEKAN.mode = function () { App.mode = App.mode === 'meja' ? 'hp' : 'meja'; tulis('mode', App.mode); App.buka(App.mode === 'hp' && App.saya.peran === 'ADMIN' ? 'ajukan' : App.beranda(), {}); };
window.addEventListener('popstate', function (ev) { if (!App.saya || !API.token) return; var s = ev.state || { hal: location.hash.slice(1), arg: {} }; if (!LAYAR[s.hal] || (LAYAR[s.hal].butuh && !s.arg[LAYAR[s.hal].butuh])) s = { hal: App.beranda(), arg: {} }; App.tutupLayar(); App.hal = s.hal; App.arg = s.arg; if (LAYAR[s.hal].meja) App.mode = 'meja'; else if (s.hal !== 'notif') App.mode = 'hp'; App.gambar(false, true); });
document.addEventListener('click', function (ev) { var b = ev.target.closest('[data-aksi]'); if ($('#sisi.buka') && !ev.target.closest('#sisi') && !(b && b.dataset.aksi === 'menu')) $('#sisi').classList.remove('buka'); if (!b || b.disabled || (b.tagName === 'TR' && ev.target.closest('a,button'))) return; var f = TEKAN[b.dataset.aksi]; if (f) f(b, ev); });
document.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' && ev.target.matches('tr[data-aksi]')) ev.target.click(); });
document.addEventListener('change', function (ev) { var u = ev.target.dataset && ev.target.dataset.ubah; if (u && ev.target.type !== 'search') UBAH[u](ev.target); }); document.addEventListener('input', function (ev) { if (ev.target.type === 'search' && ev.target.dataset.ubah) UBAH[ev.target.dataset.ubah](ev.target); });
setInterval(function () { $$('[data-jam]').forEach(function (x) { var z = x.dataset.jam, t = jamF(Jam.kini(), z), n = x.firstChild; if (n && n.nodeType === 3 && n.nodeValue.trim() !== t) n.nodeValue = t + ' '; }); }, 1000);
setInterval(function () { if (App.hal === 'tugas' && !document.hidden) App.segarkan(); }, 60000);   // hitungan waktu di layar tugas
document.addEventListener('pointerdown', function () { App.menekan = true; }, true); ['pointerup', 'pointercancel'].forEach(function (n) { document.addEventListener(n, function () { App.menekan = false; App.susulan(); }, true); });
document.addEventListener('focusout', function () { App.susulan(); });

/* ---------- layar masuk ---------- */
function layarAkun(judul, sub, isi, siap) { $('#app').innerHTML = '<div class="login"><section class="pandang">' + pemandangan(.62) + '<div class="judul"><h1>' + judul + '</h1><p>' + sub + '</p></div></section><form class="kartu panel tumpuk masuk" novalidate>' + isi + '</form></div>'; var f = $('.panel'); $$('[data-lihat]', f).forEach(function (b) { b.onclick = function () { var i = b.previousElementSibling.querySelector ? $('input', b.parentNode) : null, l = i.type === 'password'; i.type = l ? 'text' : 'password'; b.innerHTML = ikon(l ? 'matatutup' : 'mata'); }; }); siap(f); }
function isianSandi(l, n, ac, ket) { return '<div class="sandi">' + isian(l, n, '', { tipe: 'password', atr: 'autocomplete="' + ac + '"' }) + '<button type="button" data-lihat aria-label="Tampilkan password">' + ikon('mata') + '</button></div>' + (ket ? '<p class="redup kecil">' + ket + '</p>' : ''); }
function kirimAkun(f, jalan) { var b = $('.btn.utama', f), t = b.textContent; f.onsubmit = function (ev) { ev.preventDefault(); if (b.disabled) return; b.disabled = true; b.textContent = 'Sebentar…'; jalan(ambilIsian(f)).catch(function (x) { b.disabled = false; b.textContent = t; tandai(f, x); }); }; }
function opsiPt(d) { return [['', 'Pilih perusahaan']].concat((d || []).map(function (p) { return [p.id, p.nama]; }), [['SUPER', 'Super Admin (semua PT)']]); }
function layarMasuk(pesan) {
  App.hal = ''; var t = baca('masuk') || {}, daftar = baca('daftarpt');
  layarAkun('Absensi Dinas', 'Catat perjalanan dinas dari HP, di mana pun tugasnya.', (pesan ? pita('off', 'info', e(pesan)) : '') + isian('Perusahaan', 'pt', t.pt, { pilihan: opsiPt(daftar) }) + isian('Nomor induk karyawan', 'nip', t.nip, { atr: 'autocomplete="username" autocapitalize="characters" spellcheck="false"' }) + isianSandi('Password', 'sandi', 'current-password') + '<button class="btn utama" style="min-height:52px">Masuk</button><button type="button" class="btn polos" id="lupa">Lupa password</button>', function (f) {
    API.panggil('auth.pt', {}, { diam: !!daftar, ulang: true }).then(function (d) { tulis('daftarpt', d); var s = $('[name=pt]', f); if (s) { var v = s.value || t.pt; s.innerHTML = opsi(opsiPt(d), v); } }, function (x) { if (!daftar) toast(x.message, true); });
    kirimAkun(f, function (v) { if (!v.pt) return Promise.reject(new GalatApi('VALIDASI', 'Pilih perusahaan dulu.', 'pt')); return API.panggil('auth.masuk', { ptId: v.pt === 'SUPER' ? '' : v.pt, nip: v.nip, sandi: v.sandi }).then(function (d) { tulis('masuk', { pt: v.pt, nip: v.nip }); Data.hapus(); API.simpanToken(d.token); App.masuk(d.saya); }); });
    $('#lupa', f).onclick = function () { var v = ambilIsian(f); dialog({ judul: 'Lupa password', isi: '<p>Tautan membuat password baru dikirim ke email yang didaftarkan Admin. Tidak punya email? Hubungi Admin (HRD) di PT-mu.</p>' + isian('Perusahaan', 'pt', v.pt, { pilihan: opsiPt(baca('daftarpt')) }) + isian('Nomor induk karyawan', 'nip', v.nip), tombol: [{ teks: 'Kirim tautan', kelas: 'utama', klik: function (o, tutup) { if (!o.pt || !o.nip) return toast('Isi perusahaan dan nomor induk.', true); return API.panggil('auth.lupa', { ptId: o.pt === 'SUPER' ? '' : o.pt, nip: o.nip }).then(function (d) { tutup(); dialog({ judul: 'Cek emailmu', isi: '<p>' + e(d.pesan) + '</p>', tombol: [{ teks: 'Mengerti', kelas: 'utama' }] }); }); } }] }); };
  });
}
var KET_SANDI = 'Minimal 8 karakter, ada huruf dan angka.';
function duaSama(v) { return v.baru === v.ulang ? null : Promise.reject(new GalatApi('VALIDASI', 'Kedua password belum sama.', 'ulang')); }
function layarWajib() { App.hal = ''; layarAkun('Buat password baru', 'Kode sementara hanya untuk masuk pertama kali.', isianSandi('Kode sementara atau password sekarang', 'lama', 'current-password') + isianSandi('Password baru', 'baru', 'new-password', KET_SANDI) + isianSandi('Ulangi password baru', 'ulang', 'new-password') + '<button class="btn utama" style="min-height:52px">Simpan dan lanjut</button><button type="button" class="btn polos" data-aksi="keluar">Keluar</button>', function (f) { kirimAkun(f, function (v) { return duaSama(v) || API.panggil('auth.gantiSandi', { lama: v.lama, baru: v.baru }).then(function (d) { API.simpanToken(d.token); App.masuk(d.saya); }); }); }); }
function layarReset(token) { layarAkun('Buat password baru', 'Tautan ini hanya bisa dipakai satu kali.', isianSandi('Password baru', 'baru', 'new-password', KET_SANDI) + isianSandi('Ulangi password baru', 'ulang', 'new-password') + '<button class="btn utama" style="min-height:52px">Simpan dan masuk</button>', function (f) { kirimAkun(f, function (v) { return duaSama(v) || API.panggil('auth.reset', { token: token, baru: v.baru }).then(function (d) { Data.hapus(); API.simpanToken(d.token); return Antre.buka().then(function () { App.masuk(d.saya); }); }); }); }); }

/* ---------- PWA ---------- */
window.addEventListener('beforeinstallprompt', function (ev) { ev.preventDefault(); App.pasang = ev; App.segarkan(); }); TEKAN.pasang = function () { App.pasang.prompt(); App.pasang = null; };
if (!SIMULASI && 'serviceWorker' in navigator && window.isSecureContext) (function (sw) {
  var pernah = !!sw.controller, cek = Date.now(); sw.addEventListener('controllerchange', function () { if (pernah) { App.versiBaru = true; App.muatVersiBaru(); } pernah = true; });
  sw.register('sw.js').then(function (r) { document.addEventListener('visibilitychange', function () { if (!document.hidden && Date.now() - cek > 1800000) { cek = Date.now(); r.update().catch(function () {}); } }); }, function () {});
})(navigator.serviceWorker);
if (!window.TUNDA_MULAI) App.mulai();
