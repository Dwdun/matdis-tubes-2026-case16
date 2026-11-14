# Tugas per Orang (rinci)

Versi 0.3. Rujukan format: [standar_tag_dan_skenario.md](standar_tag_dan_skenario.md). Aturan kerja: [aturan_kolaborasi.md](aturan_kolaborasi.md). Gambaran besar dan risiko: [breakdown_implementasi.md](breakdown_implementasi.md).

Poin = perkiraan kasar besarnya pekerjaan (1 kecil sampai 5 besar), bukan jam. Tujuannya agar beban sekitar 23 poin per orang.

| Orang | Pekerjaan | Poin |
|---|---|---|
| **1** | Fixture mini, fishbone bertag, parser, loader, **denah 3D (`Scene3D`)** | 23 |
| **2** | **Graf 2D (`GraphView`) dan halaman web**, graf uji, tes integrasi, kliping, `ref/`, laporan bab 1, 2, 5 | 23 |
| **3** | Kelas dasar, DSATUR, model graf, urutan sesi, tracer, benchmark, README, inventaris data, laporan bab 3 | 24 |
| **4** | Greedy, runner, node dan peta, data bangunan OpenStreetMap, laporan bab 4 | 22 |

## Antarmuka bersama (disepakati dulu supaya tidak saling menunggu)

Tidak ada starter kit, jadi semua antarmuka di sini dirancang sendiri.

### Model graf (dibuat Orang 3, dipakai Orang 4)

```python
# core/conflict_model.py
class ConflictModel:
    @classmethod
    def from_dict(cls, scenario: dict, scenario_id: str) -> "ConflictModel": ...  # dict = isi YAML
    zones: list[str]                          # ID zona, urut
    pos: dict[str, tuple[float, float]]       # meter dari titik acuan
    def initial_adj(self) -> dict[str, set[str]]: ...        # graf awal: hanya sisi konflik Aturan 1 (jalur sempit), tak berarah
    def apply_event(self, adj, event: dict) -> list[tuple[str, str]]: ...  # ubah adj, kembalikan sisi baru
    def distance_to_hazard(self, zone_id: str) -> float: ...
```

`from_dict` menerima dict mentah dari YAML, jadi tidak menunggu loader.

### Algoritma (dibuat Orang 3 untuk DSATUR dan Orang 4 untuk Greedy)

```python
# core/coloring_base.py  (Orang 3)
class ColoringAlgorithm:
    name: str
    def color(self, adj, order: list[str]) -> dict[str, int]: ...
    def recolor(self, adj, colors, uncolored: list[str]) -> dict[str, int]: ...
def is_valid(adj, colors) -> bool: ...
```

### Komponen tampilan (kedua komponen menerima data yang sama)

```js
// visualizer/static/graphview.js  (Orang 2, graf 2D)
// visualizer/static/scene3d.js    (Orang 1, denah 3D)
const view = new GraphView(containerEl);      // atau new Scene3D(containerEl)
view.setScenario(scenarioJson, osmJson);      // node, sarang, tujuan, (bangunan untuk Scene3D)
view.setFrame(frame);                         // satu elemen steps[] dari trace
view.setRadius(r);                            // lingkaran radius di sekitar sarang, atau null
view.highlight(["Z03", "Z05"]);               // sorot node
```

Halaman web (Orang 2) memanggil keduanya dari satu pengendali. Teknologi: HTML, JavaScript murni, SVG untuk 2D, Three.js untuk 3D. Three.js disimpan lokal di `visualizer/static/vendor/` supaya halaman jalan tanpa internet.

### Berkas serah-terima

| Dari | Ke | Berkas |
|---|---|---|
| Orang 4 | Orang 1 | Daftar node dan tabel sisi dengan tanda sempit atau lebar ([daftar_node_v2.md](../docs/model/daftar_node_v2.md), ditulis jadi tag di fishbone) |
| Orang 4 | Orang 1, 2 | `docs/model/osm_redhill.json` (bangunan dalam meter dari titik acuan) |
| Orang 1 | semua | `cases/fixtures/mini.yaml`, `mini.drawio`, `osm_mini.json` |
| Orang 3 | Orang 1, 2 | `cases/fixtures/contoh_trace.json` (trace contoh), lalu trace nyata |

