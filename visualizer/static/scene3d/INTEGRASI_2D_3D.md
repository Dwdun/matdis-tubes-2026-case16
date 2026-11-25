# Panduan Integrasi Graf 2D ↔ Denah 3D (`Scene3DBridge`)

Modul Denah 3D kini dipecah menjadi berkas modular yang ringan (pola **Orchestrator + Operator**) di `visualizer/static/scene3d/`:
- `scene3d/palette.js` — palet warna sesi, gaya overlay, tekstur prosedural
- `scene3d/geometry.js` — piringan diorama, clipping lingkaran, jalan/MRT OSM, bangunan + interior cutaway
- `scene3d/actors.js` — warga 3D (dengan contact shadow), tawon & sarang, rute evakuasi BFS, properti lingkungan
- `scene3d/interaction.js` — operator DOM overlay, raycasting hover, cutaway interior gedung, tooltip & legenda
- `scene3d/simulation.js` — operator pewarnaan frame, radius bahaya, animasi evakuasi bergelombang & First-Person POV
- `scene3d.js` — pure orchestrator `Scene3D` (kontrak bersama + `pause()` / `resume()` / `setPov()` / `replayEvacuation()`)
- `scene3d/bridge.js` — penghubung plug-and-play `Scene3DBridge` untuk saklar **2D ↔ 3D**

---

## Cara Pasang di Halaman Web 2D (`index.html` & `app.js`)

### 1. Tambahkan tag `<script>` di `index.html`
```html
<script src="./vendor/three.min.js"></script>
<script src="./vendor/OrbitControls.js"></script>
<script src="./scene3d/palette.js"></script>
<script src="./scene3d/geometry.js"></script>
<script src="./scene3d/actors.js"></script>
<script src="./scene3d/interaction.js"></script>
<script src="./scene3d/simulation.js"></script>
<script src="./scene3d.js"></script>
<script src="./scene3d/bridge.js"></script>
```

### 2. Siapkan kontainer & tombol saklar di HTML
```html
<button id="btn-mode-2d-3d">Lihat Denah 3D</button>
<div id="graph2d-container"></div>
<div id="scene3d-container" style="width:100%; height:600px; display:none;"></div>
```

### 3. Hubungkan di `app.js` (cukup 1 objek pengendali!)
```js
const graph2D = new GraphView(document.getElementById("graph2d-container"));

const view = new Scene3DBridge({
  container2D: document.getElementById("graph2d-container"),
  container3D: document.getElementById("scene3d-container"),
  view2D: graph2D,
  toggleButton: document.getElementById("btn-mode-2d-3d"),
  defaultMode: "2d" // 3D tidak dirender sebelum tombol diklik (0% beban GPU di mode 2D)
});

// Pemanggilan tetap memakai kontrak bersama — 2D dan 3D otomatis sinkron!
view.setScenario(scenarioJson, osmJson);
view.setFrame(frame);
view.setRadius(radius);
view.highlight(nodeIds);
```

### Alternatif Cepat: Tautan Langsung ke Halaman 3D Mandiri
Jika ingin tombol 2D membuka halaman 3D penuh di tab/halaman terpisah, cukup arahkan ke:
`./demo3d.html?scenario=redhill&algo=dsatur_local_repair&step=1`

