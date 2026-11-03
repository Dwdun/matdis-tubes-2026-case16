# Fixture mini

Kasus kecil sebagai kontrak hidup untuk parser, loader, model graf, runner, dan tampilan. Semua angka contoh buatan tim.

| Berkas | Isi |
|---|---|
| `mini.drawio` | Fishbone bertag (sumber), tanpa kompresi |
| `mini.yaml` | Hasil yang harus persis dihasilkan parser dari `mini.drawio` (dihitung tangan) |
| `osm_mini.json` | Tiga bangunan kotak untuk `Scene3D`, dalam meter dari titik acuan |

`mini.drawio` hanya punya 6 zona, jadi parser harus punya cara melonggarkan batas minimal 20 zona untuk fixture (mis. opsi `--min-zones`).

## Hitungan tangan

Sarang `H01` di (0,0). Jarak zona: Z01 = 1,0 m, Z02 = 2,12 m, Z03 = 2,5 m, Z04 = 8 m, Z05 = 11,3 m, Z06 = 10 m.

- **S0 (Aturan 1):** jalur sempit = Z01-Z04, Z03-Z04, Z04-Z05, Z02-Z06 (4 sisi konflik). Jalur lebar tidak berkonflik: Z01-Z02, Z02-Z03, Z05-Z06, Z05-T01. Graf bipartit, jadi 2 warna.
- **S1 (event `EV1`, step 3, radius 3 m):** zona dalam radius = Z01, Z02, Z03, saling berkonflik. Tidak ada dari ketiga pasangan itu yang sudah menjadi sisi, jadi **3 sisi baru**: Z01-Z02, Z01-Z03, Z02-Z03. Segitiga itu butuh 3 warna.
- Greedy urut ID pada S0: Z01=1, Z02=1, Z03=1, Z04=2, Z05=1, Z06=2.
