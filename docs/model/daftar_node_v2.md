# Daftar Node Versi 2

Menggantikan versi 1 (dihapus). Bersumber dari laporan tim (bagian 4.2, 4.7, 4.8; peta Google Maps, diakses 21 Oktober 2026), pembaruan 3 November 2026. Format ID mengikuti [standar_tag_dan_skenario.md](../standar_tag_dan_skenario.md). Penomoran zona berbeda dari versi 1 (mis. halte sekarang Z25, Z24 adalah Blok 78 barat), jadi jangan dicampur.

## Ringkasan

- 25 zona `Z01`..`Z25`. `Z17` adalah tempat berlindung (`T01`, `kind=tujuan`), jadi **24 zona berwarna**.
- `H01` (sarang) hanya titik acuan jarak, bukan node.
- Sisi S0: **21** sisi konflik (jalur sempit, lebar ≤ 3 m), membentuk 5 komponen terhubung. `Z01`, `Z11`, `Z12` tidak berkonflik dengan siapa pun pada S0.
- S1 (R = 35 m): 5 zona dalam radius (`Z01`, `Z25`, `Z07`, `Z02`, `Z06`) saling berkonflik. Dari 10 pasangan, `Z07-Z25` sudah ada di S0, sehingga **9 sisi baru** dan |E| = 30. Klik 5 simpul berarti S1 butuh sedikitnya 5 warna.
- Jalur lebar tidak dicantumkan di sumber (tidak berpengaruh pada konflik). Hanya `Z16-T01` ditulis sebagai konektivitas.

## Zona

| ID | Kelompok | Tetangga konflik (S0) | Derajat | Keterangan | Jarak ke H01 (m, perkiraan) |
|---|---|---|---|---|---|
| Z01 | timur | – | 0 | Gedung 682 bagian utara, tepat di selatan H01 | 19 |
| Z02 | timur | Z03, Z04 | 2 | Shell sisi barat | 32 |
| Z03 | timur | Z02, Z05 | 2 | Shell sisi timur | |
| Z04 | timur | Z02, Z05, Z06 | 3 | Bangunan 603 sisi barat | |
| Z05 | timur | Z03, Z04 | 2 | Bangunan 603 sisi timur | |
| Z06 | timur | Z04 | 1 | Gedung 682 bagian selatan | 34 |
| Z07 | koridor | Z08, Z23, Z25 | 3 | Koridor utara dekat Madam Chan Fortune Telling | 30 |
| Z08 | koridor | Z07, Z09, Z22 | 3 | Koridor beratap bagian utara | 39 |
| Z09 | koridor | Z08, Z10 | 2 | Koridor bagian tengah | |
| Z10 | koridor | Z09, Z13 | 2 | Koridor bagian bawah dekat Redhill Ln | |
| Z11 | redhill_ln | – | 0 | Redhill Ln dekat penanda Block 80 | |
| Z12 | redhill_ln | – | 0 | Redhill Ln sisi timur, dekat Block 81 | |
| Z13 | koridor | Z10, Z14 | 2 | Ujung selatan koridor | |
| Z14 | parkir | Z13, Z15, Z18 | 3 | Area parkir di sisi timur Redhill Market | |
| Z15 | parkir | Z14, Z16, Z18 | 3 | Sisi timur Redhill Market bagian utara | |
| Z16 | parkir | Z15 | 1 | Sisi timur Redhill Market, tepat di utara T01 | |
| Z18 | parkir | Z14, Z15 | 2 | Area parkir utara Redhill Market (timur) | |
| Z19 | parkir | Z21 | 1 | Area parkir utara Redhill Market (barat) | |
| Z20 | blok78 | Z24 | 1 | Area terbuka selatan Blok 78 (barat) | |
| Z21 | blok78 | Z19, Z23 | 2 | Area terbuka selatan Blok 78 (timur) | |
| Z22 | koridor | Z08 | 1 | Ruang terbuka kecil antara Z21 dan koridor Z08-Z09 | |
| Z23 | blok78 | Z07, Z21, Z24 | 3 | Blok 78 bagian timur | |
| Z24 | blok78 | Z20, Z23 | 2 | Blok 78 bagian barat | |
| Z25 | halte | Z07 | 1 | Trotoar dan halte di Tiong Bahru Rd | 26 |

Tempat berlindung: `T01` (ID asal `Z17`), Redhill Market sisi timur. Sarang: `H01` (ID asal `H1`).

## Sisi konflik S0 (jalur sempit, 21)

Z02-Z03, Z02-Z04, Z03-Z05, Z04-Z05, Z04-Z06, Z07-Z08, Z07-Z23, Z07-Z25, Z08-Z09, Z08-Z22, Z09-Z10, Z10-Z13, Z13-Z14, Z14-Z15, Z14-Z18, Z15-Z16, Z15-Z18, Z19-Z21, Z20-Z24, Z21-Z23, Z23-Z24.

## Sisi tambahan S1 (R = 35 m, 9)

Z01-Z02, Z01-Z06, Z01-Z07, Z01-Z25, Z02-Z06, Z02-Z07, Z02-Z25, Z06-Z07, Z06-Z25.

## Catatan dan yang belum ada

1. **Koordinat belum ada.** Hanya 6 jarak ke H01 yang tersedia, itu belum cukup untuk `pos`. Dibutuhkan lintang-bujur (atau x,y dari peta kalibrasi) 25 titik, `T01`, `H01`, dan satu titik acuan.
2. `Z06` berada ±34 m, hanya 1 m di dalam R = 35 m, dan `Z08` ±39 m di luar. Hasil S1 sensitif terhadap ukuran peta; tulis sebagai asumsi.
3. Laporan memakai "kurang dari R", standar memakai "≤ R". Tidak berpengaruh pada angka di atas (tak ada zona tepat di 35 m).
4. Batas lebar jalur sempit = 3 m. Tabel 4.2 laporan lama masih menulis 2,5 m.
5. Seluruh pembagian zona adalah rancangan tim, jadi basis node = `asumsi`.
