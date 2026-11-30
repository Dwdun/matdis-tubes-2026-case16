# Tracing Manual Algoritma DSATUR – Tugas Orang 3

## 1. Tujuan dan ruang lingkup

Dokumen ini memuat tracing pemilihan simpul dan pemberian warna menggunakan algoritma DSATUR pada satu graf kasus utama dan tiga graf uji yang tersedia di repository. Setiap tabel dibandingkan dengan hasil `DSATUR.color()` dari implementasi proyek.

Tracing graf kasus menggunakan skenario **S1 (R = 42 m)** setelah event hazard diterapkan, sedangkan ketiga graf uji ditelusuri pada **S0** (graf konflik awal tanpa event). Seluruh tracing adalah pewarnaan penuh (*full coloring*), bukan proses `local_repair` setelah perubahan graf.

## 2. Aturan DSATUR yang digunakan

Pada setiap langkah, DSATUR memilih satu simpul yang belum diwarnai berdasarkan prioritas berikut:

1. **Saturasi terbesar**: banyaknya warna berbeda yang sudah dipakai tetangga yang telah diwarnai.
2. **Derajat sisa terbesar** jika saturasi sama: banyaknya tetangga yang masih belum diwarnai.
3. **ID simpul terkecil** jika saturasi dan derajat sisa masih sama (urutan leksikografis).

Setelah simpul dipilih, simpul memperoleh bilangan warna positif terkecil yang belum digunakan oleh tetangganya yang sudah diwarnai. Warna terlarang pada tabel adalah himpunan warna tetangga terwarnai tepat sebelum langkah tersebut.

## 3. Ringkasan graf dan skenario

| Graf | File data | Skenario | Simpul zona | Sisi konflik | Warna DSATUR |
|---|---|---:|---:|---:|---:|
| Redhill Market – S1 (R = 42 m) | `cases/scenarios/case_16_tawon_vespa.yaml` | S1 | 24 | 34 | 6 |
| Ujian Menjebak – S0 | `cases/benchmarks/ujian_menjebak.yaml` | S0 | 6 | 6 | 2 |
| Graf Contoh Onboarding (5 Node) – S0 | `cases/benchmarks/onboarding_5node.yaml` | S0 | 5 | 5 | 3 |
| Graf Acak 20 Node (seed 42) – S0 | `cases/benchmarks/random_20node_seed42.yaml` | S0 | 20 | 30 | 3 |

### 3.1 Rincian event graf kasus S1

Graf awal S0 memiliki **24 simpul zona** dan **21 sisi konflik**. Pada S1, event `EV1` menggunakan radius 42 m dari hazard `H01`. Zona yang berada di dalam radius adalah: Z01, Z02, Z06, Z07, Z08, Z25.

Event menambahkan **13 sisi baru**, sehingga graf akhir S1 memiliki **34 sisi konflik**. Daftar sisi baru: Z01–Z02, Z01–Z06, Z01–Z07, Z01–Z08, Z01–Z25, Z02–Z06, Z02–Z07, Z02–Z08, Z02–Z25, Z06–Z07, Z06–Z08, Z06–Z25, Z08–Z25.

## 4. Tabel tracing manual

### 4.1 Redhill Market – S1 (R = 42 m)

