# Daftar Node Versi 2

Menggantikan versi 1 (dihapus). Bersumber dari laporan tim (Tabel 4.2, 4.3, 4.4; lebar jalur dari citra Google Maps diakses 21 Oktober 2026, koordinat dari OpenStreetMap), pembaruan 14 November 2026. Format ID mengikuti [standar_tag_dan_skenario.md](../standar_tag_dan_skenario.md). Penomoran zona berbeda dari versi 1 (mis. halte sekarang Z25, Z24 adalah Blok 78 barat), jadi jangan dicampur.

## Ringkasan

- 25 zona `Z01`..`Z25`. `Z17` adalah tempat berlindung (`T01`, `kind=tujuan`), jadi **24 zona berwarna**.
- `H01` (sarang) hanya titik acuan jarak, bukan node. `H01` juga menjadi titik acuan koordinat, jadi posisinya (0,0).
- Sisi S0: **21** sisi konflik, membentuk 5 komponen terhubung. `Z01`, `Z11`, `Z12` tidak berkonflik dengan siapa pun pada S0. Ada segitiga `Z14-Z15-Z18`, jadi S0 butuh sedikitnya 3 warna.
- **Jalur sempit ditentukan secara fungsional**, bukan dengan ambang lebar: ruas yang menjadi jalur utama menuju tempat berlindung dan hanya dapat dilalui satu kelompok sekaligus (laporan bagian 4.3 dan 4.9). Lebar hanya informasi pendukung, galat ±1 m, dan sebagian ruas tidak terukur.
- S1 (R = 42 m): 6 zona dalam radius (`Z25`, `Z01`, `Z06`, `Z02`, `Z08`, `Z07`) saling berkonflik. Dari 15 pasangan, `Z07-Z08` dan `Z07-Z25` sudah ada di S0, sehingga **13 sisi baru** dan |E| = 34. Klik 6 simpul berarti S1 butuh sedikitnya 6 warna.
- 14 jalur lebar juga dicatat (tidak menjadi konflik), termasuk `Z16-T01` sebagai konektivitas ke tempat berlindung.

## Zona

`pos` dalam meter dari `H01` (x ke timur, y ke selatan). Jarak ke H01 dihitung dari `pos`, jadi konsisten dengan Tabel 4.4 laporan.

| ID | Kelompok | Tetangga konflik (S0) | Derajat | pos (x, y) | lintang, bujur | Jarak ke H01 (m) | Keterangan |
|---|---|---|---|---|---|---|---|
| Z01 | timur | – | 0 | 8.0, 17.5 | 1.288358, 103.819234 | 19.2 | Gedung 682 bagian utara, tepat di selatan H01 |
| Z02 | timur | Z03, Z04 | 2 | 32.8, 7.2 | 1.288450, 103.819457 | 33.6 | SPBU Shell sisi barat |
| Z03 | timur | Z02, Z05 | 2 | 50.5, 7.9 | 1.288444, 103.819616 | 51.1 | SPBU Shell sisi timur |
| Z04 | timur | Z02, Z05, Z06 | 3 | 35.8, 27.9 | 1.288264, 103.819484 | 45.4 | Bangunan 603 sisi barat |
| Z05 | timur | Z03, Z04 | 2 | 58.6, 27.9 | 1.288264, 103.819689 | 64.9 | Bangunan 603 sisi timur |
| Z06 | timur | Z04 | 1 | 2.1, 32.1 | 1.288226, 103.819181 | 32.2 | Gedung 682 bagian selatan |
| Z07 | koridor | Z08, Z23, Z25 | 3 | -38.1, 3.7 | 1.288482, 103.818819 | 38.3 | Koridor utara dekat Madam Chan Fortune Telling |
| Z08 | koridor | Z07, Z09, Z22 | 3 | -35.5, 12.7 | 1.288401, 103.818843 | 37.7 | Koridor beratap merah bagian utara |
| Z09 | koridor | Z08, Z10 | 2 | -37.2, 25.5 | 1.288286, 103.818827 | 45.1 | Koridor bagian tengah |
| Z10 | koridor | Z09, Z13 | 2 | -38.1, 37.7 | 1.288176, 103.818819 | 53.6 | Koridor bagian bawah dekat Redhill Ln |
| Z11 | redhill_ln | – | 0 | -18.7, 52.8 | 1.288040, 103.818994 | 56.0 | Redhill Ln dekat penanda Block 80 |
| Z12 | redhill_ln | – | 0 | -3.9, 53.7 | 1.288032, 103.819127 | 53.8 | Redhill Ln sisi timur, dekat Block 81 |
| Z13 | koridor | Z10, Z14 | 2 | -33.2, 59.7 | 1.287978, 103.818863 | 68.3 | Ujung selatan koridor, masuk area parkir Block 80 |
| Z14 | parkir | Z13, Z15, Z18 | 3 | -45.0, 60.4 | 1.287972, 103.818757 | 75.3 | Area parkir di sisi timur Redhill Market |
| Z15 | parkir | Z14, Z16, Z18 | 3 | -45.0, 69.1 | 1.287894, 103.818757 | 82.5 | Sisi timur Redhill Market bagian utara |
| Z16 | parkir | Z15 | 1 | -45.0, 79.8 | 1.287797, 103.818757 | 91.6 | Sisi timur Redhill Market, tepat di utara T01 |
| Z18 | parkir | Z14, Z15 | 2 | -60.9, 55.7 | 1.288014, 103.818614 | 82.5 | Area parkir utara Redhill Market (timur) |
| Z19 | parkir | Z21 | 1 | -80.6, 53.7 | 1.288032, 103.818437 | 96.9 | Area parkir utara Redhill Market (barat) |
| Z20 | blok78 | Z24 | 1 | -74.8, 31.0 | 1.288236, 103.818489 | 81.0 | Area terbuka selatan Blok 78 (barat) |
| Z21 | blok78 | Z19, Z23 | 2 | -58.7, 30.2 | 1.288243, 103.818634 | 66.0 | Area terbuka selatan Blok 78 (timur) |
| Z22 | koridor | Z08 | 1 | -43.0, 32.2 | 1.288225, 103.818775 | 53.7 | Ruang terbuka kecil antara Z21 dan koridor Z08-Z09 |
| Z23 | blok78 | Z07, Z21, Z24 | 3 | -46.8, 13.9 | 1.288390, 103.818741 | 48.8 | Blok 78 bagian timur, dekat Madam Chan |
| Z24 | blok78 | Z20, Z23 | 2 | -66.7, 13.9 | 1.288390, 103.818562 | 68.1 | Blok 78 bagian barat |
| Z25 | halte | Z07 | 1 | -16.5, -8.6 | 1.288592, 103.819014 | 18.6 | Halte bus dan trotoar Tiong Bahru Rd |

