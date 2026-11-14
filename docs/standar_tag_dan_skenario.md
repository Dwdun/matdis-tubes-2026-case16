# Standar Tag, Skenario, dan Trace (kontrak data)

Versi 0.1. **Draf untuk disepakati tim.** Setelah disepakati, perubahan hanya lewat PR yang disetujui pemilik parser, loader, dan GUI (lihat [aturan_kolaborasi.md](aturan_kolaborasi.md)).

Penanda: **[Keputusan]** sudah diputuskan tim. **[Usulan]** interpretasi tim yang menunggu konfirmasi dosen.

## 1. Keputusan model

- **[Keputusan]** Jenis pewarnaan: **scheduling dinamis**. Warna = sesi evakuasi. Graf konflik berubah saat event terjadi, lalu jadwal (pewarnaan) dihitung ulang.
- **[Keputusan]** Graf tak berarah dan sederhana. Tidak ada start/end node. Konflik bersifat simetris.
- **[Keputusan]** Node = zona tempat orang berada (`kind=zone`). Sarang (hazard) dan tempat berlindung (`kind=tujuan`) **bukan** node yang diwarnai.
- **[Keputusan]** Minimal **20 node berwarna** (`kind=zone`), target 24 atau lebih. Hazard dan tujuan tidak dihitung.
- **[Keputusan]** Tempat berlindung ditandai sebagai `goal_node` di YAML. Algoritma pewarnaan tidak memakainya, hanya tampilan dan laporan.
- **[Usulan]** "Dinamis" berarti graf berubah saat event (edge bertambah), lalu pewarnaan **diperbaiki lokal**, bukan dihitung ulang dari nol. Pembanding: hitung ulang dari nol. Ini mengikuti Hardy, Lewis & Thompson (2018), *edge dynamic graph colouring*. Menunggu konfirmasi dosen.

### Dua sumbu waktu (jangan tertukar)

| Sumbu | Arti | Contoh |
|---|---|---|
| **Langkah simulasi** `step` | Kapan event terjadi dan jadwal dihitung ulang | step 0 tenang, step 3 sarang terganggu |
| **Sesi** (warna) | Slot waktu evakuasi dalam satu jadwal | sesi 1, 2, 3 |

Nomor warna hanya label. Urutan eksekusi sesi ditentukan `order_policy` dengan **kebijakan jarak ke sarang** (bagian 9).

## 2. Fishbone sebagai use case

Setiap kotak penyebab di fishbone ditulis sebagai satu use case yang berdampak ke model:

```
Baris 1   : kalimat use case (aktor + situasi + dampaknya)
Baris 2.. : satu tag per baris, diawali #
```

Contoh isi sebuah kotak (angka hanya contoh):

```
Pengunjung food centre harus lewat jalur yang sama dengan penghuni Blok 78
#node id=Z07 label="Food centre barat" kind=zone group=pengunjung pos=-18.0,22.5 basis=asumsi
#edge a=Z07 b=Z08 narrow=ya width=2.0 basis=asumsi
```

Kotak tanpa tag hanya penjelasan untuk manusia dan diabaikan parser.

### Pemetaan tulang fishbone ke tag

Nama tulang mengikuti [usecase16tawon.drawio](../docs/fishbone/usecase16tawon.drawio).

| Tulang | Tag yang boleh dibawa |
|---|---|
| Keberadaan Sarang | `#hazard`, `#event` |
| Kondisi Lingkungan | `#node` (pasar, food centre, parkir) |
| Fasilitas dan Akses | `#node` (segmen jalur), `#edge`, `#rule R1`, `#node kind=tujuan` |
| Manusia | atribut `group` dan `people` pada `#node` |
| Informasi dan Peringatan | `#meta`, `#rule R2`, nilai radius (berstatus asumsi bila tidak ada sumber) |
| Penanganan Awal | `#node kind=tujuan`, `#event`, `#scenario` |

### Aturan menulis di draw.io