| Langkah | Simpul dipilih | Saturasi | Derajat sisa | Warna terlarang | Warna diberikan | Alasan pemilihan dan pewarnaan |
|---:|---|---:|---:|---|---:|---|
| 1 | Z02 | 0 | 7 | — | 1 | Saturasi 0 tertinggi; kandidat seri: Z01, Z02, Z03, Z04, Z05, Z06, Z07, Z08, Z09, Z10, Z11, Z12, Z13, Z14, Z15, Z16, Z18, Z19, Z20, Z21, Z22, Z23, Z24, Z25. Derajat sisa maksimum 7; masih seri antara Z02, Z08 sehingga dipilih Z02 karena ID terkecil. Warna terlarang: tidak ada; warna terkecil yang tersedia: 1. |
| 2 | Z08 | 1 | 6 | 1 | 2 | Saturasi 1 tertinggi; kandidat seri: Z01, Z03, Z04, Z06, Z07, Z08, Z25. Derajat sisa maksimum 6 memilih Z08. Warna terlarang: 1; warna terkecil yang tersedia: 2. |
| 3 | Z06 | 2 | 4 | 1, 2 | 3 | Saturasi 2 tertinggi; kandidat seri: Z01, Z06, Z07, Z25. Derajat sisa maksimum 4; masih seri antara Z06, Z07 sehingga dipilih Z06 karena ID terkecil. Warna terlarang: 1, 2; warna terkecil yang tersedia: 3. |
| 4 | Z07 | 3 | 3 | 1, 2, 3 | 4 | Saturasi 3 tertinggi; kandidat seri: Z01, Z07, Z25. Derajat sisa maksimum 3 memilih Z07. Warna terlarang: 1, 2, 3; warna terkecil yang tersedia: 4. |
| 5 | Z01 | 4 | 1 | 1, 2, 3, 4 | 5 | Saturasi 4 tertinggi; kandidat seri: Z01, Z25. Derajat sisa maksimum 1; masih seri antara Z01, Z25 sehingga dipilih Z01 karena ID terkecil. Warna terlarang: 1, 2, 3, 4; warna terkecil yang tersedia: 5. |
| 6 | Z25 | 5 | 0 | 1, 2, 3, 4, 5 | 6 | Saturasi 5 tertinggi (kandidat tunggal). Derajat sisa simpul Z25 adalah 0. Warna terlarang: 1, 2, 3, 4, 5; warna terkecil yang tersedia: 6. |
| 7 | Z04 | 2 | 1 | 1, 3 | 2 | Saturasi 2 tertinggi (kandidat tunggal). Derajat sisa simpul Z04 adalah 1. Warna terlarang: 1, 3; warna terkecil yang tersedia: 2. |
| 8 | Z23 | 1 | 2 | 4 | 1 | Saturasi 1 tertinggi; kandidat seri: Z03, Z05, Z09, Z22, Z23. Derajat sisa maksimum 2 memilih Z23. Warna terlarang: 4; warna terkecil yang tersedia: 1. |
| 9 | Z03 | 1 | 1 | 1 | 2 | Saturasi 1 tertinggi; kandidat seri: Z03, Z05, Z09, Z21, Z22, Z24. Derajat sisa maksimum 1; masih seri antara Z03, Z05, Z09, Z21, Z24 sehingga dipilih Z03 karena ID terkecil. Warna terlarang: 1; warna terkecil yang tersedia: 2. |
| 10 | Z09 | 1 | 1 | 2 | 1 | Saturasi 1 tertinggi; kandidat seri: Z05, Z09, Z21, Z22, Z24. Derajat sisa maksimum 1; masih seri antara Z09, Z21, Z24 sehingga dipilih Z09 karena ID terkecil. Warna terlarang: 2; warna terkecil yang tersedia: 1. |
| 11 | Z10 | 1 | 1 | 1 | 2 | Saturasi 1 tertinggi; kandidat seri: Z05, Z10, Z21, Z22, Z24. Derajat sisa maksimum 1; masih seri antara Z10, Z21, Z24 sehingga dipilih Z10 karena ID terkecil. Warna terlarang: 1; warna terkecil yang tersedia: 2. |
| 12 | Z13 | 1 | 1 | 2 | 1 | Saturasi 1 tertinggi; kandidat seri: Z05, Z13, Z21, Z22, Z24. Derajat sisa maksimum 1; masih seri antara Z13, Z21, Z24 sehingga dipilih Z13 karena ID terkecil. Warna terlarang: 2; warna terkecil yang tersedia: 1. |
| 13 | Z14 | 1 | 2 | 1 | 2 | Saturasi 1 tertinggi; kandidat seri: Z05, Z14, Z21, Z22, Z24. Derajat sisa maksimum 2 memilih Z14. Warna terlarang: 1; warna terkecil yang tersedia: 2. |
| 14 | Z15 | 1 | 2 | 2 | 1 | Saturasi 1 tertinggi; kandidat seri: Z05, Z15, Z18, Z21, Z22, Z24. Derajat sisa maksimum 2 memilih Z15. Warna terlarang: 2; warna terkecil yang tersedia: 1. |
| 15 | Z18 | 2 | 0 | 1, 2 | 3 | Saturasi 2 tertinggi (kandidat tunggal). Derajat sisa simpul Z18 adalah 0. Warna terlarang: 1, 2; warna terkecil yang tersedia: 3. |
| 16 | Z21 | 1 | 1 | 1 | 2 | Saturasi 1 tertinggi; kandidat seri: Z05, Z16, Z21, Z22, Z24. Derajat sisa maksimum 1; masih seri antara Z21, Z24 sehingga dipilih Z21 karena ID terkecil. Warna terlarang: 1; warna terkecil yang tersedia: 2. |
| 17 | Z24 | 1 | 1 | 1 | 2 | Saturasi 1 tertinggi; kandidat seri: Z05, Z16, Z19, Z22, Z24. Derajat sisa maksimum 1 memilih Z24. Warna terlarang: 1; warna terkecil yang tersedia: 2. |
| 18 | Z05 | 1 | 0 | 2 | 1 | Saturasi 1 tertinggi; kandidat seri: Z05, Z16, Z19, Z20, Z22. Derajat sisa maksimum 0; masih seri antara Z05, Z16, Z19, Z20, Z22 sehingga dipilih Z05 karena ID terkecil. Warna terlarang: 2; warna terkecil yang tersedia: 1. |
| 19 | Z16 | 1 | 0 | 1 | 2 | Saturasi 1 tertinggi; kandidat seri: Z16, Z19, Z20, Z22. Derajat sisa maksimum 0; masih seri antara Z16, Z19, Z20, Z22 sehingga dipilih Z16 karena ID terkecil. Warna terlarang: 1; warna terkecil yang tersedia: 2. |
| 20 | Z19 | 1 | 0 | 2 | 1 | Saturasi 1 tertinggi; kandidat seri: Z19, Z20, Z22. Derajat sisa maksimum 0; masih seri antara Z19, Z20, Z22 sehingga dipilih Z19 karena ID terkecil. Warna terlarang: 2; warna terkecil yang tersedia: 1. |
| 21 | Z20 | 1 | 0 | 2 | 1 | Saturasi 1 tertinggi; kandidat seri: Z20, Z22. Derajat sisa maksimum 0; masih seri antara Z20, Z22 sehingga dipilih Z20 karena ID terkecil. Warna terlarang: 2; warna terkecil yang tersedia: 1. |
| 22 | Z22 | 1 | 0 | 2 | 1 | Saturasi 1 tertinggi (kandidat tunggal). Derajat sisa simpul Z22 adalah 0. Warna terlarang: 2; warna terkecil yang tersedia: 1. |
| 23 | Z11 | 0 | 0 | — | 1 | Saturasi 0 tertinggi; kandidat seri: Z11, Z12. Derajat sisa maksimum 0; masih seri antara Z11, Z12 sehingga dipilih Z11 karena ID terkecil. Warna terlarang: tidak ada; warna terkecil yang tersedia: 1. |
| 24 | Z12 | 0 | 0 | — | 1 | Saturasi 0 tertinggi (kandidat tunggal). Derajat sisa simpul Z12 adalah 0. Warna terlarang: tidak ada; warna terkecil yang tersedia: 1. |