---

## Orang 1: fishbone, parser, loader, denah 3D (23 poin)

### 1.1 Fixture mini (2)

**Tujuan.** Satu kasus kecil sebagai kontrak hidup: dipakai parser, model graf, runner, dan kedua tampilan sebelum data nyata siap.

**Langkah.**
1. Buat `cases/fixtures/mini.drawio` berisi sekitar 6 zona `Z01` sampai `Z06`, satu `T01` (`kind=tujuan`), satu `H01`, satu `EV1`, dan skenario `S0` dan `S1`. Sertakan minimal satu jalur sempit dan satu jalur lebar. `#meta` berisi `ref_lat` dan `ref_lon` (nilai contoh).
2. Atur koordinat supaya perhitungan mudah: `H01` di (0,0), tiga zona berjarak kurang dari 3 m, tiga zona lebih jauh. Dengan radius 3 m, event menambah tiga sisi baru (klik antar tiga zona dekat).
3. Hitung tangan YAML yang diharapkan, simpan sebagai `cases/fixtures/mini.yaml`.
4. Buat `cases/fixtures/osm_mini.json` berisi dua tiga bangunan kotak sederhana dalam meter, untuk menguji `Scene3D`.

**Hasil.** `mini.drawio`, `mini.yaml`, `osm_mini.json`.
**Selesai bila.** YAML mengikuti bagian 7 standar, dan sisi baru dari event bisa dihitung dengan tangan.
**Menunggu.** Tidak ada. **Kerjakan lebih dulu**, karena orang lain bergantung padanya.

### 1.2 Kerangka fishbone bertag (3)

**Tujuan.** Fishbone use case yang sudah memuat semua tag kecuali daftar node.

**Langkah.**
1. Salin `usecase16tawon.drawio` menjadi `case16_usecase_tagged.drawio`. Berkas asli tidak diubah.
2. Tiap kotak ditulis ulang sebagai use case (aktor, situasi, dampak) sesuai bagian 2 standar.
3. Tambahkan tag menurut pemetaan tulang:
   - Informasi dan Peringatan: `#meta` (termasuk `ref_lat`, `ref_lon`), `#rule R1`, `#rule R2`.
   - Keberadaan Sarang: `#hazard H01` (pos diisi nanti), `#event EV1`.
   - Penanganan Awal: `#scenario S0`, `S1`, `S2` (bagian 6 standar).
4. Simpan **tanpa kompresi** (File, Properties, matikan Compressed).

**Hasil.** `docs/fishbone/case16_usecase_tagged.drawio`.
**Selesai bila.** Parser bisa membacanya; yang gagal hanya jumlah node kurang dari 20 dan `pos` yang masih `TODO`.
**Menunggu.** Koordinat sarang (Orang 4), tidak menghalangi pekerjaan lainnya.

### 1.3 Fishbone lengkap dari daftar node (3)

**Tujuan.** Setiap node dan sisi lahir dari kotak fishbone, bukan ditulis langsung di YAML.

**Langkah.**
1. Ambil daftar node dan sisi dari Orang 4 (teks yang diteruskan atau docx).
2. Kelompokkan node ke tulang menurut kelompoknya: area pasar dan food centre ke Kondisi Lingkungan, segmen jalur dan akses ke Fasilitas dan Akses, kelompok orang ke Manusia.
3. Untuk tiap node, tulis satu kalimat use case lalu tag `#node` lengkap. Untuk tiap jalur fisik, tulis `#edge` dengan `narrow=ya` atau `narrow=tidak` di kotak Fasilitas dan Akses.
4. Boleh memakai skrip kecil yang menghasilkan kotak draw.io dari daftar supaya mudah diulang.

**Hasil.** Fishbone dengan 24 `#node` atau lebih.
**Selesai bila.** Parser menghasilkan YAML dengan `kind=zone` sekurangnya 20, tanpa galat.
**Menunggu.** Daftar node dari Orang 4.