1. Simpan tanpa kompresi: **File → Properties → hilangkan centang Compressed**. Berkas terkompresi tidak bisa dibaca parser.
2. Satu tag per baris, pisahkan baris dengan Enter (di HTML menjadi `<br>`). Parser membuang tag HTML dan membaca baris yang diawali `#`.
3. Jangan menghapus dan membuat ulang kotak bertag. ID sel draw.io dicatat parser sebagai `src` untuk penelusuran.
4. Parser membaca **semua halaman** berkas.

## 3. Kamus tag

Sintaks: `#nama key=value key="nilai dengan spasi"`. Nama tag dan key huruf kecil. Nilai berspasi harus diberi tanda kutip.

| Tag | Atribut wajib | Atribut opsional | Menjadi |
|---|---|---|---|
| `#meta` | `case_id`, `title`, `ref_lat`, `ref_lon` | `version`, `source` | metadata dan titik acuan peta |
| `#node` | `id`, `label`, `kind`, `pos`, `basis` | `group`, `people` (opsional, tidak dipakai urutan) | node (atau tujuan) |
| `#edge` | `a`, `b`, `narrow`, `basis` | `width` (meter) | jalur fisik antar zona; yang `narrow=ya` menjadi sisi konflik Aturan 1 |
| `#rule` | `id`, `type` | `narrow_max` (meter) | deskripsi aturan |
| `#hazard` | `id`, `pos`, `basis` | `label` | sumber bahaya |
| `#event` | `id`, `type`, `step`, `basis` | `target`, `radius`, `spread`, `rule` | event pemicu |
| `#scenario` | `id`, `events`, `basis` | `label`, `radius` | skenario |

Nilai yang diizinkan:

| Atribut | Nilai |
|---|---|
| `kind` | `zone`, `tujuan` |
| `basis` | `fakta`, `data_tambahan`, `asumsi` |
| `narrow` | `ya`, `tidak` |
| `rule` | `R1` (jalur sempit), `R2` (radius bahaya) |
| `#rule type` | `jalur_sempit`, `radius_bahaya` |
| `#event type` | `hazard_disturbed`, `node_trigger` |
| `spread` (untuk `node_trigger`) | `radius`, `neighbors`, `locked` |
| `events` (di `#scenario`) | daftar ID dipisah koma, atau `none` |

Konvensi:

- **ID:** zona `Z01`..`Z99` (dua digit), tujuan `T01`, hazard `H01`, event `EV1`, skenario `S0`, `S1`, `S2` ID unik di seluruh berkas.
- **Koordinat:** `pos=x,y` dalam **meter** dari titik acuan `#meta ref_lat` dan `ref_lon` (lintang dan bujur dari OpenStreetMap). x ke timur, y ke selatan (sama dengan template PDF onboarding). Titik acuan yang sama dipakai untuk mengubah bangunan OpenStreetMap ke meter, supaya node sejajar dengan bangunan di denah 3D. Pada kasus Redhill, titik acuan adalah sarang `H01`, jadi `pos` H01 = `0.0,0.0`.
- **Basis:** `fakta` hanya bila bisa ditunjuk ke sumber. Bila ragu, tulis `asumsi`.
- **Jarak antar node:** disarankan 5 sampai 15 m. Radius bahaya yang dipakai R = 42 m, jadi jarak node yang terlalu jauh dari sarang membuat radius tidak berpengaruh.

## 4. Aturan konflik menjadi sisi

