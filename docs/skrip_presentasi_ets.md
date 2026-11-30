# Skrip Presentasi ETS — Pemodelan & Optimasi Graf (Case 16: Redhill Market)

- **Topik**: Pemodelan Penjadwalan Evakuasi Bergelombang pada Insiden Serangan Tawon di Redhill Market Menggunakan Pewarnaan Graf Dinamis
- **Domain Graf**: *Dynamic Graph Coloring* (`Greedy Sequential Coloring` vs `DSATUR`, kebijakan `local_repair` vs `full_recolor`)
- **Target Durasi**: **30–40 menit** (~37,5 menit)
- **Pembagian Presenter**: 4 Anggota Tim (Orang 1 / Faqih, Orang 2, Orang 3, Orang 4) dengan porsi seimbang (~8–10 menit/orang)

---

## Ringkasan Pembagian Peran & Estimasi Waktu

| Presenter | Bagian yang Dibawakan | Slide | Estimasi Durasi |
|---|---|---|---|
| **Orang 2** | Pembukaan, Validasi Isu Nyata (Berita), Batasan, Temuan & Penutup | Slide 1, 2, 14, 15, 16 | ~8,0 menit |
| **Orang 1 (Faqih)** | Diagram Fishbone → Graf, Hasil Benchmark, Analisis Kritis & **Live Demo Web 2D/3D** | Slide 3, 11, 12, 13, 16 | ~10,5 menit |
| **Orang 4** | Pemodelan Graf 24 Zona, Aturan Konflik, Data Spasial OSM & Abstraksi Greedy | Slide 4, 5, 6, 7, 16 | ~11,0 menit |
| **Orang 3** | Abstraksi DSATUR, Kebijakan `local_repair` vs `full_recolor`, Urutan Sesi & Pipeline I-P-O | Slide 8, 9, 10, 16 | ~8,0 menit |
| **Total** | **Seluruh Anggota (4 Orang)** | **16 Slide** | **~37,5 menit** |

### Template Timestamp / Chapter (Untuk Deskripsi Video YouTube)
```text
00:00 Pembukaan & Validasi Isu Nyata Redhill Market (Orang 2)
03:30 Analisis Akar Masalah: Diagram Fishbone Ishikawa (Faqih)
06:00 Pemodelan Graf 24 Zona, Aturan Konflik, & Data Spasial OSM (Orang 4)
14:30 Abstraksi Algoritma: Greedy vs DSATUR & Pipeline I-P-O (Orang 4 & Orang 3)
24:30 Eksperimen Komparasi Benchmark & Live Demo Web 2D/3D (Faqih)
32:30 Batasan, Temuan Utama, Future Works, & Refleksi Tim (Orang 2 & Semua)
```

---

## Bagian 1: Isu Kontemporer & Analisis Akar Masalah (~6 Menit)

### Slide 1 — Judul & Perkenalan Tim (Orang 2 · ~1 menit)
> "Assalamualaikum warahmatullahi wabarakatuh. Kami dari kelompok Case 16 akan mempresentasikan Tugas Besar Matematika Diskrit Lanjut dengan judul **Pemodelan Penjadwalan Evakuasi Bergelombang pada Insiden Serangan Tawon di Redhill Market Menggunakan Pewarnaan Graf Dinamis**.
>
> Perkenalkan anggota kami: [sebut nama & NIM Orang 1/Faqih, Orang 2, Orang 3, Orang 4]. Pada presentasi ini, kita akan membahas akar masalah nyata, pemodelan graf 24 zona, perbandingan algoritma Greedy dan DSATUR, simulasi gangguan dinamis beserta demo web 3D interaktif, hingga evaluasi dan rencana pengembangannya."

### Slide 2 — Validasi Isu Nyata & Kliping Berita (Orang 2 · ~2,5 menit)
*Catatan layar: Tampilkan tangkapan layar kliping berita The Straits Times, Mothership, The Star, dan MustShareNews.*