### 1.4 Ekspor PNG (1)

File, Export as, PNG, zoom 200%, transparansi dimatikan. Simpan `docs/fishbone/case16_usecase_tagged.png`. Dipakai laporan bab 2.
**Menunggu.** 1.3.

### 1.5 Parser fishbone (4)

**Tujuan.** Mengubah berkas `.drawio` menjadi YAML skenario.

**Langkah.**
1. Baca XML dengan `xml.etree`. Jika isi halaman terkompresi (bukan `mxGraphModel`), hentikan dengan pesan "simpan ulang tanpa kompresi".
2. Untuk tiap `mxCell` (dan `object` bila ada) ambil `value` atau `label`. Ubah HTML menjadi teks: `<br>`, `</div>`, `</p>` menjadi baris baru, buang tag lain, lalu `html.unescape`.
3. Untuk tiap baris yang diawali `#`: pisahkan nama tag dan pasangan `key=value` (tanda kutip dihormati, gunakan `shlex`). Catat ID sel sebagai `src`.
4. Terapkan pemeriksaan bagian 7 standar: ID unik, atribut wajib (termasuk `ref_lat` dan `ref_lon` di `#meta`), nilai dalam daftar, sisi menunjuk node yang ada dan bukan tujuan, minimal 20 zona, tepat satu tujuan, ada hazard, referensi event dan skenario valid, dan tidak ada dua node pada posisi sama.
5. Turunkan `conflict` dari `#edge` yang `narrow=ya`, lalu tulis YAML dengan `yaml.safe_dump`. Perintah: `python -m cases.fishbone_parser masukan.drawio keluaran.yaml`.
6. Tes dengan fixture: kasus sukses dan lima kasus gagal (ID ganda, kurang dari 20 zona, sisi ke tujuan, berkas terkompresi, basis tidak dikenal). Pesan galat harus menyebut ID kotak dan teks kotak.

**Hasil.** `cases/fishbone_parser.py`, `tests/test_fishbone_parser.py`.
**Selesai bila.** Fixture menghasilkan `mini.yaml` yang persis sama dengan hasil tangan di 1.1.
**Menunggu.** 1.1.

### 1.6 Loader skenario (3)

**Tujuan.** Membaca YAML menjadi objek yang mudah dipakai model graf dan runner.

**Langkah.**
1. Fungsi `load_scenario(path)` mengembalikan objek dengan `zones`, `goal_node`, `edges` (jalur fisik) dan `conflict` (sisi konflik, tak berarah, disimpan dua arah), `hazards`, `events` (per step), dan `scenarios`.
2. Periksa ulang referensi (event menunjuk hazard yang ada, skenario menunjuk event yang ada).
3. Pastikan ada tepat satu node tujuan yang menjadi `goal_node`.
4. Tes dengan fixture dan dengan berkas yang sengaja salah.

**Hasil.** `cases/scenario_loader.py`, `tests/test_scenario_loader.py`.
**Selesai bila.** Memuat `mini.yaml` dan YAML hasil parser tanpa galat.
**Menunggu.** 1.1. Bisa paralel dengan 1.5.

### 1.7 Denah 3D `Scene3D` (7)

**Tujuan.** Representasi peta nyata dalam 3D yang menampilkan jadwal pewarnaan per langkah. Pendamping graf 2D, bukan pengganti.

**Langkah.**
1. Simpan Three.js dan `OrbitControls` lokal di `visualizer/static/vendor/`.
2. `visualizer/static/scene3d.js` dengan antarmuka di atas. Buat adegan: lantai, cahaya, kamera yang bisa diputar dan di-zoom.
3. Bangunan: ekstrusi dari `polygon` di `osm_redhill.json` dengan tinggi dari berkas (bila kosong tinggi bawaan).
4. Node: silinder atau bola di posisi `pos` (sumbu x ke timur, y ke selatan), diwarnai menurut nomor warna dan diberi label. Node tujuan berbentuk kotak. Sarang diberi penanda dan lingkaran radius transparan di lantai.
5. `setFrame`: ganti warna node dengan transisi halus, tarik garis merah untuk sisi baru, beri cincin pada node yang berganti warna.
6. Legenda warna sesi, keterangan sumber data ("© OpenStreetMap contributors") di sudut layar, dan tooltip (ID, label, jarak ke sarang).
7. Pesan cadangan bila WebGL tidak tersedia, dan halaman uji `visualizer/static/demo3d.html` dengan fixture dan trace contoh.

