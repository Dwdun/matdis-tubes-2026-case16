# Rancangan Isi Slide PPT & Alur Presentasi ETS (Case 16)

- **Judul Tubes (≤10 kata)**: *Penjadwalan Evakuasi Serangan Tawon Redhill dengan Pewarnaan Graf Dinamis*
- **Domain Graf**: *Graph Coloring* (`Greedy Sequential Coloring` vs `DSATUR`, kebijakan `local_repair` vs `full_recolor`)
- **Durasi Target**: **30–40 menit** (~37,5 menit)
- **Format Judul YouTube**: `[MDL2026_2{ABCD}_D4_2025]_ETS_{NIM1}_{NIM2}_{NIM3}_{NIM4} - Penjadwalan Evakuasi Serangan Tawon Redhill dengan Pewarnaan Graf Dinamis`

---

## 1. Pembagian Peran Tim & Porsi Waktu

| Anggota | Peran Teknis di Repo | Bagian Presentasi | Slide | Estimasi |
|---|---|---|---|---|
| **Orang 2** | `GraphView` 2D, Web UI, Tes Integrasi, Kliping, Bab 1, 2, 5 | Bagian 1 (Validasi Isu Nyata) + Bagian 5 (Batasan, Temuan, Future Works) + Pembuka/Penutup | 1, 2, 14, 15, 16 | ~8,0 mnt |
| **Muhammad Faqih Shiam** (`251524023`) | Fishbone bertag, Parser, Loader, & Denah 3D (`Scene3D`) | Bagian 1 (Fishbone → Graf) + Bagian 4 (Benchmark, Analisis Kritis & **Live Demo Web 2D/3D**) + Refleksi | 3, 11, 12, 13, 16 | ~10,5 mnt |
| **Orang 4** | Greedy, Runner, Node & Peta, OSM Bangunan, Bab 4 | Bagian 2 (Pemodelan Graf 24 Zona, Aturan Konflik, Data OSM) + Bagian 3 (Abstraksi Greedy) + Refleksi | 4, 5, 6, 7, 16 | ~11,0 mnt |
| **Orang 3** | Base Class, DSATUR, Model Graf, Urutan Sesi, Tracer, Benchmark, Bab 3 | Bagian 3 (Abstraksi DSATUR, `local_repair` vs `full_recolor`, Urutan Sesi, Pipeline I-P-O) + Refleksi | 8, 9, 10, 16 | ~8,0 mnt |

---

## 2. Daftar Timestamp / Chapter Video

```text
00:00 Pembukaan & Validasi Isu Nyata Redhill Market (Orang 2)
03:30 Analisis Akar Masalah: Diagram Fishbone Ishikawa (Faqih)
06:00 Pemodelan Graf 24 Zona, Aturan Konflik, & Data Spasial OSM (Orang 4)
14:30 Abstraksi Algoritma: Greedy vs DSATUR & Pipeline I-P-O (Orang 4 & Orang 3)
24:30 Eksperimen Komparasi Benchmark & Live Demo Web 2D/3D (Faqih)
32:30 Batasan, Temuan Utama, Future Works, & Refleksi Tim (Orang 2 & Semua)
```

---

## 3. Konten Rinci per Slide (16 Slide)

### Bagian 1: Isu Kontemporer & Analisis Akar Masalah

- **Slide 1 — Cover & Tim (Orang 2)**
  - Judul Tubes (≤10 kata), kelas, daftar nama & NIM seluruh anggota.
- **Slide 2 — Validasi Isu Nyata & Urgensi (Orang 2)**
  - **Tangkapan layar & tautan berita**: *The Straits Times*, *Mothership*, *The Star*, *MustShareNews* (11–13 Jul 2026).
  - **Fakta kunci**: Jumat, 10 Juli 2026 (~13.00–13.30), sarang tawon pada pohon di jalur pejalan kaki antara Block 78 Redhill Lane dan SPBU Shell dekat Redhill Market, Singapura; **4 korban tersengat** dibawa ke Singapore General Hospital (SGH); area dipagari (*cordoned off*) oleh Tanjong Pagar Town Council & SCDF lalu sarang diangkat kontraktor hama.
  - **Urgensi**: Jalur akses padat penghubung blok hunian dan fasilitas umum → evakuasi serentak memicu penumpukan di koridor sempit dan area sekitar sarang.