> "Masalah yang kami angkat bukan kasus fiktif. Pada **Jumat, 10 Juli 2026** sekitar pukul 13.00–13.30 waktu setempat, terjadi insiden serangan tawon di jalur pejalan kaki antara **Block 78 Redhill Lane dan SPBU Shell**, dekat **Redhill Market, Singapura**.
>
> Dalam laporan resmi Tanjong Pagar Town Council, SCDF, serta pemberitaan 11–13 Juli 2026, tercatat **empat orang tersengat** dan harus dilarikan ke **Singapore General Hospital (SGH)** sebelum area dipagari (*cordoned off*) dan sarang pada pohon diangkat oleh kontraktor hama.
>
> Urgensi masalahnya jelas: kawasan ini merupakan jalur akses padat yang menghubungkan blok hunian dan fasilitas umum. Jika seluruh warga dari berbagai titik bergerak bersamaan saat evakuasi, justru berisiko menimbulkan penumpukan di jalur sempit maupun di area dekat sarang. Karena itu, kita butuh mekanisme penjadwalan sesi: siapa yang boleh melintas di sesi yang sama, dan siapa yang harus dipisah."

### Slide 3 — Diagram Fishbone Ishikawa → Akar Masalah Graf (Faqih · ~2,5 menit)
*Catatan layar: Tampilkan gambar `docs/fishbone/usecase16tawon-Fishbone.drawio.png`.*

> "Untuk memetakan penyebab risiko di lapangan, kami menyusun **Diagram Fishbone** dengan enam tulang utama: Keberadaan Sarang, Kondisi Lingkungan, Fasilitas & Akses, Manusia, Informasi & Peringatan, serta Penanganan Awal. Di sini kami memisahkan secara jujur mana yang berupa **fakta berita** (kotak biru) dan mana yang merupakan **asumsi pemodelan** (kotak jingga).
>
> Dari enam faktor itu, kami menyoroti dua akar masalah paling krusial untuk dimodelkan ke teori graf: pertama, **penyempitan jalur pejalan kaki** yang membatasi dua zona aktif bersamaan; kedua, **perluasan zona bahaya di sekitar sarang `H01`** saat sarang terganggu.
>
> Menariknya, Fishbone ini tidak berhenti sebagai gambar statis—kami beri tag terstruktur (`#node`, `#edge`, `#meta`) sehingga bisa langsung di-parse otomatis menjadi file skenario YAML."

---

## Bagian 2: Pemodelan Graf, Skala Target, & Justifikasi Aturan (~8,5 Menit)

### Slide 4 — Transformasi ke Komponen Graf & Peta Redhill (Orang 4 · ~3 menit)
*Catatan layar: Tampilkan peta lokasi Redhill dan graf 24 simpul.*

> "Bagaimana kondisi fisik Redhill Market tadi dipetakan ke graf? Kami menggunakan **graf tak berarah dan tak berbobot** (*conflict graph*) $G = (V, E)$ untuk domain **Graph Coloring**.
> - **Vertex ($V$)**: Terdiri dari **24 zona pejalan kaki** (`Z01`–`Z16` dan `Z18`–`Z25`) yang mengelilingi lokasi insiden—memenuhi batas minimal 10–15 simpul. Titik sarang (`H01`) dijadikan acuan jarak, sedangkan titik tujuan aman (`T01` / Redhill Market) tidak ikut diwarnai.
> - **Edge ($E$)**: Menghubungkan dua zona apabila keduanya **berkonflik** dan **tidak boleh dievakuasi pada sesi yang sama**.
> - **Warna (Color)**: Merepresentasikan **label sesi atau gelombang evakuasi** (`#1`, `#2`, dst.), bukan warna fisik bangunan."

