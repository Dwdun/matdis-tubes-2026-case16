"""GUI web: visualisasi graf, pewarnaan, dan perbandingan algoritma.

Jalankan dari akar repo:  python -m visualizer.app
Buka:                     http://127.0.0.1:8000
"""
import json
import re
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

import yaml

ROOT = Path(__file__).resolve().parent.parent
STATIC = ROOT / "visualizer" / "static"
OUTPUT = ROOT / "output"
OSM_PATH = ROOT / "docs" / "model" / "osm_redhill.json"
SCENARIO_FILES = {
    "case16": ROOT / "cases" / "scenarios" / "case_16_tawon_vespa.yaml",
    "mini": ROOT / "cases" / "fixtures" / "mini.yaml",
}
SAFE = re.compile(r"[A-Za-z0-9_\-]+")


class Handler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def _json(self, obj, status=200):
        body = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        path = urlparse(self.path).path
        if not path.startswith("/api/"):
            return super().do_GET()          # file statis (html, js, css)
        parts = path.strip("/").split("/")[1:]   # buang "api"
        try:
            if parts == ["scenarios"]:
                return self._json(self._list_scenarios())
            if len(parts) == 2 and parts[0] == "scenario":
                return self._scenario(parts[1])
            if parts == ["traces"]:
                return self._json(self._list_traces())
            if len(parts) == 2 and parts[0] == "trace":
                return self._trace(parts[1])
            if parts == ["osm"]:
                return self._json(json.loads(OSM_PATH.read_text(encoding="utf-8")))
        except FileNotFoundError as exc:
            return self._json({"error": f"berkas tidak ditemukan: {exc.filename}"}, 404)
        self._json({"error": "endpoint tidak dikenal"}, 404)

    def _list_scenarios(self):
        out = []
        for name, p in SCENARIO_FILES.items():
            if p.exists():
                data = yaml.safe_load(p.read_text(encoding="utf-8"))
                out.append({"name": name,
                            "scenarios": [str(s["id"]) for s in data.get("scenarios", [])]})
        return out

    def _scenario(self, name):
        p = SCENARIO_FILES.get(name)
        if p is None:
            return self._json({"error": "skenario tidak dikenal"}, 404)
        self._json(yaml.safe_load(p.read_text(encoding="utf-8")))

    def _list_traces(self):
        out = []
        for f in sorted(OUTPUT.glob("*.json")):
            parts = f.stem.split("__")
            if len(parts) == 3:
                out.append({"name": f.stem, "scenario": parts[0],
                            "algorithm": parts[1], "policy": parts[2]})
        return out

    def _trace(self, name):
        if not SAFE.fullmatch(name.replace("__", "_")):
            return self._json({"error": "nama tidak valid"}, 400)
        trace_path = OUTPUT / f"{name}.json"
        if trace_path.exists():
            return self._json(json.loads(trace_path.read_text(encoding="utf-8")))
        parts = name.split("__")
        if len(parts) == 3:
            sc_id, algo_name, policy = parts
            from algorithms.registry import get_algorithm
            from core.coloring_runner import run_from_data

            data = yaml.safe_load(SCENARIO_FILES["case16"].read_text(encoding="utf-8"))
            trace = run_from_data(data, sc_id, get_algorithm(algo_name), policy)
            return self._json(trace)
        raise FileNotFoundError(str(trace_path))


def main(port=8000):
    handler = partial(Handler, directory=str(STATIC))
    with ThreadingHTTPServer(("127.0.0.1", port), handler) as srv:
        print(f"Server jalan di http://127.0.0.1:{port}  (Ctrl+C untuk berhenti)")
        try:
            srv.serve_forever()
        except KeyboardInterrupt:
            print("\nBerhenti.")


if __name__ == "__main__":
    main()