- **Slide 3 — Diagram Fishbone Ishikawa (Faqih)**
  - Tampilkan gambar `docs/fishbone/usecase16tawon-Fishbone.drawio.png`.
  - 6 tulang utama (*Keberadaan Sarang*, *Kondisi Lingkungan*, *Fasilitas dan Akses*, *Manusia*, *Informasi dan Peringatan*, *Penanganan Awal*) dengan pemisahan warna: **kotak biru = fakta berita**, **kotak jingga = asumsi pemodelan**.
  - Soroti 2 akar masalah yang dimodelkan ke graf: penyempitan jalur akses & perluasan zona bahaya di sekitar `H01`.
  - Diagram bertag (`#node`, `#edge`, `#meta`) langsung di-parse otomatis menjadi skenario YAML.

### Bagian 2: Pemodelan Graf, Skala Target, & Justifikasi Aturan

- **Slide 4 — Transformasi ke Komponen Graf & Peta Redhill (Orang 4)**
  - Jenis graf: **Tak berarah, tak berbobot** (*conflict graph*) $G = (V, E)$.
  - **Vertex ($V$)**: **24 zona pejalan kaki** (`Z01`–`Z16`, `Z18`–`Z25`) — memenuhi syarat ≥10–15 simpul untuk Graph Coloring. `H01` = acuan jarak sarang; `T01` (Redhill Market) = titik aman (tidak diwarnai).
  - **Edge ($E$)**: Menghubungkan dua zona yang **tidak boleh dievakuasi pada sesi yang sama**.
  - **Warna**: Label sesi/gelombang evakuasi (`#1`, `#2`, dst.).
- **Slide 5 — Aturan Konflik & Skenario S0, S1, S2 (Orang 4)**
  - **Aturan 1 (`S0` — Kondisi Tenang)**: Konflik jalur sempit tetap → **21 sisi**.
  - **Aturan 2 (`S1` & `S2` — Gangguan Sarang)**: Semua zona dalam radius $R$ dari `H01` membentuk **klik konflik tambahan**.
    - `S1` (`R = 42 m`): **34 sisi**.
    - `S2` (`R = 46 m`, uji sensitivitas): **44 sisi**.
- **Slide 6 — Justifikasi Spasial OSM & Fakta vs Asumsi (Orang 4)**
  - Koordinat simpul dan poligon bangunan diambil dari OpenStreetMap (`osm_redhill.json`), dikonversi ke skala meter riil dari titik acuan Redhill Market.
  - Transparansi asumsi: pembagian 24 zona serta radius `42 m` / `46 m` adalah parameter simulasi (bukan angka berita resmi).

### Bagian 3: Abstraksi Algoritma & Arsitektur Pipeline *(tanpa membaca kode baris per baris)*

- **Slide 7 — Algoritma Dasar: Greedy Sequential Coloring (Orang 4)**
  - Mengiterasi simpul sesuai urutan statis yang diberikan, lalu memilih bilangan bulat warna terkecil yang belum dipakai tetangganya.
  - Cepat dan sederhana, namun hasil jumlah warna sangat sensitif terhadap urutan simpul.
- **Slide 8 — Algoritma Lanjut: DSATUR (Orang 3)**
  - Memilih simpul belum berwarna secara dinamis berdasarkan **derajat saturasi tertinggi** (jumlah warna berbeda pada tetangganya); jika seri, pilih derajat graf terbesar.
  - Menangani simpul dengan ruang pilihan paling sempit lebih dulu sehingga lebih tahan terhadap graf menjebak.
- **Slide 9 — Kebijakan Pembaruan Dinamis & Urutan Sesi (Orang 3)**
  - **`full_recolor`**: Mewarnai ulang seluruh 24 simpul dari nol saat gangguan terjadi.
  - **`local_repair`**: Hanya mencabut & mewarnai ulang zona yang terdampak konflik baru → menjaga stabilitas jadwal.
  - **Urutan sesi**: Sesi yang memuat zona terdekat ke `H01` (`Z25` 18,5 m; `Z01` 19,2 m) dijadwalkan berangkat lebih dulu (`#1`).
- **Slide 10 — Arsitektur Pipeline Input – Proses – Output (Orang 3)**
  - **Input**: Fishbone `.drawio` bertag → parser YAML + `ConflictModel` (*adjacency list*).
  - **Proses**: Runner mengeksekusi Greedy & DSATUR pada `S0`, `S1`, `S2` dengan kebijakan `local_repair` & `full_recolor`.
  - **Output**: Trace JSON (jumlah sesi, `recolored`, waktu komputasi, validitas) → visualisasi 2D & 3D.

### Bagian 4: Eksperimen Komparasi & Simulasi Graf Dinamis

