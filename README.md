# prototype-kayanya

Kumpulan prototype. Yang pertama: **Travoy Help**.

## Travoy Help (prototype konsep Kelompok 9)

> Prototype konsep untuk pelatihan Design Thinking for Innovative Leadership (Jasa Marga x ITSB EXCEED 2026). Bukan aplikasi resmi. Semua nama petugas, pelat, nomor tiket, dan panggilan adalah rekaan.

**Link:** https://karuqii9704.github.io/prototype-kayanya/

**HMW:** Bagaimana kita bisa membantu pengguna mendapatkan update informasi bantuan secara akurat dan real-time?

**Persona:** Joko, 38 tahun, pulang pergi Tangerang ke Jakarta Selatan, sering pulang malam bersama istrinya, pernah mogok di tol tanpa tahu kapan bantuan datang.

### Alur yang bisa dicoba

1. **Bantuan Darurat** di beranda membuka **2 tombol besar: Emergency dan Support**.
   - **Emergency (ambulans):** satu tombol merah besar langsung mengirim permintaan dengan lokasi otomatis. Info pendukung (jenis kejadian, triase yang boleh dilewati, foto/video, kendaraan juga butuh derek) diisi setelah terkirim dan terkirim otomatis ke tiket, dengan status "terkirim pukul ..." dan tombol **Selesai** yang merapikan form jadi ringkasan (bisa dibuka lagi). Status Diterima, Ambulans berangkat, Dalam perjalanan, Tiba di lokasi, Menuju RS, dengan posisi ambulans live dan ETA. RS tujuan rekaan (ilustrasi), biaya "sesuai ketentuan". Bisa centang **Kendaraan juga butuh derek** supaya derek pendamping ikut dikirim.
   - **Support:** pilih keluhan dulu, unit yang dikirim menyesuaikan:
     - **MCS Jasa Marga** untuk ban bocor, kehabisan BBM, aki soak, perbaikan ringan, dan "tidak tahu / lainnya". Diperbaiki di lokasi tanpa derek, tanpa pilihan tujuan dan tarif derek. Status: Diterima, MCS berangkat, Dalam perjalanan, Tiba di lokasi, Ditangani di lokasi, Selesai. Tindakan dan lama penanganan ilustrasi, biaya "cek ketentuan terbaru Jasa Marga".
     - **Derek** untuk "mogok, harus diderek" dan kecelakaan tanpa korban, dengan alur tujuan dan tarif derek di bawah.
   Bisa ditambah **foto atau video singkat** kondisi lapangan (maksimal 3, video maksimal 30 detik). File hanya tampil di HP dan tidak diunggah ke mana pun.
2. **Lokasi otomatis** dari GPS HP. Kalau izin ditolak atau sinyal lemah, prototype memakai lokasi simulasi di Tol Jakarta-Tangerang.
3. **Satu tiket, satu PIC.** Laporan langsung dapat nomor tiket dan satu petugas penanggung jawab.
4. **Status bertahap:** Diterima, Petugas berangkat, Dalam perjalanan, Tiba di lokasi, Selesai.
5. **Posisi derek live** di peta (Leaflet + OpenStreetMap), ETA dihitung dari panjang rute di peta dibagi kecepatan rata-rata tol malam (derek ± 50 km/jam, ambulans ± 70 km/jam, derek bermuatan ± 40 km/jam, ambulans ke RS ± 60 km/jam) ditambah waktu persiapan unit, lalu tampil sebagai menit dan jam tiba. Tombol **Lewati, derek sudah tiba** untuk mempercepat demo.
   Sambil menunggu, pilih **tujuan derek**: gerbang tol terdekat (gratis, seperti layanan Travoy sekarang), bengkel, atau rumah dengan tarif derek Golongan I (Rp100.000 tarif awal + Rp8.000/km, mengacu info publik; cek ketentuan terbaru Jasa Marga). Saat petugas tiba, tarif final muncul dan derek baru jalan setelah disetujui. Lalu peta berganti ke **rute derek menuju tujuan** dengan ETA sendiri.
6. **Notifikasi** muncul sebagai banner di dalam halaman setiap status berubah, plus daftar notifikasi.
7. **Bagikan ke keluarga** lewat tautan (Web Share API, WhatsApp, atau salin). Tautan membuka mode keluarga yang hanya menampilkan status.
8. **Terintegrasi dengan call center:** panggilan simulasi, operator sudah melihat tiket dan lokasi. Ada tombol **Telepon ulang** kalau panggilan tidak masuk dan **Laporan selesai** yang langsung membuka pemantauan bantuan.
9. **Pesan ke petugas** dengan pesan cepat, dan **panduan aman** saat menunggu.
10. **Survei kepuasan** setelah bantuan selesai.

Jam di aplikasi disimulasikan mulai pukul 22.15 (konteks pulang lembur), dan sapaan mengikuti jam itu.

**Laporan kejadian** untuk klaim asuransi tersedia setelah bantuan selesai (layar status, survei, dan terima kasih): nomor tiket, kronologi jam per status, lokasi (koordinat, ruas, KM perkiraan), kendaraan, petugas dan pelat unit, tujuan, jarak dan rincian tarif dengan jam persetujuan, triase untuk Emergency, dan lampiran. Tombol **Unduh PDF** memakai cetak browser, tombol **Bagikan** mengirim ringkasannya. Ditandai sebagai dokumen simulasi, bukan dokumen resmi.

**Reset demo** ada di strip kuning paling atas: satu ketukan kembali ke beranda dan menghapus tiket, pilihan, lampiran, survei, dan data tersimpan.

**Kontrol demo** (panel kiri di laptop, atau tombol "Kontrol demo" di HP): kecepatan 1x (waktu nyata), 10x, 30x, lewati tahap, buka mode keluarga, ulangi demo. Di 1x, linimasa sama persis dengan ETA; 10x dan 30x hanya memadatkan waktu.

### Teknis

- HTML, CSS, dan JavaScript statis di folder `site/`, tanpa build. Leaflet disertakan di `site/vendor/leaflet` (lisensi BSD-2).
- Semua "dinamis" disimulasikan dengan timer di browser, status disimpan di `localStorage` supaya tetap jalan saat halaman dimuat ulang.
- Rute derek memakai OSRM demo server kalau bisa diakses, dan jatuh ke rute sintetis kalau tidak.
- Deploy otomatis lewat GitHub Actions (`.github/workflows/pages.yml`) setiap ada perubahan di `site/` pada branch `main`.

Coba lokal: `npx serve site` lalu buka alamat yang muncul. GPS di browser hanya jalan di `https` atau `localhost`.