**Hasil pengelompokan warna:**

| Warna | Simpul |
|---:|---|
| 1 | Z02, Z05, Z09, Z11, Z12, Z13, Z15, Z19, Z20, Z22, Z23 |
| 2 | Z03, Z04, Z08, Z10, Z14, Z16, Z21, Z24 |
| 3 | Z06, Z18 |
| 4 | Z07 |
| 5 | Z01 |
| 6 | Z25 |

### 4.2 Ujian Menjebak – S0

| Langkah | Simpul dipilih | Saturasi | Derajat sisa | Warna terlarang | Warna diberikan | Alasan pemilihan dan pewarnaan |
|---:|---|---:|---:|---|---:|---|
| 1 | Z01 | 0 | 2 | — | 1 | Saturasi 0 tertinggi; kandidat seri: Z01, Z02, Z03, Z04, Z05, Z06. Derajat sisa maksimum 2; masih seri antara Z01, Z02, Z03, Z04, Z05, Z06 sehingga dipilih Z01 karena ID terkecil. Warna terlarang: tidak ada; warna terkecil yang tersedia: 1. |
| 2 | Z04 | 1 | 1 | 1 | 2 | Saturasi 1 tertinggi; kandidat seri: Z04, Z06. Derajat sisa maksimum 1; masih seri antara Z04, Z06 sehingga dipilih Z04 karena ID terkecil. Warna terlarang: 1; warna terkecil yang tersedia: 2. |
| 3 | Z05 | 1 | 1 | 2 | 1 | Saturasi 1 tertinggi; kandidat seri: Z05, Z06. Derajat sisa maksimum 1; masih seri antara Z05, Z06 sehingga dipilih Z05 karena ID terkecil. Warna terlarang: 2; warna terkecil yang tersedia: 1. |
| 4 | Z02 | 1 | 1 | 1 | 2 | Saturasi 1 tertinggi; kandidat seri: Z02, Z06. Derajat sisa maksimum 1; masih seri antara Z02, Z06 sehingga dipilih Z02 karena ID terkecil. Warna terlarang: 1; warna terkecil yang tersedia: 2. |
| 5 | Z03 | 1 | 1 | 2 | 1 | Saturasi 1 tertinggi; kandidat seri: Z03, Z06. Derajat sisa maksimum 1; masih seri antara Z03, Z06 sehingga dipilih Z03 karena ID terkecil. Warna terlarang: 2; warna terkecil yang tersedia: 1. |
| 6 | Z06 | 1 | 0 | 1 | 2 | Saturasi 1 tertinggi (kandidat tunggal). Derajat sisa simpul Z06 adalah 0. Warna terlarang: 1; warna terkecil yang tersedia: 2. |

