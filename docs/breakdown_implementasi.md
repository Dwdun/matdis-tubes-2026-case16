# Breakdown Implementasi

Rujukan format: [standar_tag_dan_skenario.md](standar_tag_dan_skenario.md). Rujukan aturan: [aturan_kolaborasi.md](aturan_kolaborasi.md).

## 1. Sudah sampai mana

| Area | Status |
|---|---|
| Kerangka repo (folder, CI, template, stub) | Sudah, commit `3a9bf61` |
| Fishbone | Ada beberapa draf di `docs/fishbone/`. Yang paling dekat dengan "use case" adalah `usecase16tawon.drawio` (6 tulang, halaman Fishbone dan Skenario), **belum bertag** |
| Laporan (docx) | Bab I–III terisi. Bab IV baru graf 6 node dan tabel tracing masih placeholder |
| Data riset | Kliping berita, radius pembanding 2 sampai 4 m (leaflet Landkreis Northeim), dua paper pewarnaan dinamis. PDF masih di luar repo |
| Graf | **6 node**, target dosen minimal 20 |
| Kode | Seluruh modul masih stub (`core/`, `algorithms/`, `cases/`, `tracer/`, `visualizer/`) |
| Starter kit | **Tidak ada.** Antarmuka dirancang sendiri, dan 28 test lama tidak berlaku |
| GitHub | CODEOWNERS masih placeholder, branch protection belum diatur, pemetaan orang ke peran baru belum |

## 2. Revisi dosen dan penanganannya

| Revisi | Penanganan |
|---|---|
| Fishbone berupa use case yang menurunkan node | Kotak fishbone memakai format use case + tag, dibaca `fishbone_parser.py` |
| Node minimal 20 | Validasi parser menolak jika `kind=zone` kurang dari 20 |
| Tentukan jenis pewarnaan | **Scheduling dinamis** (lihat bagian 1 standar) |

## 3. Pembagian kerja per orang

Rincian tiap tugas (tujuan, langkah, hasil, kriteria selesai) ada di [tugas_per_orang.md](tugas_per_orang.md). Beban dibagi sekitar 23 poin per orang.

| Orang | Pekerjaan | Poin |
|---|---|---|
| **1** | Fixture mini, fishbone bertag, parser, loader, **denah 3D (`Scene3D`)** | 23 |
| **2** | **Graf 2D (`GraphView`) dan halaman web**, graf uji, tes integrasi, kliping, `ref/`, laporan bab 1, 2, 5 | 23 |
| **3** | Kelas dasar, DSATUR, model graf, urutan sesi, tracer, benchmark, README, inventaris data, laporan bab 3 | 24 |
| **4** | Greedy, runner, node dan peta, data bangunan OpenStreetMap, laporan bab 4 | 22 |

Tampilan web satu halaman dengan dua komponen yang menerima data sama: denah 3D (Orang 1) dan graf 2D (Orang 2). Halaman dan pengendalinya milik Orang 2. Kalau denah 3D bermasalah, graf 2D tetap menampilkan hasil penuh.

Fishbone hanya diedit Orang 1. Daftar node dan sisi datang dari Orang 4 (teks atau docx) lalu ditulis Orang 1 sebagai tag di fishbone. Setelan GitHub dikerjakan pemilik repo dan bukan tugas dalam daftar.

## 4. Urutan pengerjaan

Urutan menurut ketergantungan, tanpa tanggal.

| Tahap | Isi |
|---|---|
| **1. Kontrak dan data contoh** | Orang 1 membuat fixture mini. Orang 3 menulis kelas dasar dan trace contoh. Orang 4 menyerahkan daftar node dan titik acuan. Orang 2 menyiapkan kliping dan graf uji |
| **2. Modul paralel** | Parser, loader, model graf, Greedy, DSATUR, runner, graf 2D, denah 3D, dan halaman web dikerjakan bersamaan, masing-masing memakai fixture dan trace contoh |
| **3. Integrasi** | Fishbone nyata → parser → YAML → loader → model graf → runner → trace → tampilan. Lalu tes integrasi dan benchmark |
| **4. Penyelesaian** | Tabel laporan, screenshot, README, penggabungan laporan |

