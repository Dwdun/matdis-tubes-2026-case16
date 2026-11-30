"""Ekspor data skenario, OSM, dan seluruh trace JSON agar web statis siap di-deploy ke GitHub Pages."""

from __future__ import annotations

import json
from pathlib import Path

import yaml

from algorithms.registry import get_algorithm
from core.coloring_runner import run_from_data

ROOT = Path(__file__).resolve().parent.parent
STATIC_DATA = ROOT / "visualizer" / "static" / "data"
SCENARIO_YAML = ROOT / "cases" / "scenarios" / "case_16_tawon_vespa.yaml"
OSM_JSON = ROOT / "docs" / "model" / "osm_redhill.json"

SCENARIOS = ("S0", "S1", "S2")
ALGORITHMS = ("dsatur", "greedy")
POLICIES = ("local_repair", "full_recolor")


def export_all() -> None:
    """Bangkitkan seluruh file JSON statis ke visualizer/static/data/."""
    traces_dir = STATIC_DATA / "traces"
    traces_dir.mkdir(parents=True, exist_ok=True)

    scenario_data = yaml.safe_load(SCENARIO_YAML.read_text(encoding="utf-8"))
    (STATIC_DATA / "scenario_case16.json").write_text(
        json.dumps(scenario_data, ensure_ascii=False),
        encoding="utf-8",
    )

    if OSM_JSON.exists():
        (STATIC_DATA / "osm_redhill.json").write_bytes(OSM_JSON.read_bytes())

    count = 0
    for sc in SCENARIOS:
        for algo in ALGORITHMS:
            for pol in POLICIES:
                trace = run_from_data(scenario_data, sc, get_algorithm(algo), pol)
                out_path = traces_dir / f"{sc}__{algo}__{pol}.json"
                out_path.write_text(json.dumps(trace, ensure_ascii=False), encoding="utf-8")
                count += 1

    print(f"Ekspor statis selesai: scenario, osm, dan {count} trace JSON di {STATIC_DATA}")


if __name__ == "__main__":
    export_all()