- **Jalur fisik:** dua zona yang bertetangga langsung dihubungkan `#edge`. Semua jalur fisik ditulis, lebar maupun sempit.
- **Aturan 1 (dari jalur fisik):** jika jalurnya **sempit** (`narrow=ya`), dua zona itu berkonflik dan tidak boleh bergerak bersamaan. **[Keputusan]** Sempit ditentukan secara fungsional: ruas yang menjadi jalur utama menuju tempat berlindung dan hanya dapat dilalui satu kelompok sekaligus. Penandaan tidak memakai ambang lebar, karena sebagian ruas tidak terukur dan galat pembacaan citra ±1 m. `width` hanya informasi pendukung, dan `narrow_max` di `#rule R1` tidak dipakai pada kasus ini. Jika jalurnya **lebar** (`narrow=tidak`), mereka tidak berkonflik secara bawaan. Aturan ini berlaku sebelum ada event radius sarang. Jalur yang menyentuh node `tujuan` ditulis sebagai `#edge` (konektivitas) tetapi tidak pernah menjadi konflik, karena tempat berlindung tidak diwarnai.
- **Aturan 2 (dihitung):** saat event `hazard_disturbed` terjadi, semua zona dengan jarak Euclid ke hazard **kurang dari** `radius` saling berkonflik (klik antar zona itu). Dihitung `core/conflict_model.py` dari `pos`, bukan ditulis tangan.
- **[Usulan]** Event `node_trigger`: target dan zona yang terkena (menurut `spread`) saling berkonflik. Cara penyebaran dari event ini belum dikonfirmasi dosen, jadi cukup diimplementasi `radius` dulu.

## 5. Pewarnaan dinamis

Pada step 0 graf berisi sisi Aturan 1, lalu dihitung pewarnaan awal dengan algoritma terpilih. Pada setiap step yang memiliki event:

1. Tambahkan sisi baru.
2. **`local_repair`:** untuk setiap sisi baru (u, v) dengan warna sama, lepaskan warna node berderajat lebih kecil (seri: ID lebih besar). Warnai ulang node yang terlepas memakai aturan pilih algoritma:
   - Greedy (baseline): urut ID.
   - DSATUR: saturasi terbesar, seri dengan derajat terbesar, lalu ID terkecil.
3. **`full_recolor`:** pembanding, warnai ulang seluruh graf dari nol.
4. Validasi: tidak ada sisi yang kedua ujungnya sama warna.

Metrik tiap step: `n_colors`, `recolored` (node yang berganti warna), `valid`, `ms`.

## 6. Skenario (usulan awal)

| ID | Kondisi | Radius | Basis radius |
|---|---|---|---|
| S0 | Tanpa event, hanya Aturan 1 | – | – |
| S1 | `EV1` pada step t, sarang terganggu | 42 m | `asumsi` (zona dalam radius: Z25, Z01, Z06, Z02, Z08, Z07; 13 sisi baru, \|E\| = 34) |
| S2 | Sama, radius lebih besar (what-if) | 46 m | `asumsi` (menambah Z09 ±45,1 m dan Z04 ±45,4 m; 23 sisi baru, \|E\| = 44). Usulan, belum ada di laporan |

R = 42 m dipilih di celah antara Z07 (±38,3 m) dan Z09 (±45,1 m), sehingga keanggotaan radius tidak berubah oleh galat penentuan titik sekitar 3 m. Rincian sensitivitas ada di [daftar_node_v2.md](model/daftar_node_v2.md).

Radius pertahanan sarang pada data pembanding hanya sekitar 1 sampai 6 m (Lee et al., 2023, dan leaflet Landkreis Northeim), tetapi zona terdekat sarang ±18,6 m, sehingga radius sekecil itu tidak menambah sisi. Karena itu skenario memakai radius pengaruh yang lebih besar sebagai parameter simulasi, bukan radius pertahanan terukur.

Semua skenario adalah pengandaian. Berita tidak menyebut adanya penjadwalan evakuasi.

## 7. Keluaran parser: YAML

Berkas: `cases/scenarios/case_16_tawon_vespa.yaml`. Dibuat otomatis oleh `cases/fishbone_parser.py`, jangan diedit tangan. Kunci `nodes`, `edges`, `conflict`, `hazards`, `goal_node` mengikuti stub yang ada: `edges` berisi semua jalur fisik (dua arah), `conflict` berisi pasangan konflik Aturan 1 yang diturunkan parser dari `edges` dengan `narrow: ya`. Kunci `events` dan `scenarios` ditambahkan.