### Prioritas

| Wajib | Sebaiknya | Opsional |
|---|---|---|
| Minimal 20 node dari fishbone bertag, parser, loader, Greedy dan DSATUR valid, runner dinamis `local_repair`, trace JSON, graf 2D di halaman web | `full_recolor` sebagai pembanding, skenario S1/S2, graf uji, tabel metrik | Denah 3D dari bangunan OpenStreetMap, `node_trigger` dengan mode `neighbors`/`locked`, grafik perbandingan di tampilan web |

## 5. Hal yang belum jelas

### Perlu keputusan dosen

1. **Arti "dinamis".** Hanya edge bertambah saat event, atau node juga bertambah dan berkurang? Bagaimana `CONFLICT_NODE_TRIGGER` menyebar (radius, node dikunci, tetangga langsung)?
2. **Arti "fishbone berupa use case".** Interpretasi kami: tiap kotak adalah use case beserta tag yang menurunkan node dan sisi. Perlu dipastikan.
3. **Algoritma yang wajib.** Empat semuanya, atau sebagian?
4. **Apakah 20 node dihitung hanya node berwarna.** Asumsi kami: hazard dan tempat berlindung tidak dihitung.

### Perlu keputusan tim

5. **Starter kit.** *Sudah diputuskan:* tidak ada, jadi `coloring_base`, `ConflictModel`, dan registry dirancang sendiri.
6. **Nilai radius.** *Sudah diputuskan:* radius pertahanan sarang (±1 sampai 6 m, data pembanding) berbeda dari radius pengaruh yang dipakai model. Pada radius sekecil itu tidak ada zona yang terkena (zona terdekat ±18,6 m), jadi model memakai R = 42 m (S1), di celah antara Z07 dan Z09. S2 = 46 m sebagai what-if (usulan, belum ada di laporan).
7. **Definisi jalur sempit.** *Sudah diputuskan:* fungsional (jalur utama menuju tempat berlindung, satu kelompok sekaligus), bukan ambang lebar. Lebar hanya informasi pendukung.
8. **Pemetaan orang ke peran** dan username GitHub.
9. **Letak titik acuan koordinat.** *Sudah diputuskan:* satu titik lintang-bujur dari OpenStreetMap (`ref_lat`, `ref_lon`), dipilih Orang 4.

### Yang perlu dibereskan di laporan dan fishbone

- Bab IV: jumlah sisi tertulis 7 (S0) dan 9 (S1), padahal daftar `ES0` dan `ES1` masing-masing berisi 5 sisi.
- `ES1` tidak memuat sisi Aturan 1 padahal S1 seharusnya Aturan 1 + Aturan 2. Dua sisi dari tabel derajat (Z1–Z6, Z1–H1) tidak muncul di daftar sisi.
- Tabel derajat memasukkan **H1 (sarang) sebagai node**, padahal hazard bukan node. Z4 juga sekaligus menjadi T1 (tujuan), padahal tujuan bukan node yang diwarnai.
- Batasan 1.4 menyebut model tidak memperhitungkan radius bahaya, padahal S1 memakainya.
- Fishbone revisi menyebut "label sesi akademik" (sisa kasus sekolah).
- Penomoran bab ganda ("BAB III" muncul dua kali, "BAB IV METODOLOGI" berisi subbab 3.x).
- Tabel kliping menyebut IBTimes "tidak berhasil dimuat", padahal teks artikelnya sudah ada di tim.

## 6. Risiko

| Risiko | Cara menangani |
|---|---|
| Parser terhambat | Fixture YAML tulisan tangan tetap membuat algoritma dan GUI jalan. Parser menyusul |
| Konflik berkas draw.io | Satu penyunting dalam satu waktu (aturan kolaborasi, bagian 6) |
| Antarmuka berubah di tengah jalan | Antarmuka dibekukan lebih dulu; perubahan lewat permintaan penggabungan yang disetujui pemiliknya |