**Hasil.** `scene3d.js`, `demo3d.html`, `vendor/`.
**Selesai bila.** `demo3d.html` menampilkan bangunan, node, dan sarang dengan benar, dan warna berubah saat `setFrame` dipanggil dengan frame berbeda.
**Menunggu.** Fixture (1.1), trace contoh (3.6), dan data bangunan nyata (4.6, boleh dikerjakan setelah fixture jalan).

---

## Orang 2: graf 2D dan halaman web, graf uji, tes, riset, laporan (23 poin)

### 2.1 Graf 2D `GraphView` (4)

**Tujuan.** Komponen yang menggambar graf, dipakai di halaman web.

**Langkah.**
1. `visualizer/static/graphview.js` dan `graphview.css` dengan antarmuka di atas, digambar dengan SVG.
2. Tiap node berupa lingkaran di posisi `pos` yang diskalakan agar muat, dengan nomor warna di dalamnya (jangan hanya warna, supaya terbaca bagi buta warna).
3. Palet tetap untuk minimal 8 warna. Node tujuan berbentuk kotak, sarang berbentuk tanda khusus.
4. Jalur lebar (tidak konflik) digambar garis tipis abu-abu putus-putus. Jalur sempit (konflik) digambar garis abu-abu tebal. Sisi dari `edges_added` berwarna merah putus-putus. Node di `recolored` diberi cincin.
5. `setRadius(r)` menggambar lingkaran radius di sekitar sarang.
6. Legenda warna dan nomor sesi, serta tooltip (ID, label, jarak ke sarang).
7. Halaman uji `visualizer/static/demo2d.html` dengan fixture dan trace contoh.

**Selesai bila.** `demo2d.html` menampilkan graf mini dengan warna benar dan berubah saat `setFrame` dipanggil dengan frame berbeda.
**Menunggu.** Fixture (1.1) dan trace contoh (3.6). Bisa mulai dengan data tulisan tangan sendiri.

### 2.2 Halaman web dan pengendali (5)

**Tujuan.** Semua selain komponen penggambar: server, halaman, kontrol, dan panel.

**Langkah.**
1. `visualizer/app.py`: server Python standar (`http.server`) yang menyajikan `visualizer/static/` dan titik akses data: daftar skenario, YAML skenario sebagai JSON, trace dari `output/`, dan `osm_redhill.json`.
2. `visualizer/static/index.html` dan `app.js`: pilihan skenario, algoritma, dan kebijakan; tombol putar, jeda, dan slider step.
3. Satu pengendali yang memanggil `GraphView` dan `Scene3D` dengan frame yang sama. Selama `Scene3D` belum jadi, pakai pengganti kosong dengan nama dan metode yang sama.
4. Dua tampilan berdampingan untuk Greedy dan DSATUR (graf 2D), dengan denah 3D untuk algoritma yang dipilih.
5. Panel metrik: `n_colors`, `recolored`, `ms`, `tunggu_terdekat`, `tunggu_zona_bahaya`, dibandingkan antar algoritma.
6. Daftar urutan sesi (`order`) dan log event pada step terpilih.
7. Tombol simpan gambar untuk screenshot README.

**Hasil.** `app.py`, `index.html`, `app.js`.
**Selesai bila.** Memilih skenario dan menekan putar menampilkan graf bergerak dan metrik berubah per step, memakai trace contoh.
**Menunggu.** Trace contoh (3.6) dan `graphview.js` (2.1).

### 2.3 Graf uji (3)