**Hasil pengelompokan warna:**

| Warna | Simpul |
|---:|---|
| 1 | Z01, Z03, Z05 |
| 2 | Z02, Z04, Z06 |

### 4.3 Graf Contoh Onboarding (5 Node) – S0

| Langkah | Simpul dipilih | Saturasi | Derajat sisa | Warna terlarang | Warna diberikan | Alasan pemilihan dan pewarnaan |
|---:|---|---:|---:|---|---:|---|
| 1 | Z03 | 0 | 3 | — | 1 | Saturasi 0 tertinggi; kandidat seri: Z01, Z02, Z03, Z04, Z05. Derajat sisa maksimum 3 memilih Z03. Warna terlarang: tidak ada; warna terkecil yang tersedia: 1. |
| 2 | Z01 | 1 | 1 | 1 | 2 | Saturasi 1 tertinggi; kandidat seri: Z01, Z02, Z04. Derajat sisa maksimum 1; masih seri antara Z01, Z02, Z04 sehingga dipilih Z01 karena ID terkecil. Warna terlarang: 1; warna terkecil yang tersedia: 2. |
| 3 | Z02 | 2 | 0 | 1, 2 | 3 | Saturasi 2 tertinggi (kandidat tunggal). Derajat sisa simpul Z02 adalah 0. Warna terlarang: 1, 2; warna terkecil yang tersedia: 3. |
| 4 | Z04 | 1 | 1 | 1 | 2 | Saturasi 1 tertinggi (kandidat tunggal). Derajat sisa simpul Z04 adalah 1. Warna terlarang: 1; warna terkecil yang tersedia: 2. |
| 5 | Z05 | 1 | 0 | 2 | 1 | Saturasi 1 tertinggi (kandidat tunggal). Derajat sisa simpul Z05 adalah 0. Warna terlarang: 2; warna terkecil yang tersedia: 1. |

**Hasil pengelompokan warna:**

| Warna | Simpul |
|---:|---|
| 1 | Z03, Z05 |
| 2 | Z01, Z04 |
| 3 | Z02 |

### 4.4 Graf Acak 20 Node (seed 42) – S0

