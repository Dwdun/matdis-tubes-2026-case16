# Aturan Kolaborasi

Berlaku untuk seluruh anggota repo. Draf v0.1. Aturannya sengaja ringan tapi tegas.

## 1. Prinsip

1. `main` selalu hijau dan bisa dijalankan.
2. Semua perubahan lewat Pull Request (PR). Tidak ada push langsung ke `main`.
3. Satu orang hanya mengubah folder atau berkas miliknya. Kalau perlu mengubah milik orang lain, minta lewat issue atau chat, bukan mengedit sendiri.
4. Kontrak data ([standar_tag_dan_skenario.md](standar_tag_dan_skenario.md)) adalah satu-satunya rujukan format. Kode mengikuti kontrak, bukan sebaliknya.

## 2. Pemilik (usulan, ikuti [CODEOWNERS](../.github/CODEOWNERS))

| Orang | Tanggung jawab | Folder atau berkas |
|---|---|---|
| **Orang 1** | Fishbone (penyusun tunggal), parser, loader, denah 3D | `docs/fishbone/`, `cases/fishbone_parser.py`, `cases/scenario_loader.py`, `cases/fixtures/`, `visualizer/static/scene3d.js`, `visualizer/static/vendor/` |
| **Orang 2** | Graf 2D dan halaman web, graf uji, tes integrasi, kliping | `visualizer/` (selain `scene3d.js`), `cases/benchmarks/`, `tests/test_pipeline.py`, `docs/riset/kliping_berita.md`, `ref/README.md` |
| **Orang 3** | Kelas dasar, DSATUR, model graf, urutan sesi, tracer, benchmark, README, inventaris data | `core/` (selain runner), `algorithms/` (selain Greedy), `tracer/`, `scripts/benchmark.py`, `README.md`, `docs/riset/inventaris_data.md` |
| **Orang 4** | Greedy, runner, node dan peta, data bangunan | `core/coloring_runner.py`, `algorithms/coloring/greedy_coloring.py`, `docs/model/`, `scripts/osm_to_meters.py`, `cases/scenarios/` (hasil parser) |

Berkas bersama dan siapa yang boleh mengubahnya:

| Berkas | Aturan |
|---|---|
| `docs/fishbone/*.drawio` | Hanya Orang 1 yang mengedit. Orang lain menyerahkan daftar node dan sisi lewat teks atau docx (lihat bagian 6) |
| `docs/laporan/` | Tiap orang menulis bab miliknya di berkas terpisah, digabung Orang 4 |
| `README.md`, `docs/standar_tag_dan_skenario.md`, `docs/aturan_kolaborasi.md` | Lewat PR yang ditinjau semua pemilik terkait |

## 3. Cabang

Nama: `feat/<peran>-<topik>`, `fix/<peran>-<topik>`, `docs/<peran>-<topik>`. Peran = `o1` sampai `o4`.

Contoh: `feat/o1-parser`, `feat/o3-dsatur`, `docs/o4-peta`.

- Buat cabang dari `main` terbaru.
- Satu cabang satu topik. Hapus cabang setelah merge.
- Cabang dibuat sendiri oleh pemiliknya saat mulai tugas, bukan dibuatkan di muka.

Template awalan cabang:

| Awalan | Dipakai untuk | Contoh |
|---|---|---|
| `feat/<peran>-<topik>` | Fitur atau kode baru | `feat/o1-parser`, `feat/o3-dsatur` |
| `fix/<peran>-<topik>` | Perbaikan bug | `fix/o3-saturasi-seri` |
| `docs/<peran>-<topik>` | Dokumen, laporan, riset, fishbone | `docs/o4-peta`, `docs/o2-kliping` |
| `test/<peran>-<topik>` | Tes saja | `test/o2-pipeline` |
| `refactor/<peran>-<topik>` | Merapikan kode tanpa ubah perilaku | `refactor/o4-runner` |
| `chore/<peran>-<topik>` | Setelan, skrip bantu, bersih-bersih | `chore/o1-codeowners` |

Membuat cabang:

```bash
git checkout main
git pull origin main
git checkout -b feat/o1-parser
```

## 4. Commit dan push

Format: `<jenis>: <ringkasan singkat>`. Jenis: `feat`, `fix`, `docs`, `test`, `refactor`, `chore` (sama dengan awalan cabang).

```
feat: parser membaca tag #node dari drawio
fix: dsatur salah memilih saat saturasi seri
docs: tambah tabel inventaris radius
```

