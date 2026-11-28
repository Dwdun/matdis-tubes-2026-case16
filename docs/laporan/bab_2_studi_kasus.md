# BAB II STUDI KASUS DAN ANALISIS MASALAH

## 2.1 Ringkasan Kasus
Berita yang diacu melaporkan serangan tawon di dekat Redhill Market, Singapura, pada 10 Juli 2026. Tujuan proyek ini bukan menyatakan bahwa *Graph Coloring* digunakan pada saat insiden nyata, melainkan menjawab pertanyaan pemodelan: *jika beberapa zona di sekitar lokasi kejadian perlu dikelola dalam sesi terpisah karena konflik akses dan kedekatan bahaya, bagaimana zona-zona tersebut dijadwalkan?*

| Unsur | Keterangan |
|---|---|
| **Waktu** | Jumat, 10 Juli 2026 siang; laporan menyebut pemberitahuan Town Council sekitar pukul 13.00 dan panggilan SCDF sekitar pukul 13.30. |
| **Lokasi** | Jalur pejalan kaki antara Block 78 Redhill Lane dan SPBU Shell, dekat Redhill Market, Singapura. |
| **Objek** | Sarang tawon pada pohon di dekat jalur pejalan kaki. |
| **Subjek** | Empat orang yang tersengat dan dibawa ke Singapore General Hospital (SGH), Tanjong Pagar Town Council, SCDF, serta kontraktor pengendalian hama. |
| **Tindakan** | Area terdampak dipagari (*cordoned off*), kontraktor hama dipanggil untuk mengangkat sarang, lalu area dinyatakan aman untuk umum. |

## 2.2 Kliping Berita
Sumber berita yang dikumpulkan merujuk pada peristiwa yang sama (10 Juli 2026) dan mengutip pernyataan resmi yang sama (Tanjong Pagar Town Council dan SCDF) serta laporan saksi dari *Shin Min Daily News*. Tabel kliping lengkap beserta perbandingan per sumber disimpan di [docs/riset/kliping_berita.md](../riset/kliping_berita.md).

| Sumber | Tanggal Terbit | Informasi yang Digunakan | Catatan Konsistensi |
|---|---|---|---|
| **The Straits Times** | 13 Jul 2026 | Insiden 10 Jul, lokasi antara Block 78 dan SPBU Shell, 4 orang ke SGH, area dipagari dan sarang diangkat. | Merangkum pemberitahuan SCDF dan Town Council sekitar pukul 13.00. |
| **Mothership** | 11 Jul 2026 | Rincian waktu laporan Town Council (~13.00) dan panggilan SCDF (~13.30), 4 korban (2 laki-laki, 2 perempuan menurut saksi), imbauan Town Council. | Mencatat perbedaan waktu 13.00 vs 13.30 secara eksplisit. |
| **The Star** | 13 Jul 2026 | Ringkasan insiden 10 Jul, 4 orang dirawat di SGH, respons SCDF dan Town Council, pengamanan area. | Berasal dari rujukan berita Singapura yang sama. |
| **MustShareNews / Malay Mail** | 13 Jul 2026 | Rincian saksi (*Shin Min Daily News*) mengenai lansia yang jatuh/tersengat, 4 orang ke SGH, sarang diangkat. | Membedakan kesaksian warga dari pernyataan resmi otoritas. |

## 2.3 Inventaris Fakta dan Asumsi
Seluruh angka dipisahkan secara tegas antara **fakta berita**, **data pembanding**, dan **asumsi pemodelan** pada [docs/riset/inventaris_data.md](../riset/inventaris_data.md). Berita tidak menyebutkan pembagian 24 zona, batas lebar jalur sempit, radius bahaya `42 m` / `46 m`, maupun jadwal evakuasi bergelombang; seluruh parameter tersebut adalah rancangan simulasi tim.

## 2.4 Batas Interpretasi dan Skenario
- **Simpul (`V`)**: 24 zona pejalan kaki (`Z01`–`Z16`, `Z18`–`Z25`). Titik sarang (`H01`) hanya menjadi acuan jarak dan tujuan evakuasi (`T01`/`Z17`) tidak ikut diwarnai.
- **Sisi (`E`)**: Hubungan konflik antarzona.
- **Warna**: Label sesi/gelombang.
- **Skenario**:
  - `S0` (sarang tenang): hanya konflik Aturan 1 (jalur sempit utama).
  - `S1` (sarang terganggu, `R = 42 m`): pada step event (`EV1`), zona dalam radius `42 m` dari `H01` membentuk klik konflik tambahan (Aturan 1 + Aturan 2).
  - `S2` (uji sensitivitas, `R = 46 m`): skenario *what-if* dengan radius diperbesar menjadi `46 m`.

## 2.5 Analisis Penyebab Risiko Menggunakan Diagram Fishbone
Diagram *fishbone* digunakan sebagai model *use case* terstruktur yang menurunkan simpul zona (`#node`) dan sisi jalur (`#edge`) secara langsung ke dalam berkas skenario YAML melalui parser otomatis (`cases/fishbone_parser.py`).

![Diagram Fishbone Use Case Case 16](../fishbone/usecase16tawon-Fishbone.drawio.png)

Diagram di atas memetakan faktor risiko ke enam tulang utama (*Keberadaan Sarang*, *Kondisi Lingkungan*, *Fasilitas dan Akses*, *Manusia*, *Informasi dan Peringatan*, serta *Penanganan Awal*). Kotak berwarna biru merepresentasikan fakta dari pemberitaan, sedangkan kotak berwarna jingga menunjukkan keterbatasan data atau asumsi pemodelan yang dilengkapi melalui studi literatur dan penetapan parameter pada Bab III dan Bab IV.
