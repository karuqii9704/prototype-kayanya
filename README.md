# prototype-kayanya

Kumpulan prototype. Yang pertama: **Travoy Help**.

## Travoy Help (prototype konsep Kelompok 9)

> Prototype konsep untuk pelatihan Design Thinking for Innovative Leadership (Jasa Marga x ITSB EXCEED 2026). Bukan aplikasi resmi. Semua nama petugas, pelat, nomor tiket, dan panggilan adalah rekaan.

**Link:** https://karuqii9704.github.io/prototype-kayanya/

**HMW:** Bagaimana kita bisa membantu pengguna mendapatkan update informasi bantuan secara akurat dan real-time?

**Persona:** Joko, 38 tahun, pulang pergi Tangerang ke Jakarta Selatan, sering pulang malam bersama istrinya, pernah mogok di tol tanpa tahu kapan bantuan datang.

### Alur yang bisa dicoba

1. **Bantuan Darurat** di beranda, pilih jenis masalah, posisi kendaraan, dan jumlah orang.
   Bisa ditambah **foto atau video singkat** kondisi lapangan (maksimal 3, video maksimal 30 detik). File hanya tampil di HP dan tidak diunggah ke mana pun.
2. **Lokasi otomatis** dari GPS HP. Kalau izin ditolak atau sinyal lemah, prototype memakai lokasi simulasi di Tol Jakarta-Tangerang.
3. **Satu tiket, satu PIC.** Laporan langsung dapat nomor tiket dan satu petugas penanggung jawab.
4. **Status bertahap:** Diterima, Petugas berangkat, Dalam perjalanan, Tiba di lokasi, Selesai.
5. **Posisi derek live** di peta (Leaflet + OpenStreetMap), ETA dan jarak menghitung mundur. Tombol **Lewati, derek sudah tiba** untuk mempercepat demo.
   Sambil menunggu, pilih **tujuan derek**: gerbang tol terdekat (gratis, seperti layanan Travoy sekarang), bengkel, atau rumah dengan tarif derek Golongan I (Rp100.000 tarif awal + Rp8.000/km, mengacu info publik; cek ketentuan terbaru Jasa Marga). Saat petugas tiba, tarif final muncul dan derek baru jalan setelah disetujui. Lalu peta berganti ke **rute derek menuju tujuan** dengan ETA sendiri.
6. **Notifikasi** muncul sebagai banner di dalam halaman setiap status berubah, plus daftar notifikasi.
7. **Bagikan ke keluarga** lewat tautan (Web Share API, WhatsApp, atau salin). Tautan membuka mode keluarga yang hanya menampilkan status.
8. **Terintegrasi dengan call center:** panggilan simulasi, operator sudah melihat tiket dan lokasi. Ada tombol **Telepon ulang** kalau panggilan tidak masuk dan **Laporan selesai** yang langsung membuka pemantauan bantuan.
9. **Pesan ke petugas** dengan pesan cepat, dan **panduan aman** saat menunggu.
10. **Survei kepuasan** setelah bantuan selesai.

Jam di aplikasi disimulasikan mulai pukul 22.15 (konteks pulang lembur), dan sapaan mengikuti jam itu.

**Kontrol demo** (panel kiri di laptop, atau tombol "Kontrol demo" di HP): kecepatan 1x/3x/10x, lewati tahap, buka mode keluarga, ulangi demo. Waktu dipercepat: 1 detik demo setara 7 detik di jam aplikasi.

### Teknis

- HTML, CSS, dan JavaScript statis di folder `site/`, tanpa build. Leaflet disertakan di `site/vendor/leaflet` (lisensi BSD-2).
- Semua "dinamis" disimulasikan dengan timer di browser, status disimpan di `localStorage` supaya tetap jalan saat halaman dimuat ulang.
- Rute derek memakai OSRM demo server kalau bisa diakses, dan jatuh ke rute sintetis kalau tidak.
- Deploy otomatis lewat GitHub Actions (`.github/workflows/pages.yml`) setiap ada perubahan di `site/` pada branch `main`.

Coba lokal: `npx serve site` lalu buka alamat yang muncul. GPS di browser hanya jalan di `https` atau `localhost`.