- **Slide 11 — Tabel Hasil Benchmark Kasus Utama Redhill Market (Faqih)**

| Skenario | Algoritma | Kebijakan | Jumlah Warna | Zona Berubah (`recolored`) | Waktu (`ms`) | Valid |
|---|---|---|---:|---:|---:|---|
| `S0` (21 sisi) | Greedy | `local_repair` / `full_recolor` | 3 | 0 / 0 | 0,132 / 0,150 | Ya |
| `S0` (21 sisi) | DSATUR | `local_repair` / `full_recolor` | 3 | 0 / 0 | 0,713 / 0,856 | Ya |
| `S1` (`R=42m`, 34 sisi) | Greedy | `local_repair` / `full_recolor` | 6 | **4** / 9 | 0,144 / 0,197 | Ya |
| `S1` (`R=42m`, 34 sisi) | DSATUR | `local_repair` / `full_recolor` | 6 | **4** / 13 | 0,206 / 0,810 | Ya |
| `S2` (`R=46m`, 44 sisi) | Greedy | `local_repair` / `full_recolor` | 8 | **6** / 15 | 0,145 / 0,172 | Ya |
| `S2` (`R=46m`, 44 sisi) | DSATUR | `local_repair` / `full_recolor` | 8 | **6** / 20 | 0,205 / 1,007 | Ya |

- **Slide 12 — Analisis Kritis: Overkill vs Optimal & Graf Uji `cases/benchmarks/` (Faqih)**
  - Pada graf 24 simpul Redhill, jumlah warna Greedy dan DSATUR sama karena langsung dikunci batas bawah klik ($\omega$: 3, 6, 8), sehingga Greedy unggul tipis di waktu (<0,2 ms vs ≤1,0 ms).
  - Pada graf pembanding di `cases/benchmarks/`:
    - `onboarding_5node.yaml` (segitiga + cabang): sama-sama **3 warna** ($\omega(G)=3$).
    - `ujian_menjebak.yaml` (bipartit $K_{3,3}-M$): Greedy **3 warna** vs DSATUR **2 warna (optimal)**.
    - `random_20node_seed42.yaml` (20 simpul acak): Greedy **4 warna** vs DSATUR **3 warna**.
  - `local_repair` jauh lebih stabil: hanya mengubah **4 zona** (`S1`) dan **6 zona** (`S2`), dibanding 9–20 zona pada `full_recolor`.
- **Slide 13 — Live Demo Web 2D & 3D Interaktif (Faqih)**
  - Tunjukkan dropdown 4 kombinasi (`DSATUR`/`Greedy` × `Local Repair`/`Full Recolor`) dan panel perbandingan langsung **DSATUR vs Greedy** (`compareBox`) di web utama (`index.html`).
  - Tunjukkan perbedaan urutan pewarnaan simpul asli pada **Graf 2D (`GraphView`)**.
  - Beralih ke **Simulasi 3D (`Scene3D`)**: bandingkan `S0` (tenang, 3 sesi) → `S1` (`R=42m`, 6 gelombang) / `S2` (`R=46m`, 8 gelombang), dengan gelombang berangkat berurutan dari zona terdekat sarang menuju `T01` dan highlight tag aktif per sesi.

### Bagian 5: Batasan, Temuan Utama, & Pengembangan

- **Slide 14 — Batasan Penelitian (Orang 2)**
  - Radius `42 m` & `46 m` adalah asumsi simulasi, bukan jarak biologis tawon.
  - Durasi tiap sesi dianggap seragam; kapasitas fisik jalan & jumlah warga per zona belum dimodelkan.
  - Jarak diukur ke titik pusat zona; tinggi bangunan 3D merupakan estimasi OSM.
- **Slide 15 — Temuan Utama & Rencana Tindak Lanjut (Orang 2)**
  - **Temuan**: `local_repair` menjaga stabilitas jadwal saat gangguan tanpa menambah jumlah warna melebihi batas klik, sementara DSATUR unggul pada graf uji yang sensitif terhadap urutan simpul.
  - **Future Works**: Integrasi data kepadatan/lalu lintas real-time, pengembangan ke *Weighted / Capacitated Graph Coloring*, dan eksplorasi metaheuristik (*Tabu Search*) untuk skala kota.
- **Slide 16 — Penutup & Refleksi Peran Tim (Semua · ~15–20 detik/orang)**
  - Setiap anggota menyampaikan ringkas kontribusi utama & pembelajaran proyek, ditutup salam penutup oleh Orang 2.

