# Daftar Node Versi 1 (dari Orang 4)

Disalin dari daftar yang dikirim, lalu dirapikan. **Belum final.** Masih ada yang perlu diputuskan (lihat bagian bawah). Format ID mengikuti [standar_tag_dan_skenario.md](../standar_tag_dan_skenario.md).

## Zona (23 node berwarna)

| ID | ID di daftar asal | Keterangan lokasi | Tetangga langsung | Derajat (antar zona) |
|---|---|---|---|---|
| Z01 | Z1 | Gedung 682 bagian utara, tepat di selatan H1. | Z06, Z04, Z02, H01 | 3 |
| Z02 | Z2 | Pom bensin Shell (sisi barat). | Z03, Z01, Z04, H01 | 3 |
| Z03 | Z3 | Pom bensin Shell (sisi timur). | Z02, Z05, H01 | 2 |
| Z04 | Z4 | Bangunan kelabu (603) di selatan Shell (sisi barat). | Z01, Z02, Z05, Z06 | 4 |
| Z05 | Z5 | Bangunan kelabu (603) sisi timur. | Z03, Z04 | 2 |
| Z06 | Z6b | Gedung 682 bagian selatan. (di daftar asal: Z6 bawah) | Z01, Z04, Z10 | 3 |
| Z07 | Z7 | Area koridor utara dekat Madam Chan Fortune Telling & Geomancy. | Z08, Z23, H01 | 2 |
| Z08 | Z8 | Koridor beratap merah, bagian utara. | Z07, Z09, Z23 | 3 |
| Z09 | Z9 | Koridor, bagian tengah. | Z08, Z10, Z21 | 3 |
| Z10 | Z10 | Koridor, bagian bawah dekat Redhill Ln. | Z09, Z06, Z13, Z11 | 4 |
| Z11 | Z11 | Redhill Ln dekat penanda Block 80. | Z10, Z12 | 2 |
| Z12 | Z12 | Redhill Ln sisi timur Block 80. | Z11 | 1 |
| Z13 | Z13 | Ujung selatan koridor, masuk ke area parkir/akses Block 80. | Z10, Z14, Z15 | 3 |
| Z14 | Z14 | Parkir sisi barat Z13 / di sebelah timur Redhill Market. | Z13, Z18 | 2 |
| Z15 | Z15 | Block 80 (bangunan memanjang di timur pasar), bagian utara. | Z13, Z16 | 2 |
| Z16 | Z16 | Block 80 (bangunan memanjang di timur pasar), bagian tengah. | Z15, T01 | 1 |
| Z18 | Z18 | Area parkir di utara Redhill Market (sisi timur). | Z14, Z19 | 2 |
| Z19 | Z19 | Area parkir di utara Redhill Market (sisi barat). | Z18 | 1 |
| Z20 | Z20 | Area terbuka/taman di selatan Block 78 (sisi barat). | Z21, Z22 | 2 |
| Z21 | Z21 | Area terbuka/taman di selatan Block 78 (sisi timur). | Z20, Z23, Z09 | 3 |
| Z22 | Z22 | Block 78 bagian barat (dekat MoneyMax Pawnshop). | Z20, Z23 | 2 |
| Z23 | Z23 | Block 78 bagian timur (dekat Madam Chan). | Z22, Z21, Z07, Z08 | 4 |
| Z24 | Z6a | Sekitar halte bus di Tiong Bahru Road. (di daftar asal: Z6 atas) | H01 | 0 |

## Tempat berlindung (bukan node berwarna)

| ID | ID di daftar asal | Keterangan lokasi | Tetangga langsung |
|---|---|---|---|
| T01 | Z17 | Block 80 (bangunan memanjang di timur pasar), bagian selatan. Dipilih sebagai tempat berlindung. | Z16 |

## Sumber bahaya (bukan node)

| ID | ID di daftar asal | Keterangan | Zona yang bertetangga |
|---|---|---|---|
| H01 | H1 | Sarang tawon di jalur antara Block 78 dan Shell, sisi utara gedung 682 dekat Tiong Bahru Rd. | Z01, Z02, Z03, Z24, Z07 |

## Sisi: jalur fisik antar zona (perlu ditandai)