| Langkah | Simpul dipilih | Saturasi | Derajat sisa | Warna terlarang | Warna diberikan | Alasan pemilihan dan pewarnaan |
|---:|---|---:|---:|---|---:|---|
| 1 | Z02 | 0 | 4 | — | 1 | Saturasi 0 tertinggi; kandidat seri: Z01, Z02, Z03, Z04, Z05, Z06, Z07, Z08, Z09, Z10, Z11, Z12, Z13, Z14, Z15, Z16, Z17, Z18, Z19, Z20. Derajat sisa maksimum 4; masih seri antara Z02, Z05, Z07, Z10, Z14, Z15 sehingga dipilih Z02 karena ID terkecil. Warna terlarang: tidak ada; warna terkecil yang tersedia: 1. |
| 2 | Z05 | 1 | 3 | 1 | 2 | Saturasi 1 tertinggi; kandidat seri: Z01, Z04, Z05, Z07. Derajat sisa maksimum 3; masih seri antara Z05, Z07 sehingga dipilih Z05 karena ID terkecil. Warna terlarang: 1; warna terkecil yang tersedia: 2. |
| 3 | Z04 | 2 | 1 | 1, 2 | 3 | Saturasi 2 tertinggi (kandidat tunggal). Derajat sisa simpul Z04 adalah 1. Warna terlarang: 1, 2; warna terkecil yang tersedia: 3. |
| 4 | Z07 | 1 | 3 | 1 | 2 | Saturasi 1 tertinggi; kandidat seri: Z01, Z07, Z08, Z13, Z15. Derajat sisa maksimum 3; masih seri antara Z07, Z15 sehingga dipilih Z07 karena ID terkecil. Warna terlarang: 1; warna terkecil yang tersedia: 2. |
| 5 | Z01 | 2 | 1 | 1, 2 | 3 | Saturasi 2 tertinggi (kandidat tunggal). Derajat sisa simpul Z01 adalah 1. Warna terlarang: 1, 2; warna terkecil yang tersedia: 3. |
| 6 | Z10 | 1 | 3 | 2 | 1 | Saturasi 1 tertinggi; kandidat seri: Z03, Z08, Z10, Z13, Z14, Z15. Derajat sisa maksimum 3; masih seri antara Z10, Z14, Z15 sehingga dipilih Z10 karena ID terkecil. Warna terlarang: 2; warna terkecil yang tersedia: 1. |
| 7 | Z14 | 2 | 2 | 1, 2 | 3 | Saturasi 2 tertinggi; kandidat seri: Z08, Z14. Derajat sisa maksimum 2 memilih Z14. Warna terlarang: 1, 2; warna terkecil yang tersedia: 3. |
| 8 | Z08 | 2 | 1 | 1, 2 | 3 | Saturasi 2 tertinggi (kandidat tunggal). Derajat sisa simpul Z08 adalah 1. Warna terlarang: 1, 2; warna terkecil yang tersedia: 3. |
| 9 | Z15 | 2 | 2 | 2, 3 | 1 | Saturasi 2 tertinggi (kandidat tunggal). Derajat sisa simpul Z15 adalah 2. Warna terlarang: 2, 3; warna terkecil yang tersedia: 1. |
| 10 | Z03 | 1 | 2 | 3 | 1 | Saturasi 1 tertinggi; kandidat seri: Z03, Z09, Z12, Z13, Z18, Z19, Z20. Derajat sisa maksimum 2; masih seri antara Z03, Z09, Z13 sehingga dipilih Z03 karena ID terkecil. Warna terlarang: 3; warna terkecil yang tersedia: 1. |
| 11 | Z09 | 2 | 1 | 1, 3 | 2 | Saturasi 2 tertinggi (kandidat tunggal). Derajat sisa simpul Z09 adalah 1. Warna terlarang: 1, 3; warna terkecil yang tersedia: 2. |
| 12 | Z06 | 1 | 2 | 1 | 2 | Saturasi 1 tertinggi; kandidat seri: Z06, Z12, Z13, Z16, Z18, Z19, Z20. Derajat sisa maksimum 2; masih seri antara Z06, Z13, Z16 sehingga dipilih Z06 karena ID terkecil. Warna terlarang: 1; warna terkecil yang tersedia: 2. |
| 13 | Z13 | 1 | 2 | 3 | 1 | Saturasi 1 tertinggi; kandidat seri: Z11, Z12, Z13, Z16, Z17, Z18, Z19, Z20. Derajat sisa maksimum 2; masih seri antara Z13, Z16 sehingga dipilih Z13 karena ID terkecil. Warna terlarang: 3; warna terkecil yang tersedia: 1. |
| 14 | Z17 | 2 | 0 | 1, 2 | 3 | Saturasi 2 tertinggi (kandidat tunggal). Derajat sisa simpul Z17 adalah 0. Warna terlarang: 1, 2; warna terkecil yang tersedia: 3. |
| 15 | Z16 | 1 | 2 | 2 | 1 | Saturasi 1 tertinggi; kandidat seri: Z11, Z12, Z16, Z18, Z19, Z20. Derajat sisa maksimum 2 memilih Z16. Warna terlarang: 2; warna terkecil yang tersedia: 1. |
| 16 | Z11 | 2 | 0 | 1, 2 | 3 | Saturasi 2 tertinggi; kandidat seri: Z11, Z19. Derajat sisa maksimum 0; masih seri antara Z11, Z19 sehingga dipilih Z11 karena ID terkecil. Warna terlarang: 1, 2; warna terkecil yang tersedia: 3. |
| 17 | Z19 | 2 | 0 | 1, 3 | 2 | Saturasi 2 tertinggi (kandidat tunggal). Derajat sisa simpul Z19 adalah 0. Warna terlarang: 1, 3; warna terkecil yang tersedia: 2. |
| 18 | Z18 | 1 | 1 | 1 | 2 | Saturasi 1 tertinggi; kandidat seri: Z12, Z18, Z20. Derajat sisa maksimum 1; masih seri antara Z18, Z20 sehingga dipilih Z18 karena ID terkecil. Warna terlarang: 1; warna terkecil yang tersedia: 2. |
| 19 | Z20 | 2 | 0 | 1, 2 | 3 | Saturasi 2 tertinggi (kandidat tunggal). Derajat sisa simpul Z20 adalah 0. Warna terlarang: 1, 2; warna terkecil yang tersedia: 3. |
| 20 | Z12 | 1 | 0 | 1 | 2 | Saturasi 1 tertinggi (kandidat tunggal). Derajat sisa simpul Z12 adalah 0. Warna terlarang: 1; warna terkecil yang tersedia: 2. |

