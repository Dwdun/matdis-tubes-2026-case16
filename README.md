# matdis-tubes-2026-case16

Simulasi dan perbandingan algoritma pewarnaan graf (Greedy, Welsh-Powell, DSATUR, RLF) untuk penjadwalan evakuasi bergelombang pada kasus serangan hornet di Redhill Market, Singapura. Tugas Besar Matematika Diskrit Lanjut, Case 16.

## Kasus
- **Kasus acuan:** serangan hornet (2026) di sekitar Redhill Market, Singapura.
- **Pemodelan:** zona = simpul graf; dua zona berkonflik (tidak boleh dievakuasi pada sesi yang sama) bila dihubungkan sisi konflik atau terkena bahaya yang sama dalam radius tertentu. Warna = sesi/gelombang evakuasi; tujuan berlindung = `goal_node`.
- **Tujuan:** meminimalkan jumlah sesi (warna) dan membandingkan keempat algoritma.


## Struktur repo
```
core/         model graf konflik, kelas dasar & runner coloring
algorithms/   Greedy, Welsh-Powell dinamis, DSATUR, RLF, registry, order policy
cases/        scenario loader, parser fishbone, skenario YAML, benchmark
tracer/       exporter trace + metrik
visualizer/   GUI web + aset
docs/         fishbone, laporan, riset (fakta vs asumsi), onboarding
tests/        pytest
scripts/      skrip bantu
.github/      CI, template PR/issue, CODEOWNERS
output/       hasil run (diabaikan git)
ref/          paper rujukan (diabaikan git, PDF tidak di-push)
```