### Slide 5 — Aturan Ketetanggaan (Konflik) & Skenario S0, S1, S2 (Orang 4 · ~3 menit)
> "Mengapa dua zona dihubungkan oleh sebuah sisi konflik? Kami merumuskan dua aturan yang eksplisit:
> 1. **Aturan 1 (Jalur Sempit — Skenario `S0`)**: Dua zona dihubungkan jika berbagi koridor akses sempit yang rawan macet bila dilalui bersamaan. Pada kondisi tenang `S0`, terbentuk **21 sisi konflik**.
> 2. **Aturan 2 (Radius Bahaya — Skenario `S1` & `S2`)**: Ketika sarang tawon terganggu, seluruh zona yang berjarak kurang dari atau sama dengan radius $R$ dari `H01` dianggap berada dalam satu zona bahaya bersama, sehingga saling terhubung membentuk **klik (*clique*) konflik**.
>
> Pada skenario utama `S1` dengan radius asumsi `R = 42 m`, jumlah sisi meningkat dari 21 menjadi **34 sisi**. Lalu pada uji sensitivitas `S2` (`R = 46 m`), sisi bertambah lagi menjadi **44 sisi**."

### Slide 6 — Justifikasi Empiris, Skala Meter, & Fakta vs Asumsi (Orang 4 · ~2,5 menit)
> "Agar pemodelan spasialnya akurat dan bukan angka tebakan, seluruh koordinat simpul dan bangunan kami konversi dari **OpenStreetMap (OSM)** ke skala meter riil di sekitar koordinat acuan Redhill Market (`osm_redhill.json`).
>
> Kami juga menyatakan secara transparan batasan asumsi kami: pemberitaan tidak menyebutkan pembagian 24 zona maupun radius `42 m` dan `46 m`. Kedua nilai radius tersebut adalah parameter asumsi simulasi yang kami pilih untuk menguji bagaimana pertambahan konflik memengaruhi jadwal evakuasi."

---

## Bagian 3: Abstraksi Algoritma & Arsitektur Pipeline (~10 Menit)

### Slide 7 — Abstraksi Algoritma Dasar: Greedy Sequential Coloring (Orang 4 · ~2,5 menit)
*Catatan: Jangan membacakan kode baris demi baris—fokus pada mekanisme konseptual.*

> "Untuk menyelesaikan pewarnaan graf konflik ini, kami membandingkan dua algoritma: **Greedy Sequential Coloring** sebagai metode dasar, dan **DSATUR** sebagai metode lanjut.
>
> Secara konseptual, **Greedy** bekerja secara statis mengikuti urutan simpul yang sudah ditetapkan sejak awal. Untuk setiap simpul, ia cukup memeriksa warna tetangga yang sudah diwarnai, lalu memilih warna bilangan bulat terkecil yang masih tersedia. Kelebihannya cepat dan sederhana, tetapi sangat bergantung pada urutan simpul—jika urutannya kurang tepat, jumlah warna bisa membengkak."

### Slide 8 — Abstraksi Algoritma Lanjut: DSATUR (Degree of Saturation) (Orang 3 · ~3 menit)
> "Berbeda dengan Greedy, **DSATUR** tidak memakai urutan statis. Di setiap langkah, DSATUR memilih simpul yang belum diwarnai dengan **derajat saturasi tertinggi**—yaitu simpul yang tetangganya sudah memiliki variasi warna paling banyak. Jika terjadi seri, barulah dipilih simpul dengan derajat graf terbesar.
>
> Secara matematis, DSATUR memprioritaskan simpul yang ruang gerak warnanya paling sempit lebih dulu. Strategi dinamis ini membuatnya jauh lebih tahan terhadap struktur graf yang menjebak."