```yaml
meta: {case_id: 16, title: "Redhill Market", version: "0.1", ref_lat: 0.0, ref_lon: 0.0}   # diisi dari OpenStreetMap
goal_node: T01
nodes:
  - {id: Z01, label: "Jalur dekat pohon", kind: zone, pos: [0.0, 0.0], group: pejalan, basis: asumsi, src: "cell-12"}
  - {id: T01, label: "Bangunan berlindung", kind: tujuan, pos: [30.0, 10.0], basis: asumsi, src: "cell-40"}
edges:
  - {a: Z01, b: Z02, narrow: ya, width: 2.0, basis: asumsi, src: "cell-18"}
  - {a: Z02, b: Z03, narrow: tidak, width: 6.0, basis: asumsi, src: "cell-19"}
conflict:            # diturunkan dari edges yang narrow: ya
  - {a: Z01, b: Z02, rule: R1}
hazards:
  - {id: H01, pos: [1.5, 0.5], basis: asumsi, src: "cell-3"}
events:
  - {id: EV1, type: hazard_disturbed, target: H01, step: 3, radius: 42.0, rule: R2, basis: asumsi}
scenarios:
  - {id: S0, events: []}
  - {id: S1, events: [EV1], radius: 42.0}
```

Sisi bersifat tak berarah: `(a,b)` sama dengan `(b,a)`. Loader menyimpan keduanya.

### Validasi parser (gagal dengan pesan yang menyebut ID kotak)

- ID tidak unik, atau atribut wajib hilang (termasuk `ref_lat` dan `ref_lon` di `#meta`, lintang -90 sampai 90, bujur -180 sampai 180).
- Nilai di luar daftar (`kind`, `basis`, dan lainnya), atau `pos` bukan dua angka.
- `#edge` menunjuk node yang tidak ada, tidak memiliki `narrow`, atau pasangan yang sama ditulis dua kali (dalam urutan apa pun).
- Jumlah `kind=zone` kurang dari 20.
- Tidak ada tepat satu `kind=tujuan` (sebagai `goal_node`), atau tidak ada hazard.
- `#event.target` atau `#scenario.events` menunjuk ID yang tidak ada.
- Dua node pada `pos` yang persis sama.

## 8. Trace JSON (kontrak runner/tracer ke GUI)

Satu berkas per kombinasi skenario, algoritma, dan kebijakan di `output/`, mis. `output/S1__dsatur__local_repair.json`.

```json
{
  "scenario": "S1", "algorithm": "dsatur", "policy": "local_repair",
  "steps": [
    {"step": 0, "event": null, "edges_added": [],
     "colors": {"Z01": 1, "Z02": 2}, "n_colors": 2, "recolored": [], "valid": true, "ms": 0.2},
    {"step": 3, "event": "EV1", "edges_added": [["Z01", "Z03"]],
     "colors": {"Z01": 1, "Z02": 2, "Z03": 3}, "n_colors": 3, "recolored": ["Z03"], "valid": true, "ms": 0.3}
  ],
  "summary": {"max_colors": 3, "total_recolored": 1, "all_valid": true}
}
```

GUI hanya membaca berkas ini dan YAML skenario. GUI tidak memanggil algoritma langsung.

## 9. Urutan sesi (kebijakan jarak ke sarang)

**[Keputusan]** Urutan sesi ditentukan hanya oleh **jarak zona ke sarang**: sesi yang memuat zona paling dekat sarang dijalankan lebih dulu. Urutan dihitung setelah pewarnaan dan tidak mengubah jumlah warna. Tidak memerlukan data jumlah orang.

### Aturan

Untuk sesi `s` (himpunan zona berwarna sama), dengan `d_i` jarak zona i ke hazard (meter, dari `pos`):

```
kunci(s) = min_{i in s} d_i
```