**Hasil pengelompokan warna:**

| Warna | Simpul |
|---:|---|
| 1 | Z02, Z03, Z10, Z13, Z15, Z16 |
| 2 | Z05, Z06, Z07, Z09, Z12, Z18, Z19 |
| 3 | Z01, Z04, Z08, Z11, Z14, Z17, Z20 |

## 5. Perbandingan dengan keluaran program

Tracing tabel dibuat dengan urutan prioritas yang sama dengan fungsi pemilihan pada `algorithms/coloring/dsatur.py`. Peta warna manual dibandingkan langsung dengan keluaran `DSATUR().color(adj, model.zones)` pada graf dan skenario yang sama.

| Graf | Simpul | Sisi | Warna manual | Warna program | Peta warna sama | `is_valid()` |
|---|---:|---:|---:|---:|---|---|
| Redhill Market – S1 (R = 42 m) | 24 | 34 | 6 | 6 | Ya | Valid |
| Ujian Menjebak – S0 | 6 | 6 | 2 | 2 | Ya | Valid |
| Graf Contoh Onboarding (5 Node) – S0 | 5 | 5 | 3 | 3 | Ya | Valid |
| Graf Acak 20 Node (seed 42) – S0 | 20 | 30 | 3 | 3 | Ya | Valid |

Jumlah seluruh langkah tracing adalah **55 langkah**: 24 langkah graf kasus S1, 6 langkah graf Ujian Menjebak S0, 5 langkah graf Onboarding S0, dan 20 langkah graf Acak 20 Node S0.

## 6. Kesimpulan

Pada graf kasus S1, DSATUR menggunakan 6 warna. Enam zona yang berada dalam radius 42 m membentuk klik K6, sehingga dibutuhkan sedikitnya 6 warna; hasil DSATUR mencapai batas bawah tersebut. Pada graf Ujian Menjebak S0, DSATUR memakai 2 warna, sesuai sifat graf bipartit yang diuji. Graf Onboarding S0 memakai 3 warna dan graf Acak 20 Node S0 memakai 3 warna.

Keempat tracing menghasilkan pewarnaan valid dan peta warna manual sama dengan hasil program. Perlu diperhatikan bahwa tabel ini menguji *full coloring* DSATUR pada graf yang telah ditentukan; hasil `local_repair` dalam simulasi dinamis dapat berbeda karena mempertahankan warna simpul yang tidak dilepas.

## 7. Berkas sumber yang dipakai

- `algorithms/coloring/dsatur.py` — aturan saturasi, derajat sisa, pemecah seri ID, dan warna terkecil.
- `core/conflict_model.py` — pembentukan graf awal serta penerapan event radius.
- `cases/scenarios/case_16_tawon_vespa.yaml` — graf kasus Redhill Market.
- `cases/benchmarks/ujian_menjebak.yaml` — graf uji Ujian Menjebak.
- `cases/benchmarks/onboarding_5node.yaml` — graf uji contoh onboarding.
- `cases/benchmarks/random_20node_seed42.yaml` — graf uji acak 20 simpul dengan seed 42.