### Slide 9 — Kebijakan Pembaruan Dinamis (`local_repair` vs `full_recolor`) & Urutan Sesi (Orang 3 · ~2,5 menit)
> "Saat gangguan terjadi dari `S0` ke `S1`, ada dua cara memperbarui warna:
> - **`full_recolor`**: Menghapus semua jadwal lama dan mewarnai ulang seluruh 24 zona dari nol.
> - **`local_repair`**: Hanya mencabut warna zona yang benar-benar terdampak konflik baru, lalu mewarnai ulang zona tersebut saja agar jadwal warga yang sudah tenang tidak ikut teracak.
>
> Setelah warna terbentuk, kami juga menerapkan kebijakan urutan sesi: sesi yang memuat zona terdekat ke sarang `H01`—seperti `Z25` (18,5 m) dan `Z01` (19,2 m)—diprioritaskan berada pada urutan paling awal (`#1`)."

### Slide 10 — Arsitektur Pipeline Input – Proses – Output (Orang 3 · ~2 menit)
*Catatan layar: Tampilkan diagram alur I-P-O.*

> "Secara ringkas, arsitektur pipeline kami berjalan dalam tiga tahap: **Input** berupa file Fishbone bertag yang di-parse menjadi skenario YAML beserta representasi *adjacency list* graf konflik; **Proses** yang mengeksekusi Greedy dan DSATUR pada skenario `S0`, `S1`, dan `S2` dengan dua kebijakan pembaruan; serta **Output** berupa file *trace* JSON berisi metrik warna, jumlah zona berubah, waktu eksekusi, yang langsung divisualisasikan pada web 2D dan 3D."

---

## Bagian 4: Eksperimen Komparasi & Simulasi Graf Dinamis (~8 Menit)

### Slide 11 — Tabel Hasil Benchmark Kasus Utama Redhill Market (Faqih · ~2,5 menit)
*Catatan layar: Tampilkan tabel hasil dari `docs/laporan/bab_5_hasil_dan_pembahasan.md`.*

> "Berikut hasil eksperimen pada 24 zona Redhill Market untuk skenario `S0`, `S1`, dan `S2`. Pertama, seluruh 12 kombinasi pengujian menghasilkan pewarnaan yang **100% valid** (`all_valid = True`).
>
> Kedua, pada jumlah warna (`max_colors`), baik Greedy maupun DSATUR menghasilkan nilai yang **identik** dan sudah mencapai batas bawah teoretis (*clique number*): **3 warna** pada `S0` (segitiga `Z14–Z15–Z18`), **6 warna** pada `S1`, dan **8 warna** pada `S2`.
>
> Ketiga, lihat perbedaan mencolok pada **stabilitas jadwal** (`total_recolored`): pada `S1`, `local_repair` hanya mengubah **4 zona** (`Z01, Z06, Z07, Z25`), jauh lebih stabil dibanding `full_recolor` yang mengubah **9 zona** (Greedy) dan **13 zona** (DSATUR). Pada `S2`, `local_repair` hanya mengubah **6 zona**, dibandingkan **15 zona** dan **20 zona** pada `full_recolor`."

### Slide 12 — Analisis Kritis: Overkill vs Optimal & Uji Graf Menjebak (Faqih · ~2 menit)
> "Dari hasil itu muncul analisis kritis yang menarik: pada graf 24 simpul Redhill Market, Greedy berjalan sedikit lebih cepat (sekitar `0,13–0,20 ms`) dibanding DSATUR (hingga `1,0 ms`), dan jumlah warnanya kebetulan sama karena langsung dikunci oleh ukuran klik. Jadi untuk ukuran graf sekecil ini, DSATUR bisa terlihat sedikit *overkill* dari sisi overhead perhitungan saturasi.
>
> Namun ketika kami uji pada tiga graf pembanding di `cases/benchmarks/`:
> - Pada **`onboarding_5node.yaml`** (segitiga `Z01–Z02–Z03` + cabang), keduanya sama-sama menghasilkan **3 warna** karena terkunci oleh klik segitiga ($\omega(G) = 3$).
> - Pada **`ujian_menjebak.yaml`** (graf bipartit $K_{3,3} - M$) dan **`random_20node_seed42.yaml`** (graf acak 20 simpul), keunggulan DSATUR langsung terlihat: Greedy terjebak di **3 warna** (dan **4 warna** pada graf acak), sedangkan DSATUR berhasil mencapai **2 warna optimal** (dan **3 warna** pada graf acak)."

