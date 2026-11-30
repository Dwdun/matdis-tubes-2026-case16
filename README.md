# Matdis TUBES 2026 – Case 16

Simulasi dan perbandingan algoritma pewarnaan graf **Greedy** dan **DSATUR** untuk penjadwalan evakuasi bergelombang pada kasus serangan hornet di sekitar Redhill Market, Singapura.

Proyek ini dibuat untuk memenuhi Tugas Besar Matematika Diskrit Lanjut.

## 1. Gambaran Kasus

Kasus yang digunakan adalah simulasi penjadwalan evakuasi pada beberapa zona di sekitar Redhill Market.

Permasalahan dimodelkan menggunakan teori graf dengan ketentuan:

- **Simpul (vertex):** mewakili zona atau area evakuasi.
- **Sisi (edge):** menunjukkan hubungan konflik antarzona.
- **Warna (color):** mewakili sesi atau gelombang evakuasi.
- **Hazard:** mewakili lokasi sarang hornet.
- **Goal node:** mewakili tujuan atau tempat berlindung.

Dua zona yang memiliki konflik tidak boleh mendapatkan warna yang sama karena tidak boleh dijadwalkan pada sesi evakuasi yang sama.

Tujuan proyek adalah membandingkan algoritma Greedy dan DSATUR dalam menghasilkan pewarnaan graf yang valid, termasuk ketika konflik baru muncul akibat perubahan kondisi bahaya.

## 2. Algoritma dan Metode

Proyek menggunakan dua algoritma pewarnaan graf:

### Greedy Sequential Coloring

Memberikan warna kepada simpul secara berurutan berdasarkan ID simpul. Setiap simpul memperoleh warna terkecil yang belum digunakan oleh tetangganya.

### DSATUR

Memilih simpul berdasarkan nilai saturasi terbesar, yaitu jumlah warna berbeda yang digunakan oleh tetangganya. Jika terdapat nilai yang sama, pemilihan dilanjutkan berdasarkan derajat simpul dan ID simpul.

### Dynamic Graph Coloring

Ketika event menambahkan sisi konflik baru, proyek menyediakan dua kebijakan:

- `local_repair`: memperbaiki pewarnaan pada simpul yang mengalami konflik tanpa mewarnai ulang seluruh graf.
- `full_recolor`: melakukan pewarnaan ulang pada seluruh graf.

### Order Policy

Urutan sesi evakuasi ditentukan dengan mempertimbangkan jarak zona terhadap hazard.

## 3. Teknologi dan Dependencies

Proyek menggunakan:

- Python
- PyYAML (`pyyaml`)
- NetworkX (`networkx`)
- Matplotlib (`matplotlib`)
- Pytest (`pytest`)
- HTML, CSS, dan JavaScript untuk visualisasi web

## 4. Instalasi

Pastikan Python sudah terpasang.

Clone repository:

```bash
git clone https://github.com/Dwdun/matdis-tubes-2026-case16.git
cd matdis-tubes-2026-case16
```

Buat virtual environment:

```bash
python -m venv .venv
```

Aktifkan virtual environment.

Untuk Git Bash:

```bash
source .venv/Scripts/activate
```

Untuk Windows PowerShell:

```powershell
.venv\Scripts\Activate.ps1
```

Pasang seluruh dependencies:

```bash
pip install -r requirements.txt
```

## 5. Menjalankan Program

### A. Menjalankan Visualisasi Web

Jalankan server dari direktori utama repository:

```bash
python -m visualizer.app
```

Setelah server berjalan, buka alamat berikut melalui browser:

```text
http://127.0.0.1:8000
```

Untuk menghentikan server, tekan `Ctrl + C` pada terminal.

Atau

Visualisasi proyek dapat diakses secara langsung melalui browser menggunakan GitHub Pages:

https://dwdun.github.io/matdis-tubes-2026-case16/