**Tujuan.** Memperlihatkan perbedaan Greedy dan DSATUR, karena di graf kasus yang kecil keduanya sering menghasilkan jumlah warna yang sama.

**Langkah.** Di `cases/benchmarks/` buat 2 sampai 3 berkas YAML dengan format sama:
1. "Ujian menjebak": graf yang membuat Greedy (urut ID) memakai lebih banyak warna dari DSATUR (contoh: graf mahkota atau graf dua tingkat). Verifikasi dengan tracing manual dan catat hasilnya.
2. Graf kecil dari contoh PDF onboarding (segitiga ditambah dua node), hasil minimal 3 warna.
3. Graf acak sedang (sekitar 20 node) dengan seed tetap.

**Selesai bila.** Tiap graf punya catatan hasil Greedy dan DSATUR yang dicek tangan.
**Menunggu.** Format YAML (1.1).

### 2.4 Tes integrasi (3)

`tests/test_pipeline.py`: fixture, parser, loader, model graf, runner, trace. Periksa bahwa trace sesuai skema bagian 8 standar, semua langkah `valid`, dan seluruh graf uji lolos pewarnaan dengan kedua algoritma. Pastikan `pytest -q` hijau di lokal.
**Menunggu.** 1.5, 1.6, 4.2, 3.5. **Dikerjakan paling akhir**, jadi mulai dengan kerangka tes yang di-skip.

### 2.5 Tabel kliping berita (2)

`docs/riset/kliping_berita.md`: baris fakta (waktu, lokasi, korban, pihak yang bertindak, imbauan, area dipagari), kolom sumber 1 sampai 4, kutipan atau parafrase, konsisten atau tidak. Catat perbedaan antar sumber (misalnya SCDF pukul 13.00 atau 13.30), jangan dipilih diam-diam. Catat bahwa keempat sumber berasal dari rujukan yang sama.

### 2.6 Rapikan `ref/` (1)

Pindahkan PDF rujukan (leaflet hornet, dua paper Hardy dan Lewis, detail tugas) ke `ref/`, buat `ref/README.md` berisi daftar judul dan asalnya. PDF tetap tidak di-commit.

### 2.7 Laporan bab 1 dan 2 (2)

Bersihkan sesuai daftar kesalahan di bagian 5 breakdown (IBTimes yang "tidak berhasil dimuat" padahal teksnya sudah ada, perbedaan jam antar sumber, Welsh-Powell dan RLF dihapus dari rumusan dan tujuan). Sisipkan PNG fishbone dan jelaskan bahwa fishbone menurunkan node.

### 2.8 Laporan bab 5 hasil dan keterbatasan (3)

Ringkas hasil perbandingan Greedy dan DSATUR dari trace (jumlah warna, node yang berganti, waktu, urutan sesi), kesimpulan, dan keterbatasan (radius adalah asumsi, durasi sesi sama, jarak ke satu titik, bangunan 3D hanya perkiraan dari OpenStreetMap). **Dikerjakan setelah hasil ada.**

---

## Orang 3: kelas dasar, DSATUR, model graf, tracer (24 poin)

### 3.1 Kelas dasar dan registry (3)

**Tujuan.** Satu antarmuka bersama untuk Greedy dan DSATUR, karena dikerjakan dua orang.

**Langkah.**
1. Tulis `core/coloring_base.py` sesuai bagian "Antarmuka bersama". Bagikan lebih dulu supaya Orang 4 bisa menulis Greedy dan runner.
2. Tulis `is_valid(adj, colors)`: benar bila tidak ada sisi yang kedua ujungnya sama warna.
3. Tulis `algorithms/registry.py` yang mendaftarkan Greedy dan DSATUR berdasarkan nama.
4. Tes: validator pada graf sederhana yang valid dan yang tidak.

**Selesai bila.** Greedy dan DSATUR bisa dipanggil lewat registry dengan antarmuka yang sama.

### 3.2 DSATUR dan `recolor` (4)