Tempat berlindung: `T01` (ID asal `Z17`), Redhill Market sisi timur, `pos` = -14.0, 150.7 (1.287160, 103.819036), 151.3 m dari H01. Sarang: `H01` (ID asal `H1`), `pos` = 0.0, 0.0 (1.288515, 103.819162), dipakai sebagai titik acuan `#meta ref_lat` dan `ref_lon`.

## Jalur fisik (laporan Tabel 4.3)

Lebar perkiraan dari citra Google Maps, galat ±1 m. "–" berarti tidak terukur (tertutup kanopi atau bayangan). Lebar tidak menentukan sempit atau lebar (lihat Ringkasan).

### Jalur sempit, menjadi sisi konflik S0 (21)

| Ruas | Lebar (m) | | Ruas | Lebar (m) | | Ruas | Lebar (m) |
|---|---|---|---|---|---|---|---|
| Z02-Z03 | 7 | | Z07-Z25 | – | | Z14-Z18 | 5 |
| Z02-Z04 | 6 | | Z08-Z09 | 4,5–5 | | Z15-Z16 | 4,5 |
| Z03-Z05 | 8 | | Z08-Z22 | 8 | | Z15-Z18 | – |
| Z04-Z05 | 6 | | Z09-Z10 | 4,5 | | Z19-Z21 | – |
| Z04-Z06 | 11 (lajur aspal 6) | | Z10-Z13 | 4,5 | | Z20-Z24 | – |
| Z07-Z08 | 5 | | Z13-Z14 | – | | Z21-Z23 | – |
| Z07-Z23 | – | | Z14-Z15 | 4,5 | | Z23-Z24 | 3–4 |

### Jalur lebar, tidak menjadi konflik (14)

Z01-Z02 (11), Z01-Z04 (11), Z01-Z06 (7), Z06-Z10 (8–10), Z08-Z23 (8), Z09-Z22 (8), Z10-Z11 (8–10), Z11-Z12 (8–10), Z11-Z13 (–), Z18-Z19 (5), Z20-Z21 (–), Z21-Z22 (8), Z22-Z23 (8), dan Z16-T01 (konektivitas ke tempat berlindung, tidak tercantum di Tabel 4.3).

## Sisi konflik S0 (21)

Z02-Z03, Z02-Z04, Z03-Z05, Z04-Z05, Z04-Z06, Z07-Z08, Z07-Z23, Z07-Z25, Z08-Z09, Z08-Z22, Z09-Z10, Z10-Z13, Z13-Z14, Z14-Z15, Z14-Z18, Z15-Z16, Z15-Z18, Z19-Z21, Z20-Z24, Z21-Z23, Z23-Z24.

## Sisi tambahan S1 (R = 42 m, 13)

Z01-Z02, Z01-Z06, Z01-Z07, Z01-Z08, Z01-Z25, Z02-Z06, Z02-Z07, Z02-Z08, Z02-Z25, Z06-Z07, Z06-Z08, Z06-Z25, Z08-Z25.

## Sensitivitas terhadap R

Zona terdekat H01: Z25 (18,6), Z01 (19,2), Z06 (32,2), Z02 (33,6), Z08 (37,7), Z07 (38,3), Z09 (45,1), Z04 (45,4), Z23 (48,8).

| R | Zona dalam radius | Sisi baru | \|E\| | Batas bawah warna | Dipakai |
|---|---|---|---|---|---|
| 30 m | Z01, Z25 | 1 | 22 | 3 (dari segitiga S0) | – |
| 35 m | Z01, Z02, Z06, Z25 | 6 | 27 | 4 | – |
| 40 m | Z01, Z02, Z06, Z07, Z08, Z25 | 13 | 34 | 6 | – |
| **42 m** | Z01, Z02, Z06, Z07, Z08, Z25 | 13 | 34 | 6 | **S1** |
| **46 m** | + Z04, Z09 | 23 | 44 | 8 | **S2** (what-if, usulan; belum ada di laporan) |

R = 42 m dipilih karena berada di celah antara Z07 (38,3 m) dan Z09 (45,1 m), sehingga keanggotaan radius tidak berubah oleh pergeseran titik sekitar 3 m.

## Catatan

1. Laporan dan standar sama-sama memakai "kurang dari R". Tidak ada zona yang tepat berada di 42 m atau 46 m.
2. `T01` berjarak ±77 m dari `Z16`, padahal `Z16` disebut "tepat di utara T01" dan dihubungkan langsung oleh `Z16-T01`. Koordinat T01 perlu dicek ulang di OpenStreetMap.
3. Seluruh pembagian zona adalah rancangan tim, jadi basis node = `asumsi`.
