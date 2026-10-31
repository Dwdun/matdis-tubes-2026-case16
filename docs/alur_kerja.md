# Alur Kerja dari Awal sampai Akhir

Gambaran urutan dan sambungan antar tugas. Angka dalam kurung adalah nomor tugas di [tugas_per_orang.md](tugas_per_orang.md). Tanpa tanggal, urutan hanya menurut ketergantungan.

## Pohon alur

```
A. DATA DASAR
│
├── Orang 4: daftar node ........................... docs/model/daftar_node_v1.md        (4.3)
│     ├── tandai 27 jalur: sempit atau lebar ........ (4.5)
│     ├── titik acuan + lintang-bujur zona, T01, H01  (4.4)
│     └── skrip osm_to_meters ───────────────► posisi tiap zona dalam meter (pos)       (4.4, 4.6)
│
├── Orang 4: data bangunan OpenStreetMap ........... docs/model/osm_redhill.json        (4.6)
├── Orang 3: inventaris data (radius, step t, batas sempit)  docs/riset/inventaris_data.md   (3.10)
├── Orang 2: kliping berita ........................ docs/riset/kliping_berita.md       (2.5)
└── Orang 2: rapikan folder rujukan ................ ref/README.md                      (2.6)
        │
        ▼
B. FISHBONE (Orang 1)
│
├── fixture mini (contoh kecil untuk semua orang) .. cases/fixtures/mini.*              (1.1)
├── kerangka fishbone bertag: #meta #rule #hazard #event #scenario                      (1.2)
├── tambah #node dan #edge dari daftar Orang 4 ..... fishbone lengkap (≥20 node)        (1.3)
└── ekspor gambar ................................... docs/fishbone/*.png                (1.4)
        │
        ▼
C. PARSER DAN LOADER (Orang 1)
│
├── parser: fishbone.drawio ──► YAML skenario ....... cases/scenarios/case_16_tawon_vespa.yaml   (1.5)
│       (cek: ≥20 zona, ID unik, jalur sempit jadi konflik, jalur lebar tidak)
└── loader: YAML ──► objek skenario ................. cases/scenario_loader.py          (1.6)
        │
        ▼
D. MODEL, ALGORITMA, JADWAL
│
├── trace contoh tulisan tangan (Orang 3), supaya tampilan bisa mulai lebih awal .. (3.6)
├── kelas dasar pewarnaan + pemeriksa valid (Orang 3) ............................. (3.1)
│     ├── DSATUR + warnai ulang (Orang 3) ........................................ (3.2)
│     └── Greedy + warnai ulang (Orang 4) ........................................ (4.1)
├── model graf: graf awal dari jalur sempit; event radius menambah sisi (Orang 3) (3.3)
├── runner dinamis: step demi step, event, perbaikan lokal atau hitung ulang (Orang 4)  (4.2)
├── urutan sesi: yang memuat zona terdekat sarang dulu (Orang 3) ................. (3.4)
└── tracer: tulis hasil tiap step ──► output/*.json (Orang 3) .................... (3.5)
        │
        ▼
E. TAMPILAN WEB
│
├── graf 2D (Orang 2) ............................ visualizer/static/graphview.js     (2.1)
├── denah 3D dengan bangunan OpenStreetMap (Orang 1) .. visualizer/static/scene3d.js (1.7)
└── halaman web: pilih skenario/algoritma, putar, metrik (Orang 2) ................ (2.2)
        │
        ▼
F. VERIFIKASI DAN HASIL
│
├── graf uji: membuat Greedy dan DSATUR berbeda (Orang 2) ......................... (2.3)
├── benchmark: jalankan semua skenario dan graf uji (Orang 3) ..................... (3.7)
└── tes integrasi: fishbone sampai trace (Orang 2) ................................ (2.4)
        │
        ▼
G. LAPORAN DAN PENYELESAIAN
│
├── bab 1 dan 2 (Orang 2) ........................................................ (2.7)
├── bab 3 landasan teori (Orang 3) ............................................... (3.11)
├── bab 4 graf dan peta (Orang 4) ................................................ (4.7)
├── bab 5 hasil dan keterbatasan (Orang 2) ....................................... (2.8)
├── tracing manual Greedy (Orang 4) dan DSATUR (Orang 3) ........................ (4.7, 3.9)
└── README + screenshot (Orang 3) ................................................. (3.8)
```

## Alur data dalam satu baris

```
daftar node + jalur + posisi ─► fishbone bertag ─► parser ─► YAML ─► model graf ─► runner ─► trace JSON ─► tampilan 2D + 3D
        (Orang 4)                  (Orang 1)       (Orang 1)          (Orang 3)    (Orang 4)    (Orang 3)    (Orang 1, 2)
```

## Siapa menunggu siapa

| Pekerjaan | Menunggu |
|---|---|
| Fishbone lengkap (1.3) | Daftar node dengan posisi dan tanda sempit atau lebar (Orang 4) |
| Parser (1.5) | Fixture mini (1.1) saja untuk mulai, fishbone lengkap untuk hasil nyata |
| Model graf (3.3) | Fixture mini (1.1) saja |
| Runner (4.2) | Kelas dasar (3.1), DSATUR (3.2), Greedy (4.1), model graf (3.3) |
| Graf 2D dan denah 3D | Trace contoh (3.6) untuk mulai, trace nyata untuk hasil akhir |
| Denah 3D nyata | Data bangunan (4.6) dan titik acuan (4.4) |
| Tes integrasi (2.4) | Hampir semua modul |
| Bab hasil (2.8) | Benchmark (3.7) |

Fixture mini dan trace contoh adalah data contoh tulisan tangan. Dengan keduanya, parser, model graf, algoritma, dan kedua tampilan bisa dikerjakan bersamaan sebelum data nyata siap.