Tetangga langsung adalah **konektivitas fisik**. Aturan konflik: jalur **sempit** berkonflik (zona tidak boleh bergerak bersamaan), jalur **lebar** tidak berkonflik secara bawaan. Ini berlaku sebelum event radius sarang. Isi kolom **Sempit?** (`ya` atau `tidak`) dan, bila bisa, **Lebar** (meter, perkiraan).

| No | Zona A | Zona B | Sempit? | Lebar (m) |
|---|---|---|---|---|
| 1 | Z01 | Z02 | | |
| 2 | Z01 | Z04 | | |
| 3 | Z01 | Z06 | | |
| 4 | Z02 | Z03 | | |
| 5 | Z02 | Z04 | | |
| 6 | Z03 | Z05 | | |
| 7 | Z04 | Z05 | | |
| 8 | Z04 | Z06 | | |
| 9 | Z06 | Z10 | | |
| 10 | Z07 | Z08 | | |
| 11 | Z07 | Z23 | | |
| 12 | Z08 | Z09 | | |
| 13 | Z08 | Z23 | | |
| 14 | Z09 | Z10 | | |
| 15 | Z09 | Z21 | | |
| 16 | Z10 | Z11 | | |
| 17 | Z10 | Z13 | | |
| 18 | Z11 | Z12 | | |
| 19 | Z13 | Z14 | | |
| 20 | Z13 | Z15 | | |
| 21 | Z14 | Z18 | | |
| 22 | Z15 | Z16 | | |
| 23 | Z18 | Z19 | | |
| 24 | Z20 | Z21 | | |
| 25 | Z20 | Z22 | | |
| 26 | Z21 | Z23 | | |
| 27 | Z22 | Z23 | | |

Total **27** sisi antar zona. Satu jalur lagi, **Z16 ke T01** (menuju tempat berlindung), ditulis sebagai jalur fisik tetapi tidak pernah berkonflik karena tempat berlindung tidak diwarnai. Kelima zona yang bertetangga dengan H01 (Z01, Z02, Z03, Z07, Z24) bukan sisi: dipakai sebagai pemeriksaan bahwa zona itu masuk dalam radius sarang setelah koordinat tersedia.

## Perubahan dari daftar asal

- ID diseragamkan menjadi dua digit (`Z1` menjadi `Z01`, `H1` menjadi `H01`).
- Daftar asal memuat **dua node bernama Z6** (bawah dan atas). Dipisah: **Z06** (bawah, gedung 682 bagian selatan) dan **Z24** (atas, sekitar halte bus).
- Z17 dijadikan **tempat berlindung** (ID `T01`), jadi bukan zona berwarna. Jumlah zona berwarna 23, memenuhi syarat minimal 20.

## Hasil pemeriksaan otomatis

- Semua sisi simetris dan tiap derajat cocok dengan daftar tetangga.
- 27 sisi antar zona, 1 jalur ke tempat berlindung (Z16 ke T01), dan 5 sisi ke H01.
- Graf zona terpisah menjadi dua bagian: 22 zona terhubung, dan **Z24 sendirian** (hanya bertetangga dengan sarang).
- Segitiga (tiga zona saling bertetangga): Z01-Z02-Z04, Z01-Z04-Z06, Z07-Z08-Z23. Tidak ada empat zona yang saling bertetangga, jadi kondisi awal membutuhkan 3 warna.

## Belum diputuskan

1. **Tandai tiap sisi sempit atau lebar** (tabel di atas) dan tetapkan satu angka batas lebar jalur sempit (mis. 3 m). *Arti tetangga sudah diputuskan:* konektivitas fisik, hanya jalur sempit yang berkonflik.
2. *Sudah diputuskan:* tempat berlindung adalah Z17 (Block 80 bagian selatan), menjadi `T01`.
3. **Koordinat belum ada.** Catat lintang-bujur pusat tiap zona, T01, dan sarang, serta satu titik acuan. Skrip mengubahnya menjadi `pos` dalam meter.
4. **Kelompok orang** (`group`, opsional) dan **basis** (`fakta`, `data_tambahan`, `asumsi`) tiap node belum ditulis. Usulan: semua `asumsi`, karena pembagian zona adalah rancangan tim.