### Slide 13 — Live Demo Web 2D & 3D Interaktif (Faqih · ~3,5 menit)
*Catatan layar: Buka web visualizer utama (`index.html` lewat server lokal Python), tunjukkan panel perbandingan algoritma, mode 2D (`GraphView`), lalu pindah ke mode 3D.*

> "Sekarang kita lihat langsung simulasinya di web visualisasi 2D dan 3D kawasan Redhill Market.
> 1. **Perbandingan Langsung Algoritma & Kebijakan**: Di panel kontrol kita bisa memilih skenario (`S0`, `S1`, `S2`) serta 4 kombinasi algoritma (`DSATUR` / `Greedy` dengan `Local Repair` / `Full Recolor`). Di kotak perbandingan terlihat langsung ringkasan **DSATUR vs Greedy**—berapa jumlah warna dan berapa zona yang mengalami *recolored*.
> 2. **Urutan Pewarnaan di Graf 2D (`GraphView`)**: Saat timeline digeser di mode 2D, kita bisa melihat urutan pemilihan simpul asli yang berbeda antara Greedy dan DSATUR sebelum masuk ke tahap evakuasi.
> 3. **Simulasi 3D Evakuasi Bergelombang**: Saat kita beralih ke mode 3D pada kondisi **`S0` (Tenang)**, sarang tawon `H01` dan tujuan `T01` (Redhill Market) terlihat dengan 21 sisi konflik jalur sempit (**3 sesi**). Masuk ke **`S1` (`R = 42 m`)** atau **`S2` (`R = 46 m`)**, muncul lingkaran radius bahaya yang menambah konflik menjadi **6 gelombang** (`S1`) atau **8 gelombang** (`S2`). Gelombang berangkat berurutan dari zona terdekat ke sarang menuju `T01`, sambil menyorot hanya zona yang sedang aktif agar tidak ada dua zona berkonflik yang bergerak bersamaan."

---

## Bagian 5: Batasan, Temuan Utama, & Pengembangan (~5 Menit)

### Slide 14 — Batasan Penelitian (Orang 2 · ~1,5 menit)
> "Ada beberapa batasan pada model kami saat ini: pertama, radius `42 m` dan `46 m` masih merupakan asumsi simulasi, bukan jarak biologis tawon; kedua, durasi tiap sesi dianggap seragam dan belum memperhitungkan kapasitas fisik jalan maupun jumlah warga per zona; ketiga, jarak masih diukur ke titik pusat zona, dan tinggi bangunan 3D merupakan estimasi dari OpenStreetMap."

### Slide 15 — Temuan Utama & Rencana Tindak Lanjut (Future Works) (Orang 2 · ~2 menit)
> "Temuan utama kami: pemodelan konflik Redhill Market membuktikan bahwa **kebijakan `local_repair` mampu menjaga stabilitas jadwal** (hanya mengubah 4–6 zona saat darurat) tanpa mengorbankan optimalitas jumlah sesi.
>
> Jika proyek ini dilanjutkan ke penelitian atau Tugas Akhir, ada tiga arah pengembangan paling mendesak: integrasi data kepadatan/lalu lintas real-time untuk mengganti asumsi statis, pengembangan ke **Weighted / Capacitated Graph Coloring** agar waktu tempuh dan lebar jalan ikut menjadi bobot, serta eksplorasi metaheuristik seperti *Tabu Search* untuk skala ratusan zona."

### Slide 16 — Penutup & Refleksi Peran Tim (Semua · ~1,5 menit / ~20 detik per orang)