**Langkah.**
1. **DSATUR:** pilih node belum berwarna dengan saturasi terbesar (jumlah warna berbeda pada tetangga). Seri: derajat terbesar pada subgraf belum berwarna, lalu ID terkecil. Aturan seri harus tetap supaya hasil bisa diulang.
2. **`recolor`:** warnai ulang node terlepas dengan memilih berdasarkan saturasi yang memperhitungkan warna yang sudah ada. Node yang sudah berwarna tidak berubah.
3. Tes pada graf contoh PDF (segitiga ditambah dua node), graf uji dari Orang 2, dan `is_valid`.

**Selesai bila.** Hasil sama dengan tracing tangan pada graf uji, dan `recolor` hanya mengubah node terlepas.

### 3.3 Model graf `ConflictModel` (3)

**Langkah.**
1. `from_dict` membaca dict YAML dan membuat graf awal dari `conflict` (tak berarah).
2. `apply_event` untuk `hazard_disturbed`: semua zona dengan jarak Euclid ke sarang sampai `radius` saling berkonflik (klik). Kembalikan hanya sisi yang benar-benar baru.
3. `distance_to_hazard` untuk urutan sesi.
4. Tes dengan fixture: radius 3 menambah tiga sisi yang sama dengan hitungan tangan Orang 1. Uji juga radius 0 dan radius sangat besar.

**Menunggu.** `mini.yaml` (1.1).

### 3.4 Urutan sesi (2)

`algorithms/coloring/order_policy.py`: kunci tiap sesi adalah jarak terdekat zona di dalam sesi ke sarang, urut menaik, seri menurut rata-rata jarak lalu nomor warna (bagian 9 standar). Hitung `tunggu_terdekat`, `tunggu_zona_bahaya`, dan pembanding urutan nomor warna.
**Selesai bila.** Pada fixture, sesi yang memuat zona terdekat sarang selalu berurutan pertama.

### 3.5 Tracer (2)

`tracer/exporter.py`: tulis satu JSON per kombinasi skenario, algoritma, kebijakan ke `output/`, sesuai bagian 8 standar (termasuk `order` dan `summary`). Tambahkan validasi skema sederhana.

### 3.6 Trace contoh (1)

**Kerjakan lebih dulu.** Tulis tangan `cases/fixtures/contoh_trace.json` dengan skema bagian 8 untuk fixture mini, minimal 3 step dan satu event. Orang 1 dan 2 memakainya untuk tampilan sebelum runner jadi.

### 3.7 Skrip benchmark (3)

`scripts/benchmark.py`: jalankan Greedy dan DSATUR pada semua graf uji dan semua skenario, lalu keluarkan tabel hasil (jumlah warna, node yang berganti, waktu, ukuran tunggu) ke terminal dan `output/benchmark.md`. Dipakai laporan bab 5.
**Menunggu.** 4.2, 2.3.

### 3.8 README (1)

Cara menjalankan (parser, runner, halaman web), deskripsi kasus, dan tempat screenshot. Isi bagian TODO yang masih ada di README.

### 3.9 Tracing DSATUR (1)

Tabel tracing manual DSATUR (langkah, node, saturasi, derajat, warna, alasan) pada graf kasus dan graf uji untuk laporan bab 4. Bandingkan dengan keluaran program.

### 3.10 Inventaris data (2)

**Tujuan.** Satu tempat untuk semua angka dan asal-usulnya.

Buat `docs/riset/inventaris_data.md` dengan kolom: data, nilai, sumber dan tanggal akses, basis (`fakta`, `data_tambahan`, `asumsi`). Isi minimal: radius pertahanan sarang 2 sampai 4 m (leaflet Landkreis Northeim, spesies pembanding), pagar pengaman sekitar 5 m (leaflet yang sama), jam kejadian dan perbedaan antar sumber, jumlah korban, imbauan, serta nilai asumsi tim: step `t`, radius S1/S2 (42 m dan 46 m), dan definisi fungsional jalur sempit.
**Selesai bila.** Tidak ada angka tanpa sumber atau label asumsi.

### 3.11 Laporan bab 3 landasan teori (2)

