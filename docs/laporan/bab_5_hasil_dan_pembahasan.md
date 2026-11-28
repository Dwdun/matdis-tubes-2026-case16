# BAB V HASIL DAN PEMBAHASAN

## 5.1 Hasil Eksekusi Kasus Utama (Redhill Market)
Simulasi dijalankan pada 24 simpul zona (`Z01`–`Z16`, `Z18`–`Z25`) untuk skenario `S0` (21 sisi), `S1` (34 sisi, `R = 42 m`), dan `S2` (44 sisi, `R = 46 m`), menggunakan algoritma **Greedy** dan **DSATUR** serta dua kebijakan perbaikan dinamis (`local_repair` dan `full_recolor`). Seluruh hasil *trace* JSON tersimpan di `output/` dan lolos pemeriksaan validitas (`all_valid = True`).

| Skenario | Algoritma | Kebijakan | Jumlah Warna (`max_colors`) | Zona Berganti Warna (`total_recolored`) | Waktu Langkah Terakhir (`ms`) | Valid |
|---|---|---|---:|---:|---:|---|
| `S0` | Greedy | `local_repair` | 3 | 0 | 0,132 | Ya |
| `S0` | Greedy | `full_recolor` | 3 | 0 | 0,150 | Ya |
| `S0` | DSATUR | `local_repair` | 3 | 0 | 0,713 | Ya |
| `S0` | DSATUR | `full_recolor` | 3 | 0 | 0,856 | Ya |
| `S1` | Greedy | `local_repair` | 6 | 4 | 0,144 | Ya |
| `S1` | Greedy | `full_recolor` | 6 | 9 | 0,197 | Ya |
| `S1` | DSATUR | `local_repair` | 6 | 4 | 0,206 | Ya |
| `S1` | DSATUR | `full_recolor` | 6 | 13 | 0,810 | Ya |
| `S2` | Greedy | `local_repair` | 8 | 6 | 0,145 | Ya |
| `S2` | Greedy | `full_recolor` | 8 | 15 | 0,172 | Ya |
| `S2` | DSATUR | `local_repair` | 8 | 6 | 0,205 | Ya |
| `S2` | DSATUR | `full_recolor` | 8 | 20 | 1,007 | Ya |

## 5.2 Perbandingan Greedy vs DSATUR dan Kebijakan Perbaikan
1. **Jumlah Warna (`max_colors`):** Pada kasus Redhill Market, baik Greedy maupun DSATUR menghasilkan jumlah warna yang sama dan sudah mencapai batas bawah teoretis (*clique number*): **3 warna** pada `S0` (segitiga `Z14–Z15–Z18`), **6 warna** pada `S1` (klik 6 simpul dalam `R = 42 m`), dan **8 warna** pada `S2` (klik 8 simpul dalam `R = 46 m`).
2. **Perbedaan pada Graf Uji (`cases/benchmarks/`):** Karena pada graf kasus jumlah warna keduanya kebetulan sama, perbandingan pada graf uji *ujian menjebak* (`ujian_menjebak.yaml`, graf bipartit $K_{3,3} - M$) dan graf acak 20 simpul (`random_20node_seed42.yaml`) menunjukkan keunggulan DSATUR: pada `ujian_menjebak.yaml` (`S0`), Greedy memakai **3 warna** sedangkan DSATUR memakai **2 warna** (optimal); pada `random_20node_seed42.yaml` (`S0`), Greedy memakai **4 warna** sedangkan DSATUR memakai **3 warna**.
3. **Stabilitas Jadwal (`local_repair` vs `full_recolor`):** Kebijakan `local_repair` jauh lebih stabil karena hanya mewarnai ulang zona yang terdampak konflik baru:
   - Pada `S1`: `local_repair` hanya mengubah **4 zona** (`Z01, Z06, Z07, Z25`), dibandingkan **9 zona** (Greedy) dan **13 zona** (DSATUR) pada `full_recolor`.
   - Pada `S2`: `local_repair` hanya mengubah **6 zona**, dibandingkan **15 zona** (Greedy) dan **20 zona** (DSATUR) pada `full_recolor`.
4. **Waktu Eksekusi:** Kedua algoritma berjalan di bawah 1,1 ms untuk graf 24 simpul, dengan Greedy sedikit lebih cepat karena tidak perlu menghitung ulang derajat saturasi tiap langkah.
5. **Urutan Sesi:** Berdasarkan kebijakan jarak terdekat ke sarang `H01` (Bagian 9 standar), sesi yang memuat zona paling dekat dengan sarang (`Z25` pada jarak 18,5 m dan `Z01` pada jarak 19,2 m) diprioritaskan berada pada urutan terawal (`tunggu_terdekat = 1`).

## 5.3 Keterbatasan Model
1. **Radius adalah asumsi:** Nilai `R = 42 m` (`S1`) dan `R = 46 m` (`S2`) merupakan parameter asumsi simulasi untuk mengeksplorasi perluasan konflik, bukan radius pertahanan biologis tawon yang diukur di lokasi.
2. **Durasi sesi dianggap sama:** Model menganggap setiap sesi memiliki durasi seragam dan tidak memodelkan jumlah orang maupun kapasitas jalur secara kuantitatif.
3. **Jarak ke satu titik:** Jarak dihitung dari pusat zona ke satu titik `H01` sebagai pendekatan geometris, bukan terhadap luasan poligon masing-masing zona.
4. **Perkiraan bangunan 3D:** Data bangunan pada denah 3D (`docs/model/osm_redhill.json`) berasal dari OpenStreetMap (© OpenStreetMap contributors, ODbL) dengan tinggi estimasi (`height`, `building:levels × 3 m`, atau `12 m` bawaan).
5. **Bukan prosedur evakuasi resmi:** Hasil pewarnaan graf adalah simulasi akademik untuk penjadwalan zona dan tidak menggantikan arahan otoritas keselamatan.

## 5.4 Kesimpulan
Pemodelan insiden Redhill Market sebagai graf konflik dinamis dengan 24 simpul zona berhasil dijalankan dari *fishbone* hingga visualisasi web interaktif 2D dan 3D. Kebijakan `local_repair` terbukti mempertahankan stabilitas jadwal saat konflik bertambah akibat gangguan sarang tanpa menambah jumlah sesi melebihi batas minimum klik (`6` warna pada `S1`, `8` warna pada `S2`), sementara DSATUR menunjukkan efisiensi warna yang lebih baik dibanding Greedy pada graf uji yang sensitif terhadap urutan simpul.
