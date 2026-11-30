"""Bangkitkan trace S0/S1/S2 x algoritma x kebijakan ke output/."""
from pathlib import Path
import yaml

from algorithms.registry import get_algorithm, available_algorithms
from core.coloring_runner import run_from_data
from tracer.exporter import export_trace

YAML_PATH = Path("cases/scenarios/case_16_tawon_vespa.yaml")
POLICIES = ("local_repair", "full_recolor")


def main() -> None:
    data = yaml.safe_load(YAML_PATH.read_text(encoding="utf-8"))
    for sc in data["scenarios"]:
        for name in available_algorithms():
            for policy in POLICIES:
                trace = run_from_data(data, str(sc["id"]), get_algorithm(name), policy)
                path = export_trace(trace, "output")
                s = trace["summary"]
                print(f"{path.name}: max_colors={s['max_colors']} "
                      f"recolored={s['total_recolored']} valid={s['all_valid']}")


if __name__ == "__main__":
    main()