Isi 3.1 Teori Graf (graf, simpul, sisi, derajat, graf tak berarah sederhana) dan 3.2 Graph Coloring (definisi pewarnaan, bilangan kromatik, penjadwalan sebagai aplikasi, Greedy, DSATUR). Rujukan: Rosen, Munir, Lewis (2021), Brélaz (1979). Rapikan penomoran bab yang ganda ("BAB III" muncul dua kali).

---

## Orang 4: Greedy, runner, node dan peta, data bangunan (22 poin)

### 4.1 Greedy dan `recolor` (3)

**Langkah.**
1. **Greedy:** urutan node menurut ID, tiap node diberi warna terkecil yang belum dipakai tetangga.
2. **`recolor`:** warnai node terlepas menurut urutan ID. Node yang sudah berwarna tidak berubah.
3. Tes pada graf contoh PDF dan graf uji, dengan `is_valid`. Memakai tes yang sama seperti DSATUR supaya perilakunya konsisten.

**Selesai bila.** Hasil sama dengan tracing tangan Orang 2 pada graf uji.
**Menunggu.** Kelas dasar (3.1).

### 4.2 Runner dinamis (4)

**Tujuan.** Menjalankan skenario langkah demi langkah dan mencatat jadwal tiap langkah.

**Langkah.**
1. Masukan: model graf, algoritma, kebijakan (`local_repair` atau `full_recolor`), dan skenario.
2. Step 0: hitung `initial_adj()`, warnai dengan algoritma.
3. Tiap step yang memiliki event: `apply_event` untuk mendapat sisi baru.
   - `local_repair`: untuk tiap sisi baru yang kedua ujungnya sama warna, lepaskan warna node berderajat lebih kecil (seri: ID lebih besar), lalu `recolor`.
   - `full_recolor`: warnai ulang seluruh graf dari nol.
4. Catat per step: `colors`, `n_colors`, `recolored` (node yang berganti warna dibandingkan step sebelumnya), `edges_added`, `valid`, `ms`.
5. Tes dengan fixture: setelah event semua `valid`, dan `recolored` pada `local_repair` tidak lebih banyak dari `full_recolor` pada kasus fixture.

**Hasil.** `core/coloring_runner.py`, tes.
**Selesai bila.** Menjalankan fixture untuk kedua algoritma dan kedua kebijakan tanpa galat.
**Menunggu.** Kelas dasar (3.1), model graf (3.3), DSATUR (3.2), dan Greedy (4.1).

### 4.3 Daftar node (3)

**Tujuan.** Menentukan zona sebagai node, minimal 20 (target 24 atau lebih).

**Langkah.**
1. Ambil lokasi dari berita: jalur pejalan kaki dekat pohon, Redhill Market (Blok 79), food centre, toilet, Blok 78, pom bensin Shell, area parkir, Redhill Lane, Blok 80.
2. Pecah tiap lokasi menjadi zona kecil (segmen jalur, sisi kios, pintu masuk) supaya jumlahnya cukup dan jaraknya bermakna terhadap radius 3 sampai 30 m.
3. Tulis tiap zona dengan ID, nama, `kind` (`zone` atau `tujuan`), kelompok, dan basis. Satu node `tujuan` (bangunan berlindung). Sarang ditulis sebagai hazard H01, bukan zona.
4. Serahkan ke Orang 1 sebagai teks atau docx. Daftar nama dulu, koordinat menyusul.

**Selesai bila.** Sekurangnya 20 zona, tiap baris punya basis.
**Status.** Daftar versi 2 sudah ada di `docs/model/daftar_node_v2.md`: 24 zona berwarna (Z17 menjadi `T01`), 21 sisi sempit, 14 jalur lebar, R = 42 m, dan koordinat OpenStreetMap (titik acuan H01).

### 4.4 Koordinat dan peta (4)