1. Urutkan sesi menurut `kunci(s)` **menaik** (terkecil dijalankan lebih dulu).
2. Seri: pilih sesi dengan rata-rata `d_i` lebih kecil, lalu nomor warna lebih kecil.
3. Dihitung ulang di setiap step yang memiliki event, memakai pewarnaan terbaru.

Alasan memakai `min`: zona yang paling dekat sarang paling berbahaya, jadi sesi yang memuatnya tidak boleh menunggu.

### Dasar

Ini heuristik sederhana yang searah dengan perencanaan evakuasi bertahap: zona yang lebih dekat sumber bahaya punya waktu aman lebih singkat sehingga didahulukan (Yang, 2017). Kedekatan bahaya juga dipakai sebagai salah satu faktor pemeringkatan zona (Jumadi dkk., 2019; Alam & Habib, 2024). Tidak ada rumus baku di literatur, dan **tidak ada klaim optimal** untuk aturan ini.

Rujukan yang harus dibuka dan dicek sebelum dikutip:

- Yang, X. (2017). Stage-based evacuation plan with robust optimization.
- Jumadi dkk. (2019). *Geosciences* (studi Merapi, judul dan penulis dicek).
- Alam, M. J., & Habib, M. A. (2024). *Transportation Research Part A*, vol. 190 (judul dan halaman dicek).

### Batasan (tulis di laporan)

- Urutan hanya mempertimbangkan jarak, bukan jumlah orang, kapasitas jalur, atau rute.
- Jarak dihitung ke satu titik sarang dan zona dianggap titik.
- Durasi tiap sesi dianggap sama.
- Jadwal dihitung ulang penuh pada tiap step. Sesi yang sudah berjalan tidak dimodelkan.
- Radius R menentukan **sisi konflik** (Aturan 2), sedangkan urutan memakai **jarak**. Keduanya memakai posisi yang sama tetapi fungsinya berbeda.

### Ukuran di trace

| Ukuran | Arti |
|---|---|
| `tunggu_terdekat` | nomor urut sesi yang memuat zona terdekat sarang (idealnya 1) |
| `tunggu_zona_bahaya` | rata-rata nomor urut sesi dari zona yang berada dalam radius R saat event |
| `tunggu_zona_bahaya_nomor_warna` | pembanding: ukuran yang sama bila sesi diurut menurut nomor warna |

Trace JSON menambah di setiap step: `"order": [2, 1, 3]` (nomor warna menurut urutan jalan) dan di `summary`: `tunggu_terdekat`, `tunggu_zona_bahaya`, `tunggu_zona_bahaya_nomor_warna`.

## 10. Data denah 3D (OpenStreetMap)

Denah 3D memakai bangunan dari OpenStreetMap yang disimpan sebagai berkas statis, sehingga halaman jalan tanpa internet. Berkas: `docs/model/osm_redhill.json`, dibuat `scripts/osm_to_meters.py`.

```json
{
  "ref": {"lat": 0.0, "lon": 0.0},
  "attribution": "© OpenStreetMap contributors (ODbL)",
  "buildings": [
    {"id": "w123", "name": "Blok 78", "height": 18.0, "polygon": [[0.0, 0.0], [12.0, 0.0], [12.0, 8.0], [0.0, 8.0]]}
  ]
}
```

- `polygon` dalam meter dari titik acuan (x ke timur, y ke selatan), sama dengan `pos` node.
- Konversi dari lintang dan bujur (dalam radian): `x = R * dlon * cos(lat0)`, `y = -R * dlat`, dengan `R = 6371000` m.
- `height`: dari tag `height`, atau `building:levels` dikali 3 m, atau 12 m bila tidak ada.
- Atribusi wajib ditampilkan di tampilan 3D dan dicantumkan di laporan.

Dua komponen tampilan menerima data yang sama: `GraphView` (graf 2D) dan `Scene3D` (denah 3D). Keduanya membaca skenario (YAML sebagai JSON) dan satu langkah dari trace. `Scene3D` juga membaca `osm_redhill.json`.