- Ringkasan bahasa Indonesia, huruf kecil, tanpa titik, sekitar 70 karakter. Hindari `update`, `fix bug`, `wip`.
- Commit kecil dan sering. Jangan menggabungkan perubahan di folder milik orang berbeda dalam satu commit.
- Jangan commit kode yang membuat tes merah.
- Jangan menambahkan `Co-Authored-By` atau atribusi agen apa pun.
- `git add` berkas yang spesifik, bukan `git add .`, supaya berkas terlarang (bagian 7) tidak ikut.
- Push hanya ke cabang sendiri, tidak pernah ke `main`.

```bash
git add cases/fishbone_parser.py tests/test_fishbone_parser.py
git commit -m "feat: parser membaca tag #node dari drawio"
git push -u origin feat/o1-parser      # -u hanya untuk push pertama
```

Kalau `main` bergerak saat bekerja:

```bash
git fetch origin
git rebase origin/main
git push --force-with-lease            # hanya untuk cabang sendiri
```

## 5. Pull Request dan review

1. Isi template PR (`.github/pull_request_template.md`).
2. PR kecil: usahakan di bawah 300 baris berubah.
3. Syarat merge: **satu penelaah** menyetujui, dan penulis sudah menjalankan `pytest -q` di lokal sampai hijau (hasilnya ditulis di deskripsi PR).
4. Penelaah (cincin): PR Orang 1 → Orang 2; PR Orang 2 → Orang 3; PR Orang 3 → Orang 4; PR Orang 4 → Orang 1.
5. Penelaah menjawab secepatnya. Kalau macet, umumkan di chat.
6. Gunakan **Squash and merge**. Penulis PR yang menekan merge setelah disetujui.
7. Perubahan pada kontrak data butuh persetujuan pemilik parser (Orang 1), pemilik model graf (Orang 4), dan pemilik algoritma/runner (Orang 3).

## 6. Berkas draw.io (rawan konflik)

Berkas draw.io berupa XML satu baris panjang, jadi konflik merge sangat menyakitkan.

1. **Hanya Orang 1 yang mengedit berkas draw.io.** Orang lain menyerahkan isi lewat teks atau docx, jadi konflik tidak terjadi. Bila terpaksa ada penyunting kedua, umumkan dulu di chat.
2. `git pull` dulu, edit, commit, push, dan buat PR **di hari yang sama**. Jangan menyimpan hasil edit berhari-hari.
3. Simpan dengan **Compressed dimatikan** (File → Properties). Berkas terkompresi tidak bisa dibaca parser dan tidak bisa dibandingkan di diff.
4. Jangan menghapus dan membuat ulang kotak bertag.
5. Kalau konflik terjadi: ambil versi `main`, lalu terapkan ulang perubahanmu di draw.io. Jangan menyelesaikan konflik XML secara manual.

## 7. Yang tidak boleh di-commit

- PDF dan docx rujukan (paper, laporan kelompok lain, `detail Tugas Besar.pdf`). Sudah ada di `.gitignore`.
- Isi `output/` dan `ref/` (hanya `.gitkeep` yang masuk).
- Tangkapan layar Google Maps (masalah lisensi). Gambar ulang peta sendiri dan cantumkan sumber dan tanggal akses.
- Folder sementara (`.tmp_*`), berkas Office sementara (`~$*`), `.venv/`.
- Kata sandi atau token apa pun.

## 8. Pengujian

1. `pytest -q` harus hijau di lokal sebelum membuka PR.
2. Setiap algoritma baru harus lolos pemeriksaan validitas (tidak ada sisi yang kedua ujungnya sama warna).
3. Kalau test gagal, perbaiki kodenya, jangan menghapus test-nya.
4. Fitur baru menyertakan test, atau issue yang menyebut kenapa belum.

## 9. Issue dan definisi selesai

- Satu tugas satu issue memakai template `Tugas`. Beri label peran.
- Tugas dianggap **selesai** bila: PR merged, `pytest -q` hijau di lokal, ada contoh cara menjalankannya di deskripsi PR, dan kontrak data tidak dilanggar.
- Hambatan dari orang lain ditulis di issue, bukan hanya di chat, supaya tercatat.

## 10. Rapat singkat

Rapat singkat berkala, maksimal 10 menit, tiga hal saja: apa yang sudah selesai, apa yang dikerjakan, apa yang menghambat.

## 11. Setelan GitHub (dikerjakan pemilik repo)

1. Repo **Private** (folder `ref/` pernah berisi paper berhak cipta).
2. Undang anggota di Settings → Collaborators dengan peran **Write**.
3. Settings → Branches → Add rule untuk `main`: aktifkan Require a pull request before merging (1 approval), Require review from Code Owners, dan Do not allow bypassing.
4. Ganti placeholder `@ORANG1` sampai `@ORANG4` di `.github/CODEOWNERS` dengan username GitHub masing-masing.
5. Aktifkan "Automatically delete head branches".

Langkah ini mengubah pengaturan GitHub dan perlu dilakukan manual oleh pemilik repo.