**Langkah.**
1. Pilih titik acuan di OpenStreetMap (misalnya sudut Blok 78) dan catat lintang dan bujurnya. Itu menjadi `#meta ref_lat` dan `ref_lon`.
2. Catat lintang dan bujur pusat tiap zona, `T01`, dan sarang (di openstreetmap.org klik kanan pada lokasi, pilih *Show address*, atau ambil dari alamat URL). Skrip `scripts/osm_to_meters.py` mengubahnya menjadi meter dari titik acuan (x ke timur, y ke selatan), jadi tidak perlu mengukur jarak satu per satu. Hasilnya perkiraan. Spasi antar zona sebaiknya 5 sampai 15 m.
3. Gambar ulang peta di draw.io dengan skala, sumber, dan tanggal akses. **Jangan memasukkan tangkapan layar Google Maps.**

**Hasil.** Daftar koordinat (docx atau teks) dan `docs/model/peta_redhill.drawio` plus PNG.
**Menunggu.** 4.3.

### 4.5 Tanda sempit atau lebar pada tiap sisi (2)

Tandai tiap jalur fisik di `docs/model/daftar_node_v2.md`. Versi 2 sudah memuat 21 jalur sempit; sisa pekerjaan hanya jalur lebar (opsional, untuk denah 3D) dan lebar perkiraan. Diserahkan ke Orang 1 untuk ditulis sebagai `#edge`.
**Menunggu.** 4.4, dan batas lebar jalur sempit dari inventaris data (3.10).

### 4.6 Data bangunan OpenStreetMap (3)

**Tujuan.** Data bangunan untuk denah 3D, sejajar dengan koordinat node.

**Langkah.**
1. Ambil data bangunan area Redhill dari OpenStreetMap (ekspor atau Overpass), sekitar 300 m di sekitar titik acuan.
2. Tulis `scripts/osm_to_meters.py`: ubah lintang dan bujur menjadi meter dari titik acuan (dipakai untuk bangunan dan juga untuk daftar lintang-bujur zona di tugas 4.4). Rumus: `x = R · Δlon · cos(lat0)` (ke timur) dan `y = −R · Δlat` (ke selatan), dengan `R = 6371000` m dan sudut dalam radian.
3. Tinggi bangunan dari tag `height`, atau `building:levels × 3 m`, atau 12 m bawaan.
4. Simpan hasil statis `docs/model/osm_redhill.json` dengan atribusi "© OpenStreetMap contributors (ODbL)".
5. Periksa: posisi Blok 78, 79, dan pom bensin berada dekat koordinat node yang sudah diukur.

**Hasil.** `scripts/osm_to_meters.py`, `docs/model/osm_redhill.json`.
**Selesai bila.** Bangunan yang tampil di `demo3d.html` sejajar dengan node nyata.
**Menunggu.** Titik acuan (4.4).

### 4.7 Laporan bab 4 dan tracing Greedy (3)

Perbaiki bagian graf: tabel simpul tanpa H1 dan T1 sebagai node yang diwarnai, daftar sisi S0 dan S1 yang konsisten dengan jumlah `|E|` yang tertulis (S1 = Aturan 1 + Aturan 2), peta, dan graf sebelum dan sesudah event. Tambahkan tabel tracing Greedy pada graf kasus dan graf uji.

---

## Urutan pengerjaan

Urutan menurut ketergantungan, tanpa tanggal.

| Orang | Dikerjakan lebih dulu | Lalu |
|---|---|---|
| 1 | 1.1 fixture, 1.2 kerangka fishbone | 1.5 parser, 1.6 loader, 1.7 `Scene3D` |
| 2 | 2.5 kliping, 2.6 `ref/`, 2.3 graf uji | 2.1 `GraphView`, 2.2 halaman web |
| 3 | 3.6 trace contoh, 3.1 kelas dasar, 3.10 inventaris | 3.2, 3.3, 3.4, 3.5 |
| 4 | 4.3 daftar node, 4.4 koordinat | 4.1 Greedy, 4.2 runner, 4.6 data bangunan |

Tugas yang menunggu hasil orang lain (1.3, 2.4, 2.8, 3.7, 3.9, 4.5, 4.7) dikerjakan setelah bahan tersedia.
