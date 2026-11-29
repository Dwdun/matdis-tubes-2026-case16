# Graf Uji (`cases/benchmarks/`)

Berisi graf uji untuk membandingkan perilaku algoritma Greedy dan DSATUR di luar kasus utama Redhill Market.

## 1. `ujian_menjebak.yaml` (Graf Bipartit $K_{3,3} - M$, 6 simpul)
- **Struktur:** Dua himpunan bebas `{Z01, Z03, Z05}` dan `{Z02, Z04, Z06}`, setiap simpul berderajat 2 (siklus/bipartit dengan bilangan kromatik $\chi(G) = 2$).
- **Tracing manual S0:**
  - **Greedy (urut ID `Z01..Z06`):** `Z01=1`, `Z02=1` (tidak bertetangga dengan `Z01`), `Z03=2`, `Z04=2`, `Z05=3` (bertetangga dengan `Z02=1` dan `Z04=2`), `Z06=3` (bertetangga dengan `Z01=1` dan `Z03=2`) → **3 warna**.
  - **DSATUR:** `Z01=1`, lalu tetangga `Z04` dan `Z06` memiliki saturasi 1 (`Z04=2`), memicu saturasi pada `Z05` (`Z05=1`), lalu `Z02=2`, `Z03=1`, `Z06=2` → **2 warna** (optimal).

## 2. `onboarding_5node.yaml` (Graf Segitiga + 2 Node, 5 simpul)
- **Struktur:** Segitiga `Z01–Z02–Z03` ditambah cabang `Z03–Z04–Z05`.
- **Tracing manual S0:**
  - **Greedy:** `Z01=1`, `Z02=2`, `Z03=3`, `Z04=1`, `Z05=2` → **3 warna**.
  - **DSATUR:** `Z01=1`, `Z03=2`, `Z02=3`, `Z04=1`, `Z05=2` → **3 warna** (sama-sama 3 warna karena segitiga memiliki $\omega(G)=3$).

## 3. `random_20node_seed42.yaml` (Graf Acak 20 Simpul, seed=42)
- **Struktur:** 20 zona (`Z01..Z20`), 30 sisi konflik Aturan 1, plus event `EV1` radius 10 m pada `S1`.
- **Tujuan:** Pengujian kestabilan, validitas, dan perbandingan jumlah warna serta `recolored` pada graf berukuran sedang.
