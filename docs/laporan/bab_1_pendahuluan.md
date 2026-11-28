# BAB I PENDAHULUAN

## 1.1 Latar Belakang
Insiden serangan tawon di dekat Redhill Market, Singapura, dilaporkan terjadi pada Jumat, 10 Juli 2026. Dalam pemberitaan yang terbit pada 11–13 Juli 2026, empat orang dilaporkan dibawa ke Singapore General Hospital (SGH) setelah tersengat tawon. Sarang tawon ditemukan pada pohon di jalur pejalan kaki antara Block 78 Redhill Lane dan SPBU Shell. Area terdampak kemudian diamankan (*cordoned off*), kontraktor pengendalian hama dipanggil untuk mengangkat sarang, lalu area dinyatakan aman kembali untuk umum.

Apabila area di sekitar jalur pejalan kaki dan fasilitas umum tersebut dibagi menjadi zona-zona kecil yang berpotensi berkonflik saat penanganan atau evakuasi berlangsung, muncul persoalan penjadwalan: zona mana saja yang tidak boleh aktif pada sesi yang sama. Permasalahan ini dapat dimodelkan sebagai **pewarnaan graf dinamis** (*dynamic graph coloring*), di mana simpul merepresentasikan zona, sisi merepresentasikan konflik antarzona (baik karena jalur sempit maupun kedekatan dengan sarang saat terganggu), dan warna merepresentasikan label sesi.

## 1.2 Rumusan Masalah
1. Bagaimana wilayah di sekitar lokasi insiden Redhill Market dapat direpresentasikan sebagai graf konflik tak berarah?
2. Bagaimana hubungan konflik antarzona ditentukan berdasarkan aturan jalur sempit (Aturan 1) dan asumsi radius bahaya saat sarang terganggu (Aturan 2)?
3. Bagaimana perbandingan hasil strategi **Greedy Sequential Coloring** dan **DSATUR** serta kebijakan perbaikan dinamis (`local_repair` vs `full_recolor`) pada graf kasus dan graf uji?
4. Berapa jumlah warna (sesi) yang dihasilkan, bagaimana urutan sesi berdasarkan jarak ke sarang, dan apakah seluruh pewarnaan memenuhi validitas konflik yang ditetapkan?

## 1.3 Tujuan
1. Membentuk model graf konflik dari zona-zona di sekitar lokasi insiden Redhill Market yang diturunkan secara terstruktur dari diagram *fishbone* berformat *use case*.
2. Menerapkan algoritma pewarnaan graf **Greedy** dan **DSATUR** untuk mengelompokkan zona yang tidak saling berkonflik ke dalam sesi yang sama.
3. Mengevaluasi validitas pewarnaan, jumlah sesi, jumlah zona yang berganti warna (*recolored*), serta waktu eksekusi pada skenario tenang (`S0`) dan pasca-kejadian (`S1`, `S2`).
4. Menjelaskan batasan dan asumsi model agar hasil pemodelan tidak disalahartikan sebagai prosedur keselamatan atau evakuasi resmi di lapangan.

## 1.4 Batasan Masalah
1. Kasus acuan adalah insiden serangan tawon di dekat Redhill Market, Singapura, pada 10 Juli 2026.
2. Pembagian 24 zona berwarna, penetapan tujuan (`T01`), titik sarang (`H01`), hubungan konflik, radius pengaruh (`R = 42 m` pada `S1` dan `R = 46 m` pada `S2`), serta durasi sesi merupakan rancangan pemodelan kelompok, bukan data resmi dari pemberitaan atau otoritas setempat.
3. Warna pada graf berarti label sesi/gelombang, bukan warna fisik, tingkat bahaya, atau instruksi evakuasi resmi.
4. Model tidak memperhitungkan arah angin, pergerakan tawon, kapasitas riil jalur, maupun keputusan petugas di lapangan.
5. Bangunan 3D pada visualisasi hanya perkiraan dari data OpenStreetMap (tinggi berdasarkan tag `height`, `building:levels × 3 m`, atau bawaan `12 m`).