Pengguna dapat melihat simulasi pewarnaan graf, jadwal sesi evakuasi, dan perbandingan algoritma melalui halaman web tersebut.

### B. Menjalankan Fishbone Parser

Parser digunakan untuk mengubah diagram fishbone `.drawio` menjadi berkas skenario YAML.

Contoh perintah:

```bash
python -m cases.fishbone_parser docs/fishbone/case16_usecase_tagged.drawio output/case16_generated.yaml
```

Terdapat opsi untuk menentukan jumlah minimum zona:

```bash
python -m cases.fishbone_parser docs/fishbone/case16_usecase_tagged.drawio output/case16_generated.yaml --min-zones 20
```

### C. Menjalankan Benchmark

Benchmark digunakan untuk membandingkan algoritma Greedy dan DSATUR pada graf kasus utama serta graf uji.

Jalankan:

```bash
python -m scripts.benchmark --repeat 5
```

Hasil benchmark ditampilkan pada terminal dan disimpan dalam:

```text
output/benchmark.md
```

Untuk melihat pilihan parameter benchmark:

```bash
python -m scripts.benchmark --help
```

Beberapa parameter yang tersedia:

- `--repeat`: jumlah pengulangan pengukuran.
- `--scenario-file`: menentukan berkas skenario.
- `--benchmarks-dir`: menentukan direktori graf uji.
- `--output`: menentukan lokasi hasil benchmark.
- `--policy`: memilih kebijakan `local_repair` atau `full_recolor`.

## 6. Menjalankan Pengujian

Proyek menggunakan Pytest untuk menjalankan pengujian otomatis.

Jalankan seluruh pengujian dengan:

```bash
python -m pytest -q
```

Untuk menjalankan pengujian secara lebih terperinci:

```bash
python -m pytest -v
```

## 7. Struktur Repository

```text
matdis-tubes-2026-case16/
│
├── algorithms/
│   ├── coloring/
│   │   ├── dsatur.py
│   │   ├── greedy_coloring.py
│   │   └── order_policy.py
│   └── registry.py
│
├── cases/
│   ├── benchmarks/
│   ├── fixtures/
│   ├── scenarios/
│   ├── fishbone_parser.py
│   └── scenario_loader.py
│
├── config/
│
├── core/
│   ├── coloring_base.py
│   ├── coloring_runner.py
│   └── conflict_model.py
│
├── docs/
│   ├── fishbone/
│   ├── laporan/
│   ├── model/
│   └── riset/
│
├── scripts/
│   ├── benchmark.py
│   └── osm_to_meters.py
│
├── tests/
│
├── tracer/
│   └── exporter.py
│
├── visualizer/
│   ├── app.py
│   └── static/
│
├── output/
├── requirements.txt
├── pytest.ini
└── README.md
```

## 8. Dokumentasi dan Hasil

Dokumentasi tambahan dapat ditemukan pada direktori `docs/`, di antaranya:

- `docs/laporan/`: laporan tugas besar.
- `docs/riset/`: inventaris data dan hasil riset.
- `docs/model/`: data node, peta, dan model graf.
- `docs/tugas_per_orang.md`: pembagian pekerjaan anggota kelompok.
- `docs/aturan_kolaborasi.md`: aturan kolaborasi pengembangan proyek.

Hasil benchmark dan trace yang dihasilkan program disimpan dalam direktori `output/`.

Direktori tersebut digunakan untuk menyimpan hasil eksekusi dan tidak perlu dimasukkan ke repository Git.

## 9. Tujuan Akhir Proyek

Proyek ini diharapkan dapat menunjukkan penerapan teori graf dan graph coloring untuk menyelesaikan masalah penjadwalan evakuasi.

Melalui perbandingan Greedy dan DSATUR, proyek mengevaluasi jumlah warna yang digunakan, perubahan warna simpul, waktu eksekusi, dan validitas hasil pewarnaan pada kondisi graf yang dinamis.